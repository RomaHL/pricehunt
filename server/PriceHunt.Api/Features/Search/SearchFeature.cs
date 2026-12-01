namespace PriceHunt.Api.Features.Search;

internal static class SearchFeature
{
    public static IServiceCollection AddSearchFeature(this IServiceCollection services) => services;

    public static IEndpointRouteBuilder MapSearchEndpoints(this IEndpointRouteBuilder endpoints) => endpoints;
}
