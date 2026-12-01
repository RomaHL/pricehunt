namespace PriceHunt.Api.Features.Reference;

internal static class ReferenceFeature
{
    public static IServiceCollection AddReferenceFeature(this IServiceCollection services) => services;

    public static IEndpointRouteBuilder MapReferenceEndpoints(this IEndpointRouteBuilder endpoints) => endpoints;
}
