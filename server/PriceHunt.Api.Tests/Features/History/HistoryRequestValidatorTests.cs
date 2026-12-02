using PriceHunt.Api.Features.History;

namespace PriceHunt.Api.Tests.Features.History;

public sealed class HistoryRequestValidatorTests
{
    private static readonly HistoryRequest Empty = new(null, null, null, null, null, null, null, null, null, null);

    [Fact]
    public void Empty_request_uses_defaults()
    {
        Assert.True(HistoryRequestValidator.TryValidate(Empty, out var query, out _));
        Assert.Null(query.StartUtc);
        Assert.Null(query.EndUtc);
        Assert.Empty(query.SupplierIds);
        Assert.Null(query.FromLocation);
        Assert.Null(query.ToLocation);
        Assert.Empty(query.Statuses);
        Assert.Equal(HistorySortColumn.Date, query.SortBy);
        Assert.Equal(SortDirection.Descending, query.SortDirection);
        Assert.Equal(1, query.Page);
        Assert.Equal(20, query.PageSize);
    }

    [Fact]
    public void Dates_with_offset_are_converted_to_utc()
    {
        var request = Empty with { StartDate = "2026-12-01T00:00:00+02:00", EndDate = "2026-12-02T00:00:00Z" };

        Assert.True(HistoryRequestValidator.TryValidate(request, out var query, out _));
        Assert.Equal(new DateTime(2026, 11, 30, 22, 0, 0, DateTimeKind.Utc), query.StartUtc);
        Assert.Equal(DateTimeKind.Utc, query.StartUtc?.Kind);
        Assert.Equal(new DateTime(2026, 12, 2, 0, 0, 0, DateTimeKind.Utc), query.EndUtc);
    }

    [Theory]
    [InlineData("2026-12-01")]
    [InlineData("2026-12-01T00:00:00")]
    [InlineData("yesterday")]
    public void Date_without_offset_is_rejected(string value)
    {
        AssertInvalid(Empty with { StartDate = value }, "startDate");
    }

    [Theory]
    [InlineData("2026-11-30T00:00:00Z")]
    [InlineData("2026-12-01T00:00:00Z")]
    public void End_not_after_start_is_rejected(string end)
    {
        AssertInvalid(Empty with { StartDate = "2026-12-01T00:00:00Z", EndDate = end }, "endDate");
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void Page_below_one_is_rejected(int page)
    {
        AssertInvalid(Empty with { Page = page }, "page");
    }

    [Theory]
    [InlineData(0)]
    [InlineData(101)]
    public void Page_size_outside_range_is_rejected(int pageSize)
    {
        AssertInvalid(Empty with { PageSize = pageSize }, "pageSize");
    }

    [Fact]
    public void Maximum_page_size_is_accepted()
    {
        Assert.True(HistoryRequestValidator.TryValidate(Empty with { PageSize = 100 }, out var query, out _));
        Assert.Equal(100, query.PageSize);
    }

    [Fact]
    public void Unknown_sort_values_and_statuses_are_rejected()
    {
        AssertInvalid(
            Empty with { SortBy = "Id", SortDirection = "up", Statuses = ["Succeeded", "Lost"] },
            "sortBy",
            "sortDirection",
            "statuses");
    }

    [Theory]
    [InlineData("date", nameof(HistorySortColumn.Date))]
    [InlineData("ROUTE", nameof(HistorySortColumn.Route))]
    [InlineData("supplier", nameof(HistorySortColumn.Supplier))]
    [InlineData("Price", nameof(HistorySortColumn.Price))]
    [InlineData("responsetime", nameof(HistorySortColumn.ResponseTime))]
    public void Sort_column_names_are_case_insensitive(string sortBy, string expected)
    {
        Assert.True(HistoryRequestValidator.TryValidate(Empty with { SortBy = sortBy, SortDirection = "ASC" }, out var query, out _));
        Assert.Equal(Enum.Parse<HistorySortColumn>(expected), query.SortBy);
        Assert.Equal(SortDirection.Ascending, query.SortDirection);
    }

    [Fact]
    public void Statuses_are_case_insensitive_and_deduplicated()
    {
        Assert.True(HistoryRequestValidator.TryValidate(Empty with { Statuses = ["failed", "NoResponse", "FAILED"] }, out var query, out _));
        Assert.Equal([SupplierResponseStatus.Failed, SupplierResponseStatus.NoResponse], query.Statuses);
    }

    [Fact]
    public void Blank_filters_are_ignored_and_locations_normalized()
    {
        var request = Empty with { SupplierIds = ["alpha", " ", "alpha", "beta"], FromLocation = " nlrtm ", ToLocation = "" };

        Assert.True(HistoryRequestValidator.TryValidate(request, out var query, out _));
        Assert.Equal(["alpha", "beta"], query.SupplierIds);
        Assert.Equal("NLRTM", query.FromLocation);
        Assert.Null(query.ToLocation);
    }

    private static void AssertInvalid(HistoryRequest request, params string[] fields)
    {
        Assert.False(HistoryRequestValidator.TryValidate(request, out var query, out var errors));
        Assert.Null(query);
        Assert.Equal(fields.Order(), errors.Keys.Order());
    }
}
