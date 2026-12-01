namespace PriceHunt.Api.Features.Reference;

internal interface IPortCatalog
{
    IReadOnlyList<Port> All { get; }

    bool Contains(string code);
}
