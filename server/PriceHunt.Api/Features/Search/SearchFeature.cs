using Microsoft.Extensions.DependencyInjection.Extensions;

namespace PriceHunt.Api.Features.Search;

internal static class SearchFeature
{
    public static IServiceCollection AddSearchFeature(this IServiceCollection services)
    {
        services.AddOptions<SearchOptions>()
            .BindConfiguration(SearchOptions.SectionName)
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddSingleton<SearchRequestValidator>();
        services.AddSingleton<ISearchSessionFactory, SearchSessionFactory>();
        services.TryAddSingleton<ISearchRecorder, NoOpSearchRecorder>();
        return services;
    }

    public static IEndpointRouteBuilder MapSearchEndpoints(this IEndpointRouteBuilder endpoints) => endpoints;
}
