using System.Diagnostics.CodeAnalysis;

namespace PriceHunt.Api.Suppliers;

internal sealed class SupplierRegistry : ISupplierRegistry
{
    private readonly Dictionary<string, ISupplier> _byId = new(StringComparer.OrdinalIgnoreCase);

    public SupplierRegistry(SimulatedSupplierFactory simulatedSuppliers, IEnumerable<ISupplier> registeredSuppliers)
    {
        ArgumentNullException.ThrowIfNull(simulatedSuppliers);

        All = [.. simulatedSuppliers.CreateAll(), .. registeredSuppliers];

        foreach (var supplier in All)
        {
            if (!_byId.TryAdd(supplier.Id, supplier))
            {
                throw new InvalidOperationException($"Supplier id '{supplier.Id}' is registered more than once.");
            }
        }
    }

    public IReadOnlyList<ISupplier> All { get; }

    public bool TryGet(string id, [NotNullWhen(true)] out ISupplier? supplier) =>
        _byId.TryGetValue(id, out supplier);
}
