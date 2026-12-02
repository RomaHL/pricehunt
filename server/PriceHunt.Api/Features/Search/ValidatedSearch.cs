using PriceHunt.Api.Suppliers;

namespace PriceHunt.Api.Features.Search;

internal sealed record ValidatedSearch(SupplierQuoteRequest Quote, IReadOnlyList<ISupplier> Suppliers);
