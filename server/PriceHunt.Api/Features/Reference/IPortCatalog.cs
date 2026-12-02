using System.Diagnostics.CodeAnalysis;

namespace PriceHunt.Api.Features.Reference;

internal interface IPortCatalog
{
    IReadOnlyList<Port> All { get; }

    bool Contains(string code);

    bool TryGet(string code, [NotNullWhen(true)] out Port? port);
}
