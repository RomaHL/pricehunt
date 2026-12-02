using System.Net;
using System.Text.Json;

namespace PriceHunt.Api.Tests.Features.History;

public sealed class HistoryEndpointTests(HistoryApiFixture fixture) : IClassFixture<HistoryApiFixture>
{
    private const int SeededRowCount = 10;

    private static CancellationToken CancellationToken => TestContext.Current.CancellationToken;

    [Theory]
    [InlineData("date", "asc", new long[] { 2, 3, 5, 4, 7, 6, 8, 1, 9, 10 })]
    [InlineData("date", "desc", new long[] { 10, 9, 1, 8, 6, 7, 4, 5, 3, 2 })]
    [InlineData("route", "asc", new long[] { 6, 8, 1, 2, 3, 5, 9, 10, 4, 7 })]
    [InlineData("route", "desc", new long[] { 7, 4, 10, 9, 5, 3, 2, 1, 8, 6 })]
    [InlineData("supplier", "asc", new long[] { 1, 3, 4, 2, 6, 10, 7, 9, 5, 8 })]
    [InlineData("supplier", "desc", new long[] { 8, 5, 9, 7, 10, 6, 2, 4, 3, 1 })]
    [InlineData("price", "asc", new long[] { 6, 2, 4, 3, 1, 5, 7, 8, 9, 10 })]
    [InlineData("price", "desc", new long[] { 1, 3, 4, 2, 6, 10, 9, 8, 7, 5 })]
    [InlineData("responseTime", "asc", new long[] { 9, 2, 4, 3, 1, 7, 6, 5, 8, 10 })]
    [InlineData("responseTime", "desc", new long[] { 6, 7, 1, 3, 4, 2, 9, 10, 8, 5 })]
    public async Task Sorts_by_every_column_with_id_tiebreak_and_nulls_last(
        string sortBy, string sortDirection, long[] expectedIds)
    {
        var page = await GetAsync($"sortBy={sortBy}&sortDirection={sortDirection}");

        Assert.Equal(expectedIds, page.Items.Select(item => item.Id));
    }

    [Fact]
    public async Task Default_order_is_newest_first()
    {
        var page = await GetAsync(string.Empty);

        Assert.Equal([10, 9, 1, 8, 6, 7, 4, 5, 3, 2], page.Items.Select(item => item.Id));
        Assert.Equal(1, page.Page);
        Assert.Equal(20, page.PageSize);
        Assert.Equal(SeededRowCount, page.TotalCount);
    }

    [Theory]
    [InlineData("2026-12-01T01:00:00Z", "2026-12-02T00:00:00Z")]
    [InlineData("2026-12-01T03:00:00+02:00", "2026-12-02T02:00:00+02:00")]
    [InlineData("2026-11-30T20:00:00-05:00", "2026-12-01T19:00:00-05:00")]
    public async Task Start_is_inclusive_and_end_is_exclusive_in_any_offset(string start, string end)
    {
        var ids = await GetIdsAsync($"startDate={Escape(start)}&endDate={Escape(end)}");

        Assert.Equal([2, 3, 5, 4, 7], ids);
    }

    [Fact]
    public async Task Only_end_date_filters_open_start()
    {
        var ids = await GetIdsAsync($"endDate={Escape("2026-12-01T02:00:00Z")}");

        Assert.Equal([2, 3, 5], ids);
    }

    [Fact]
    public async Task Only_start_date_filters_open_end()
    {
        var ids = await GetIdsAsync($"startDate={Escape("2026-12-03T00:00:00Z")}");

        Assert.Equal([1, 9, 10], ids);
    }

    [Theory]
    [InlineData("supplierIds=alpha", new long[] { 3, 4, 1 })]
    [InlineData("supplierIds=beta&supplierIds=delta", new long[] { 2, 7, 6, 9, 10 })]
    [InlineData("supplierIds=alpha&supplierIds=beta&supplierIds=gamma&supplierIds=delta", new long[] { 2, 3, 5, 4, 7, 6, 8, 1, 9, 10 })]
    [InlineData("", new long[] { 2, 3, 5, 4, 7, 6, 8, 1, 9, 10 })]
    public async Task Filters_by_one_several_or_all_suppliers(string filter, long[] expectedIds)
    {
        Assert.Equal(expectedIds, await GetIdsAsync(filter));
    }

    [Fact]
    public async Task Supplier_filter_ignores_case()
    {
        var ids = await GetIdsAsync("supplierIds=ALPHA");

        Assert.Equal([3, 4, 1], ids);
    }

    [Theory]
    [InlineData("fromLocation=NLRTM", new long[] { 2, 3, 5, 4, 7, 1, 9, 10 })]
    [InlineData("toLocation=CNSHA", new long[] { 2, 3, 5, 6, 8, 1, 9, 10 })]
    [InlineData("fromLocation=nlrtm&toLocation=cnsha", new long[] { 2, 3, 5, 1, 9, 10 })]
    [InlineData("fromLocation=USLAX", new long[] { })]
    public async Task Filters_by_locations(string filter, long[] expectedIds)
    {
        Assert.Equal(expectedIds, await GetIdsAsync(filter));
    }

    [Theory]
    [InlineData("statuses=Succeeded", new long[] { 2, 3, 4, 6, 1 })]
    [InlineData("statuses=Failed", new long[] { 7, 9 })]
    [InlineData("statuses=failed&statuses=NoResponse", new long[] { 5, 7, 8, 9, 10 })]
    public async Task Filters_by_statuses(string filter, long[] expectedIds)
    {
        Assert.Equal(expectedIds, await GetIdsAsync(filter));
    }

    [Fact]
    public async Task Combines_filters()
    {
        var filter = $"supplierIds=beta&fromLocation=NLRTM&statuses=Succeeded&statuses=NoResponse&startDate={Escape("2026-12-01T00:00:00Z")}";

        var ids = await GetIdsAsync(filter);


        Assert.Equal([2, 10], ids);
    }

    [Theory]
    [InlineData(1, new long[] { 2, 3, 5, 4 })]
    [InlineData(2, new long[] { 7, 6, 8, 1 })]
    [InlineData(3, new long[] { 9, 10 })]
    [InlineData(4, new long[] { })]
    public async Task Pages_through_all_rows_with_constant_total(int pageNumber, long[] expectedIds)
    {
        var page = await GetAsync($"sortBy=date&sortDirection=asc&pageSize=4&page={pageNumber}");

        Assert.Equal(expectedIds, page.Items.Select(item => item.Id));
        Assert.Equal(pageNumber, page.Page);
        Assert.Equal(4, page.PageSize);
        Assert.Equal(SeededRowCount, page.TotalCount);
    }

    [Fact]
    public async Task Total_count_reflects_filters()
    {
        var page = await GetAsync("statuses=Succeeded&sortBy=date&sortDirection=asc&pageSize=2&page=2");

        Assert.Equal([4, 6], page.Items.Select(item => item.Id));
        Assert.Equal(5, page.TotalCount);
    }

    [Fact]
    public async Task Maximum_page_size_returns_all_rows()
    {
        var page = await GetAsync("pageSize=100");

        Assert.Equal(SeededRowCount, page.Items.Count);
        Assert.Equal(100, page.PageSize);
    }

    [Fact]
    public async Task Item_contains_route_names_price_and_utc_time()
    {
        var page = await GetAsync("sortBy=date&sortDirection=asc&pageSize=1");

        var item = Assert.Single(page.Items);
        Assert.Equal(2, item.Id);
        Assert.Equal(HistorySeed.RotterdamShanghaiEarly, item.SearchId);
        Assert.Equal(new DateTimeOffset(2026, 12, 1, 1, 0, 0, TimeSpan.Zero), item.ReceivedAt);
        Assert.Equal(TimeSpan.Zero, item.ReceivedAt.Offset);
        Assert.Equal(new RouteEndResponse("NLRTM", "Rotterdam"), item.From);
        Assert.Equal(new RouteEndResponse("CNSHA", "Shanghai"), item.To);
        Assert.Equal("beta", item.SupplierId);
        Assert.Equal("Beta Cargo", item.SupplierName);
        Assert.Equal("Succeeded", item.Status);
        Assert.Equal(1200.00m, item.Price);
        Assert.Equal("USD", item.Currency);
        Assert.Equal(800, item.ResponseTimeMs);
    }

    [Fact]
    public async Task No_response_item_has_no_price_or_response_time()
    {
        var page = await GetAsync("statuses=NoResponse&sortBy=date&sortDirection=asc&pageSize=1");

        var item = Assert.Single(page.Items);
        Assert.Equal("NoResponse", item.Status);
        Assert.Null(item.Price);
        Assert.Null(item.Currency);
        Assert.Null(item.ResponseTimeMs);
    }

    [Fact]
    public async Task Invalid_parameters_return_validation_problem()
    {
        using var client = fixture.Factory.CreateClient();

        using var response = await client.GetAsync(
            new Uri("/api/history?pageSize=101&sortBy=id&statuses=Lost", UriKind.Relative), CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        using var problem = JsonDocument.Parse(await response.Content.ReadAsStringAsync(CancellationToken));
        var errors = problem.RootElement.GetProperty("errors").EnumerateObject().Select(error => error.Name);
        Assert.Equal(["pageSize", "sortBy", "statuses"], errors.Order());
    }

    private static string Escape(string value) => Uri.EscapeDataString(value);

    private async Task<long[]> GetIdsAsync(string filter)
    {
        var page = await GetAsync($"sortBy=date&sortDirection=asc&{filter}");
        return [.. page.Items.Select(item => item.Id)];
    }

    private async Task<HistoryPageResponse> GetAsync(string query)
    {
        using var client = fixture.Factory.CreateClient();
        var page = await client.GetFromJsonAsync<HistoryPageResponse>(
            new Uri($"/api/history?{query}", UriKind.Relative), CancellationToken);
        Assert.NotNull(page);
        return page;
    }

    private sealed record HistoryPageResponse(List<HistoryItemResponse> Items, int Page, int PageSize, int TotalCount);

    private sealed record HistoryItemResponse(
        long Id,
        Guid SearchId,
        DateTimeOffset ReceivedAt,
        RouteEndResponse From,
        RouteEndResponse To,
        string SupplierId,
        string SupplierName,
        string Status,
        decimal? Price,
        string? Currency,
        int? ResponseTimeMs);

    private sealed record RouteEndResponse(string Code, string Name);
}
