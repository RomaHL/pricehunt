using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using PriceHunt.Api.Persistence;

namespace PriceHunt.Api.Tests.Features.History;

public sealed class HistoryQueryTranslationTests(HistoryApiFixture fixture) : IClassFixture<HistoryApiFixture>
{
    [Fact]
    public async Task Filtered_sorted_page_runs_as_count_and_page_sql_statements()
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        var capture = new CommandCapture();
        await using var factory = fixture.Factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.ConfigureDbContext<PriceHuntDbContext>(options => options.AddInterceptors(capture))));
        using var client = factory.CreateClient();
        capture.Clear();

        var query = "startDate=2026-12-01T00%3A00%3A00Z&endDate=2026-12-04T00%3A00%3A00Z"
            + "&supplierIds=alpha&supplierIds=beta&fromLocation=NLRTM&toLocation=CNSHA"
            + "&statuses=Succeeded&statuses=NoResponse&sortBy=price&sortDirection=desc&page=2&pageSize=2";
        using var response = await client.GetAsync(new Uri($"/api/history?{query}", UriKind.Relative), cancellationToken);
        response.EnsureSuccessStatusCode();

        Assert.Equal(2, capture.Commands.Count);
        var count = capture.Commands[0];
        var page = capture.Commands[1];
        TestContext.Current.TestOutputHelper?.WriteLine($"{count}\n\n{page}");

        Assert.StartsWith("SELECT COUNT(*)", count, StringComparison.Ordinal);
        foreach (var sql in capture.Commands)
        {
            Assert.Contains("INNER JOIN \"Searches\"", sql, StringComparison.Ordinal);
            Assert.Contains("\"s\".\"ReceivedAtUtc\" >= @", sql, StringComparison.Ordinal);
            Assert.Contains("\"s\".\"ReceivedAtUtc\" < @", sql, StringComparison.Ordinal);
            Assert.Contains("\"s\".\"SupplierId\" COLLATE \"NOCASE\" IN (", sql, StringComparison.Ordinal);
            Assert.Contains("\"s0\".\"FromLocation\" = @", sql, StringComparison.Ordinal);
            Assert.Contains("\"s0\".\"ToLocation\" = @", sql, StringComparison.Ordinal);
            Assert.Contains("\"s\".\"Status\" IN (", sql, StringComparison.Ordinal);
        }

        Assert.Contains(
            "ORDER BY \"s\".\"PriceCents\" IS NULL, \"s\".\"PriceCents\" DESC, \"s\".\"Id\" DESC",
            page,
            StringComparison.Ordinal);
        Assert.Contains("LIMIT @", page, StringComparison.Ordinal);
        Assert.Contains("OFFSET @", page, StringComparison.Ordinal);
    }
}
