using System.Net.ServerSentEvents;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Time.Testing;
using PriceHunt.Api.Features.History;
using PriceHunt.Api.Features.Search;
using PriceHunt.Api.Persistence.Entities;
using PriceHunt.Api.Persistence;
using PriceHunt.Api.Suppliers;
using PriceHunt.Api.Tests.Common;
using PriceHunt.Api.Tests.Features.Search;

namespace PriceHunt.Api.Tests.Persistence;

public sealed class SearchPersistenceTests : IAsyncDisposable
{
    private static readonly Uri SearchUri = new("/api/search", UriKind.Relative);
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private static readonly DateTimeOffset Now = new(2026, 12, 2, 10, 0, 0, TimeSpan.Zero);
    private static readonly TimeSpan SearchTimeout = TimeSpan.FromSeconds(6);
    private static readonly TimeSpan WaitLimit = TimeSpan.FromSeconds(10);
    private static readonly SearchBody Body = new("NLRTM", "CNSHA", "2026-12-10", "2026-12-20", ["alpha", "beta"]);

    private readonly FakeTimeProvider _time = new(Now);
    private readonly ControllableSupplier _alpha = new("alpha");
    private readonly ControllableSupplier _beta = new("beta");
    private readonly PriceHuntApiFactory _rootFactory = new();
    private readonly WebApplicationFactory<Program> _factory;

    public SearchPersistenceTests() =>
        _factory = _rootFactory.WithWebHostBuilder(builder => builder
            .UseSetting("Search:Timeout", SearchTimeout.ToString())
            // Longer than the search timeout, so advancing the fake clock to the deadline
            // cannot cancel an outcome write that is still in flight.
            .UseSetting("Search:PersistenceTimeout", "00:00:30")
            .ConfigureTestServices(services =>
            {
                services.AddSingleton<TimeProvider>(_time);
                services.AddSingleton<ISupplier>(_alpha);
                services.AddSingleton<ISupplier>(_beta);
                services.AddSingleton(provider =>
                    new CompletionSignallingRecorder(ActivatorUtilities.CreateInstance<EfSearchRecorder>(provider)));
                services.AddSingleton<ISearchRecorder>(provider =>
                    provider.GetRequiredService<CompletionSignallingRecorder>());
            }));

    private static CancellationToken CancellationToken => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Completed_search_saves_quote_and_failure_with_reason()
    {
        _alpha.Respond(1835.40m);
        _beta.Fail(new SupplierUnavailableException());
        using var client = _factory.CreateClient();

        using var response = await SendSearchAsync(client, CancellationToken);
        await using var events = EnumerateEvents(response, CancellationToken);
        var searchId = await ReadUntilAsync(events, "search-started");
        while (await events.MoveNextAsync())
        {
        }

        await WaitForCompletionAsync();

        var (search, responses) = await LoadAsync(searchId);
        Assert.Equal(SearchStatus.Completed, search.Status);
        Assert.Equal("NLRTM", search.FromLocation);
        Assert.Equal("CNSHA", search.ToLocation);
        Assert.Equal(new DateOnly(2026, 12, 10), search.FromDate);
        Assert.Equal(new DateOnly(2026, 12, 20), search.ToDate);
        Assert.Equal(2, search.SupplierCount);
        Assert.Equal(["alpha", "beta"], search.Suppliers.Select(supplier => supplier.SupplierId).Order());
        Assert.Equal(Now.UtcDateTime, search.CreatedAtUtc);
        Assert.Equal(DateTimeKind.Utc, search.CreatedAtUtc.Kind);
        Assert.Equal(DateTimeKind.Utc, search.CompletedAtUtc?.Kind);

        var alpha = Assert.Single(responses, row => row.SupplierId == "alpha");
        Assert.Equal(SupplierResponseStatus.Succeeded, alpha.Status);
        Assert.Equal("alpha name", alpha.SupplierName);
        Assert.Equal(183540, alpha.PriceCents);
        Assert.Equal("USD", alpha.Currency);
        Assert.Equal(0, alpha.ResponseTimeMs);
        Assert.Null(alpha.ErrorMessage);
        Assert.Equal(Now.UtcDateTime, alpha.ReceivedAtUtc);
        Assert.Equal(DateTimeKind.Utc, alpha.ReceivedAtUtc.Kind);

        var beta = Assert.Single(responses, row => row.SupplierId == "beta");
        Assert.Equal(SupplierResponseStatus.Failed, beta.Status);
        Assert.Equal("Supplier unavailable", beta.ErrorMessage);
        Assert.Null(beta.PriceCents);
        Assert.Null(beta.Currency);
        Assert.Equal(0, beta.ResponseTimeMs);
    }

    [Fact]
    public async Task Timed_out_search_saves_answered_supplier_and_no_response_row()
    {
        _alpha.Respond(250m);
        using var client = _factory.CreateClient();

        using var response = await SendSearchAsync(client, CancellationToken);
        await using var events = EnumerateEvents(response, CancellationToken);
        var searchId = await ReadUntilAsync(events, "search-started");
        await ReadUntilAsync(events, "quote");
        _time.Advance(SearchTimeout);
        while (await events.MoveNextAsync())
        {
        }

        await WaitForCompletionAsync();

        var (search, responses) = await LoadAsync(searchId);
        Assert.Equal(SearchStatus.TimedOut, search.Status);
        Assert.Equal(Now.Add(SearchTimeout).UtcDateTime, search.CompletedAtUtc);
        Assert.Equal(2, responses.Count);
        Assert.Equal(SupplierResponseStatus.Succeeded, Assert.Single(responses, row => row.SupplierId == "alpha").Status);
        AssertNoResponse(Assert.Single(responses, row => row.SupplierId == "beta"), search);
    }

    [Fact]
    public async Task Cancelled_search_saves_answered_supplier_and_no_response_row()
    {
        _alpha.Respond(250m);
        using var client = _factory.CreateClient();
        using var abort = CancellationTokenSource.CreateLinkedTokenSource(CancellationToken);

        Guid searchId;
        using (var response = await SendSearchAsync(client, abort.Token))
        {
            await using var events = EnumerateEvents(response, abort.Token);
            searchId = await ReadUntilAsync(events, "search-started");
            await ReadUntilAsync(events, "quote");
            await abort.CancelAsync();
        }

        await WaitForCompletionAsync();

        var (search, responses) = await LoadAsync(searchId);
        Assert.Equal(SearchStatus.Cancelled, search.Status);
        Assert.Equal(2, responses.Count);
        Assert.Equal(SupplierResponseStatus.Succeeded, Assert.Single(responses, row => row.SupplierId == "alpha").Status);
        AssertNoResponse(Assert.Single(responses, row => row.SupplierId == "beta"), search);
    }

    public async ValueTask DisposeAsync() => await _rootFactory.DisposeAsync();

    private static void AssertNoResponse(SupplierResponseEntity row, SearchEntity search)
    {
        Assert.Equal(SupplierResponseStatus.NoResponse, row.Status);
        Assert.Equal("beta name", row.SupplierName);
        Assert.Equal(search.CompletedAtUtc, row.ReceivedAtUtc);
        Assert.Null(row.PriceCents);
        Assert.Null(row.Currency);
        Assert.Null(row.ResponseTimeMs);
        Assert.Null(row.ErrorMessage);
    }

    private static async Task<HttpResponseMessage> SendSearchAsync(HttpClient client, CancellationToken cancellationToken)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, SearchUri)
        {
            Content = JsonContent.Create(Body, options: Json),
        };
        var response = await client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancellationToken);
        response.EnsureSuccessStatusCode();
        return response;
    }

    private static IAsyncEnumerator<SseItem<string>> EnumerateEvents(
        HttpResponseMessage response,
        CancellationToken cancellationToken)
    {
        var stream = response.Content.ReadAsStream(cancellationToken);
        return SseParser.Create(stream).EnumerateAsync(cancellationToken).GetAsyncEnumerator(cancellationToken);
    }

    private static async Task<Guid> ReadUntilAsync(IAsyncEnumerator<SseItem<string>> events, string eventType)
    {
        while (await events.MoveNextAsync())
        {
            if (events.Current.EventType == eventType)
            {
                return JsonElement.Parse(events.Current.Data).GetProperty("searchId").GetGuid();
            }
        }

        throw new InvalidOperationException($"Stream ended before '{eventType}'.");
    }

    private Task WaitForCompletionAsync() =>
        _factory.Services.GetRequiredService<CompletionSignallingRecorder>().Completed.Task
            .WaitAsync(WaitLimit, CancellationToken);

    private async Task<(SearchEntity Search, List<SupplierResponseEntity> Responses)> LoadAsync(Guid searchId)
    {
        var contextFactory = _factory.Services.GetRequiredService<IDbContextFactory<PriceHuntDbContext>>();
        await using var context = await contextFactory.CreateDbContextAsync(CancellationToken);
        var search = await context.Searches
            .Include(entity => entity.Suppliers)
            .SingleAsync(entity => entity.Id == searchId, CancellationToken);
        var responses = await context.SupplierResponses
            .Where(entity => entity.SearchId == searchId)
            .ToListAsync(CancellationToken);
        return (search, responses);
    }

    private sealed record SearchBody(
        string FromLocation,
        string ToLocation,
        string FromDate,
        string ToDate,
        IReadOnlyList<string> SupplierIds);
}
