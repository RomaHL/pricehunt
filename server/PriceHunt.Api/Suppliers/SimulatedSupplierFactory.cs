using Microsoft.Extensions.Options;

namespace PriceHunt.Api.Suppliers;

internal sealed class SimulatedSupplierFactory(
    IOptions<SuppliersOptions> options,
    IRandomSource random,
    TimeProvider timeProvider)
{
    public IReadOnlyList<ISupplier> CreateAll() =>
    [
        .. options.Value.Items.Select(item => new SimulatedSupplier(item, options.Value, random, timeProvider)),
    ];
}
