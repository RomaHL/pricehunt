using PriceHunt.Api.Features.History;

namespace PriceHunt.Api.Persistence.Entities;

internal sealed class SupplierResponseEntity
{
    public long Id { get; set; }

    public Guid SearchId { get; set; }

    public required string SupplierId { get; set; }

    public required string SupplierName { get; set; }

    public SupplierResponseStatus Status { get; set; }

    public long? PriceCents { get; set; }

    public string? Currency { get; set; }

    public int? ResponseTimeMs { get; set; }

    public string? ErrorMessage { get; set; }

    public DateTime ReceivedAtUtc { get; set; }
}
