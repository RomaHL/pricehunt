using System.Net;

namespace PriceHunt.Api.Tests.Features.History;

public sealed class SearchDetailsEndpointTests(HistoryApiFixture fixture) : IClassFixture<HistoryApiFixture>
{
    private static CancellationToken CancellationToken => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Returns_search_with_all_responses_in_arrival_order()
    {
        using var client = fixture.Factory.CreateClient();

        var search = await client.GetFromJsonAsync<SearchDetailsResponse>(
            new Uri($"/api/searches/{HistorySeed.RotterdamShanghaiLate}", UriKind.Relative), CancellationToken);

        Assert.NotNull(search);
        Assert.Equal(HistorySeed.RotterdamShanghaiLate, search.Id);
        Assert.Equal(new RouteEndResponse("NLRTM", "Rotterdam"), search.From);
        Assert.Equal(new RouteEndResponse("CNSHA", "Shanghai"), search.To);
        Assert.Equal(new DateOnly(2026, 12, 10), search.FromDate);
        Assert.Equal(new DateOnly(2026, 12, 20), search.ToDate);
        Assert.Equal(new DateTimeOffset(2026, 12, 3, 0, 0, 0, TimeSpan.Zero), search.CreatedAt);
        Assert.Equal(new DateTimeOffset(2026, 12, 3, 0, 0, 6, TimeSpan.Zero), search.CompletedAt);
        Assert.Equal("TimedOut", search.Status);
        Assert.Equal(["alpha", "beta", "delta"], search.SupplierIds);
        Assert.Equal([1, 9, 10], search.Responses.Select(response => response.Id));

        var succeeded = search.Responses[0];
        Assert.Equal(new SearchResponseItemResponse(
            1, "alpha", "Alpha Lines", "Succeeded", 2000.00m, "USD", 1500, null,
            new DateTimeOffset(2026, 12, 3, 0, 0, 0, TimeSpan.Zero)), succeeded);

        var failed = search.Responses[1];
        Assert.Equal("Failed", failed.Status);
        Assert.Equal("Supplier unavailable", failed.ErrorMessage);
        Assert.Null(failed.Price);

        var noResponse = search.Responses[2];
        Assert.Equal("NoResponse", noResponse.Status);
        Assert.Null(noResponse.ResponseTimeMs);
    }

    [Fact]
    public async Task Unknown_search_returns_not_found_problem()
    {
        using var client = fixture.Factory.CreateClient();

        using var response = await client.GetAsync(
            new Uri($"/api/searches/{Guid.NewGuid()}", UriKind.Relative), CancellationToken);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    private sealed record SearchDetailsResponse(
        Guid Id,
        RouteEndResponse From,
        RouteEndResponse To,
        DateOnly FromDate,
        DateOnly ToDate,
        DateTimeOffset CreatedAt,
        DateTimeOffset? CompletedAt,
        string Status,
        List<string> SupplierIds,
        List<SearchResponseItemResponse> Responses);

    private sealed record SearchResponseItemResponse(
        long Id,
        string SupplierId,
        string SupplierName,
        string Status,
        decimal? Price,
        string? Currency,
        int? ResponseTimeMs,
        string? ErrorMessage,
        DateTimeOffset ReceivedAt);

    private sealed record RouteEndResponse(string Code, string Name);
}
