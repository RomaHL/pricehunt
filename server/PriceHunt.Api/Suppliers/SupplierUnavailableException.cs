namespace PriceHunt.Api.Suppliers;

internal sealed class SupplierUnavailableException : Exception
{
    public SupplierUnavailableException()
        : base("Supplier unavailable")
    {
    }

    public SupplierUnavailableException(string message)
        : base(message)
    {
    }

    public SupplierUnavailableException(string message, Exception innerException)
        : base(message, innerException)
    {
    }
}
