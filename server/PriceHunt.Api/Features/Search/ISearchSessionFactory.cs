namespace PriceHunt.Api.Features.Search;

internal interface ISearchSessionFactory
{
    SearchSession Start(ValidatedSearch search, CancellationToken requestAborted);
}
