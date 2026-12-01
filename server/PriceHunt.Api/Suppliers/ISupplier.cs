namespace PriceHunt.Api.Suppliers;

internal interface ISupplier
{
    string Id { get; }

    string Name { get; }

    Task<SupplierQuote> GetQuoteAsync(SupplierQuoteRequest request, CancellationToken cancellationToken);
}
