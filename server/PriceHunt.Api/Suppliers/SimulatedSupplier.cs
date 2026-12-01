using System.Diagnostics;

namespace PriceHunt.Api.Suppliers;

internal sealed class SimulatedSupplier(
    SupplierItemOptions item,
    SuppliersOptions options,
    IRandomSource random,
    TimeProvider timeProvider) : ISupplier
{
    private const int CentsPerUnit = 100;

    public string Id => item.Id;

    public string Name => item.Name;

    public async Task<SupplierQuote> GetQuoteAsync(SupplierQuoteRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);

        if (item.Behavior == SupplierBehavior.Silent)
        {
            await Task.Delay(Timeout.InfiniteTimeSpan, timeProvider, cancellationToken);
            throw new UnreachableException();
        }

        await Task.Delay(NextDelay(), timeProvider, cancellationToken);

        if (item.Behavior == SupplierBehavior.Flaky && random.NextDouble() < item.FailureRate)
        {
            throw new SupplierUnavailableException();
        }

        return new SupplierQuote(NextPrice(), options.Currency);
    }

    private TimeSpan NextDelay() =>
        TimeSpan.FromMilliseconds(random.NextInt(options.MinDelayMs, options.MaxDelayMs + 1));

    private decimal NextPrice()
    {
        var minCents = decimal.ToInt32(options.MinPrice * CentsPerUnit);
        var maxCents = decimal.ToInt32(options.MaxPrice * CentsPerUnit);
        return (decimal)random.NextInt(minCents, maxCents + 1) / CentsPerUnit;
    }
}
