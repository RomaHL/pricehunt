namespace PriceHunt.Api.Features.History;

internal static class HistoryFeature
{
    public static IServiceCollection AddHistoryFeature(this IServiceCollection services) => services;

    public static IEndpointRouteBuilder MapHistoryEndpoints(this IEndpointRouteBuilder endpoints) => endpoints;
}
