using System.Diagnostics.CodeAnalysis;

namespace PriceHunt.Api.Suppliers;

internal interface ISupplierRegistry
{
    IReadOnlyList<ISupplier> All { get; }

    bool TryGet(string id, [NotNullWhen(true)] out ISupplier? supplier);
}
