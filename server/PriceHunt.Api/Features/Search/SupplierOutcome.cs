namespace PriceHunt.Api.Features.Search;

internal enum SupplierOutcomeStatus
{
    Succeeded,
    Failed,
}

internal sealed record SupplierOutcome(
    SearchSupplier Supplier,
    SupplierOutcomeStatus Status,
    decimal? Price,
    string? Currency,
    string? FailureReason,
    int ResponseTimeMs,
    DateTimeOffset ReceivedAt);
