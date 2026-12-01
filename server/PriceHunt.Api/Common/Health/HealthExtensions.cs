namespace PriceHunt.Api.Common.Health;

internal static class HealthExtensions
{
    private const string HealthPath = "/api/health";

    public static IServiceCollection AddHealth(this IServiceCollection services)
    {
        services.AddHealthChecks();
        return services;
    }

    public static IEndpointRouteBuilder MapHealth(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapHealthChecks(HealthPath);
        return endpoints;
    }
}
