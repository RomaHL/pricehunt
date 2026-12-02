using Microsoft.Extensions.Options;

namespace PriceHunt.Api.Features.Search;

internal sealed class SearchSessionFactory(
    ISearchRecorder recorder,
    TimeProvider timeProvider,
    IOptions<SearchOptions> options,
    ILogger<SearchSession> logger) : ISearchSessionFactory
{
    public SearchSession Start(ValidatedSearch search, CancellationToken requestAborted) =>
        SearchSession.Start(search, recorder, timeProvider, options.Value, logger, requestAborted);
}
