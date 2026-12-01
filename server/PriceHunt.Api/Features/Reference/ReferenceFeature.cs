using PriceHunt.Api.Suppliers;

namespace PriceHunt.Api.Features.Reference;

internal static class ReferenceFeature
{
    public static IServiceCollection AddReferenceFeature(this IServiceCollection services)
    {
        services.AddSingleton<IPortCatalog, PortCatalog>();
        return services;
    }

    public static IEndpointRouteBuilder MapReferenceEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api").WithTags("Reference");

        group.MapGet("/suppliers", GetSuppliers).WithName(nameof(GetSuppliers));
        group.MapGet("/locations", GetLocations).WithName(nameof(GetLocations));

        return endpoints;
    }

    private static IReadOnlyList<SupplierSummary> GetSuppliers(ISupplierRegistry registry) =>
        [.. registry.All.Select(supplier => new SupplierSummary(supplier.Id, supplier.Name))];

    private static IReadOnlyList<Port> GetLocations(IPortCatalog catalog) => catalog.All;
}
