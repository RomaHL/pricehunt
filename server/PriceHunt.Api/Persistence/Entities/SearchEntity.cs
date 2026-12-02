using PriceHunt.Api.Features.Search;

namespace PriceHunt.Api.Persistence.Entities;

internal sealed class SearchEntity
{
    public Guid Id { get; set; }

    public required string FromLocation { get; set; }

    public required string ToLocation { get; set; }

    public DateOnly FromDate { get; set; }

    public DateOnly ToDate { get; set; }

    public DateTime CreatedAtUtc { get; set; }

    public DateTime? CompletedAtUtc { get; set; }

    public SearchStatus Status { get; set; }

    public int SupplierCount { get; set; }

    public List<SearchSupplierEntity> Suppliers { get; } = [];

    public List<SupplierResponseEntity> Responses { get; } = [];
}
