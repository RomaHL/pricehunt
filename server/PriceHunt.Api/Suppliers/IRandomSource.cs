namespace PriceHunt.Api.Suppliers;

internal interface IRandomSource
{
    int NextInt(int minInclusive, int maxExclusive);

    double NextDouble();
}
