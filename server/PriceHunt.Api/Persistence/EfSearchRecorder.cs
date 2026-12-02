using Microsoft.EntityFrameworkCore;
using PriceHunt.Api.Features.History;
using PriceHunt.Api.Features.Search;
using PriceHunt.Api.Persistence.Entities;

namespace PriceHunt.Api.Persistence;

internal sealed class EfSearchRecorder(IDbContextFactory<PriceHuntDbContext> contextFactory) : ISearchRecorder
{
    public async Task StartAsync(SearchStart search, CancellationToken cancellationToken)
    {
        var entity = new SearchEntity
        {
            Id = search.SearchId,
            FromLocation = search.Request.FromLocation,
            ToLocation = search.Request.ToLocation,
            FromDate = search.Request.FromDate,
            ToDate = search.Request.ToDate,
            CreatedAtUtc = search.StartedAt.UtcDateTime,
            Status = SearchStatus.Running,
            SupplierCount = search.Suppliers.Count,
        };
        entity.Suppliers.AddRange(search.Suppliers.Select(supplier =>
            new SearchSupplierEntity { SearchId = search.SearchId, SupplierId = supplier.Id }));

        await using var context = await contextFactory.CreateDbContextAsync(cancellationToken);
        context.Searches.Add(entity);
        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task RecordOutcomeAsync(Guid searchId, SupplierOutcome outcome, CancellationToken cancellationToken)
    {
        var response = new SupplierResponseEntity
        {
            SearchId = searchId,
            SupplierId = outcome.Supplier.Id,
            SupplierName = outcome.Supplier.Name,
            Status = outcome.Status == SupplierOutcomeStatus.Succeeded
                ? SupplierResponseStatus.Succeeded
                : SupplierResponseStatus.Failed,
            PriceCents = outcome.Price is { } price ? Money.ToCents(price) : null,
            Currency = outcome.Currency,
            ResponseTimeMs = outcome.ResponseTimeMs,
            ErrorMessage = outcome.FailureReason,
            ReceivedAtUtc = outcome.ReceivedAt.UtcDateTime,
        };

        await using var context = await contextFactory.CreateDbContextAsync(cancellationToken);
        context.SupplierResponses.Add(response);
        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task CompleteAsync(SearchCompletion completion, CancellationToken cancellationToken)
    {
        var completedAtUtc = completion.CompletedAt.UtcDateTime;

        await using var context = await contextFactory.CreateDbContextAsync(cancellationToken);
        var search = await context.Searches.FindAsync([completion.SearchId], cancellationToken)
            ?? throw new InvalidOperationException($"Search {completion.SearchId} was not started.");

        search.Status = completion.Status;
        search.CompletedAtUtc = completedAtUtc;
        context.SupplierResponses.AddRange(completion.NoResponse.Select(supplier => new SupplierResponseEntity
        {
            SearchId = completion.SearchId,
            SupplierId = supplier.Id,
            SupplierName = supplier.Name,
            Status = SupplierResponseStatus.NoResponse,
            ReceivedAtUtc = completedAtUtc,
        }));

        await context.SaveChangesAsync(cancellationToken);
    }
}
