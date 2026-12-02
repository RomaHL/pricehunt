using System.Diagnostics.CodeAnalysis;

namespace PriceHunt.Api.Features.Reference;

internal sealed class PortCatalog : IPortCatalog
{
    private readonly Dictionary<string, Port> _byCode;

    public PortCatalog()
    {
        _byCode = All.ToDictionary(port => port.Code, StringComparer.OrdinalIgnoreCase);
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

    public bool Contains(string code) => _byCode.ContainsKey(code);

    public bool TryGet(string code, [NotNullWhen(true)] out Port? port) => _byCode.TryGetValue(code, out port);
}
