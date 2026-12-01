using Microsoft.Extensions.Options;

namespace PriceHunt.Api.Suppliers;

internal sealed class SystemRandomSource(IOptions<SuppliersOptions> options) : IRandomSource
{
    private readonly Random _random = options.Value.Seed is { } seed ? new Random(seed) : Random.Shared;

    // A seeded Random is not thread-safe and suppliers draw from it concurrently.
    private readonly Lock _lock = new();

    public int NextInt(int minInclusive, int maxExclusive)
    {
        lock (_lock)
        {
            return _random.Next(minInclusive, maxExclusive);
        }
    }

    public double NextDouble()
    {
        lock (_lock)
        {
            return _random.NextDouble();
        }
    }
}
