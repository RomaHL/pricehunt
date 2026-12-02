using System.Net.ServerSentEvents;
using System.Runtime.CompilerServices;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.Extensions.DependencyInjection.Extensions;
using PriceHunt.Api.Features.Search.Events;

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

    public static IEndpointRouteBuilder MapSearchEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapPost("/api/search", Search)
            .WithTags("Search")
            .WithName(nameof(Search));

        return endpoints;
    }

    private static Results<ServerSentEventsResult<SearchEvent>, ValidationProblem> Search(
        SearchRequest request,
        SearchRequestValidator validator,
        ISearchSessionFactory sessions,
        CancellationToken requestAborted)
    {
        if (!validator.TryValidate(request, out var search, out var errors))
        {
            return TypedResults.ValidationProblem(errors);
        }

        var session = sessions.Start(search, requestAborted);
        return TypedResults.ServerSentEvents(StreamAsync(session, requestAborted));
    }

    private static async IAsyncEnumerable<SseItem<SearchEvent>> StreamAsync(
        SearchSession session,
        [EnumeratorCancellation] CancellationToken cancellationToken)
    {
        try
        {
            await foreach (var searchEvent in session.Events.ReadAllAsync(cancellationToken))
            {
                yield return new SseItem<SearchEvent>(searchEvent, searchEvent.EventName);
            }
        }
        finally
        {
            await session.Completion;
        }
    }
}
