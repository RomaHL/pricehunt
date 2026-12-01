namespace PriceHunt.Api.Features.Reference;

internal sealed class PortCatalog : IPortCatalog
{
    private readonly HashSet<string> _codes;

    public PortCatalog()
    {
        _codes = new HashSet<string>(All.Select(port => port.Code), StringComparer.OrdinalIgnoreCase);
    }

    public IReadOnlyList<Port> All { get; } =
    [
        new("NLRTM", "Rotterdam", "Netherlands"),
        new("CNSHA", "Shanghai", "China"),
        new("SGSIN", "Singapore", "Singapore"),
        new("USLAX", "Los Angeles", "United States"),
        new("DEHAM", "Hamburg", "Germany"),
        new("ROCND", "Constanta", "Romania"),
        new("UAODS", "Odesa", "Ukraine"),
        new("BEANR", "Antwerp", "Belgium"),
        new("CNNGB", "Ningbo", "China"),
        new("KRPUS", "Busan", "South Korea"),
        new("AEJEA", "Jebel Ali", "United Arab Emirates"),
        new("USNYC", "New York", "United States"),
        new("GBFXT", "Felixstowe", "United Kingdom"),
        new("ESVLC", "Valencia", "Spain"),
        new("HKHKG", "Hong Kong", "Hong Kong"),
    ];

    public bool Contains(string code) => _codes.Contains(code);
}
