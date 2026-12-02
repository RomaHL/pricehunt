namespace PriceHunt.Api.Persistence.Entities;

internal sealed class SearchSupplierEntity
{
    public Guid SearchId { get; set; }

    public required string SupplierId { get; set; }
}
