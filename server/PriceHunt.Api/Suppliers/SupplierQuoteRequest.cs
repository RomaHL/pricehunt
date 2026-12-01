namespace PriceHunt.Api.Suppliers;

internal sealed record SupplierQuoteRequest(string FromLocation, string ToLocation, DateOnly FromDate, DateOnly ToDate);
