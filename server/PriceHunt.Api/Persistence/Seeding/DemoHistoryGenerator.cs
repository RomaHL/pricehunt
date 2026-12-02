using PriceHunt.Api.Features.History;
using PriceHunt.Api.Features.Search;
using PriceHunt.Api.Persistence.Entities;
using PriceHunt.Api.Suppliers;

namespace PriceHunt.Api.Persistence.Seeding;

internal sealed class DemoHistoryGenerator(SuppliersOptions suppliers, TimeSpan searchTimeout)
{
    public const int SearchCount = 30;

    public static readonly TimeSpan Period = TimeSpan.FromDays(14);

    public static readonly IReadOnlyList<(string From, string To)> Routes =
    [
        ("NLRTM", "CNSHA"),
        ("CNSHA", "USLAX"),
        ("SGSIN", "DEHAM"),
        ("BEANR", "USNYC"),
        ("KRPUS", "NLRTM"),
        ("ROCND", "AEJEA"),
    ];

    private const double AllSuppliersShare = 0.5;
    private const double CancelledShare = 0.15;
    private const int MinSubsetSize = 2;
    private const int MinDaysUntilDeparture = 3;
    private const int MaxDaysUntilDeparture = 30;
    private const int MinTripDays = 3;
    private const int MaxTripDays = 14;

    private readonly int _timeoutMs = (int)searchTimeout.TotalMilliseconds;

    public IReadOnlyList<SearchEntity> Create(DateTimeOffset now, Random random)
    {
        ArgumentNullException.ThrowIfNull(random);

        var periodMs = (long)Period.TotalMilliseconds;
        var createdTimes = Enumerable.Range(0, SearchCount)
            .Select(_ => now.UtcDateTime - TimeSpan.FromMilliseconds(random.NextInt64(1, periodMs + 1)))
            .Order()
            .ToList();

        return [.. createdTimes.Select(createdAt => CreateSearch(createdAt, random))];
    }

    private SearchEntity CreateSearch(DateTime createdAt, Random random)
    {
        var (from, to) = Routes[random.Next(Routes.Count)];
        var fromDate = DateOnly.FromDateTime(createdAt).AddDays(random.Next(MinDaysUntilDeparture, MaxDaysUntilDeparture + 1));
        var toDate = fromDate.AddDays(random.Next(MinTripDays, MaxTripDays + 1));
        var answers = SelectSuppliers(random).Select(item => DrawAnswer(item, random)).ToList();
        var (status, durationMs) = DrawEnd(answers, random);
        var completedAt = createdAt.AddMilliseconds(durationMs);

        var search = new SearchEntity
        {
            Id = Guid.CreateVersion7(createdAt),
            FromLocation = from,
            ToLocation = to,
            FromDate = fromDate,
            ToDate = toDate,
            CreatedAtUtc = createdAt,
            CompletedAtUtc = completedAt,
            Status = status,
            SupplierCount = answers.Count,
        };
        search.Suppliers.AddRange(answers.Select(answer =>
            new SearchSupplierEntity { SearchId = search.Id, SupplierId = answer.Supplier.Id }));
        search.Responses.AddRange(answers
            .Select(answer => ToResponse(search.Id, answer, createdAt, completedAt, durationMs))
            .OrderBy(response => response.ReceivedAtUtc));
        return search;
    }

    private List<SupplierItemOptions> SelectSuppliers(Random random)
    {
        var items = suppliers.Items;
        if (items.Count <= MinSubsetSize || random.NextDouble() < AllSuppliersShare)
        {
            return [.. items];
        }

        int[] indices = [.. Enumerable.Range(0, items.Count)];
        random.Shuffle(indices);
        var size = random.Next(MinSubsetSize, items.Count);
        return [.. indices.Take(size).Order().Select(index => items[index])];
    }

    private DemoAnswer DrawAnswer(SupplierItemOptions item, Random random)
    {
        if (item.Behavior == SupplierBehavior.Silent)
        {
            return new DemoAnswer(item, null, false, null);
        }

        var delayMs = random.Next(suppliers.MinDelayMs, suppliers.MaxDelayMs + 1);
        var failed = item.Behavior == SupplierBehavior.Flaky && random.NextDouble() < item.FailureRate;
        var minCents = Money.ToCents(suppliers.MinPrice);
        var maxCents = Money.ToCents(suppliers.MaxPrice);
        long? priceCents = failed ? null : random.NextInt64(minCents, maxCents + 1);
        return new DemoAnswer(item, delayMs, failed, priceCents);
    }

    private (SearchStatus Status, int DurationMs) DrawEnd(List<DemoAnswer> answers, Random random)
    {
        if (random.NextDouble() < CancelledShare)
        {
            var earliestCancelMs = Math.Min(suppliers.MinDelayMs, _timeoutMs - 1);
            return (SearchStatus.Cancelled, random.Next(earliestCancelMs, _timeoutMs));
        }

        return answers.All(answer => answer.DelayMs < _timeoutMs)
            ? (SearchStatus.Completed, answers.Max(answer => answer.DelayMs!.Value))
            : (SearchStatus.TimedOut, _timeoutMs);
    }

    private SupplierResponseEntity ToResponse(
        Guid searchId, DemoAnswer answer, DateTime createdAt, DateTime completedAt, int durationMs)
    {
        var response = new SupplierResponseEntity
        {
            SearchId = searchId,
            SupplierId = answer.Supplier.Id,
            SupplierName = answer.Supplier.Name,
            Status = SupplierResponseStatus.NoResponse,
            ReceivedAtUtc = completedAt,
        };

        if (answer.DelayMs is not { } delayMs || delayMs > durationMs)
        {
            return response;
        }

        response.ResponseTimeMs = delayMs;
        response.ReceivedAtUtc = createdAt.AddMilliseconds(delayMs);
        if (answer.Failed)
        {
            response.Status = SupplierResponseStatus.Failed;
            response.ErrorMessage = SearchSession.UnavailableReason;
        }
        else
        {
            response.Status = SupplierResponseStatus.Succeeded;
            response.PriceCents = answer.PriceCents;
            response.Currency = suppliers.Currency;
        }

        return response;
    }

    private sealed record DemoAnswer(SupplierItemOptions Supplier, int? DelayMs, bool Failed, long? PriceCents);
}
