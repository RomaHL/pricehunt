using PriceHunt.Api.Features.History;
using PriceHunt.Api.Features.Reference;
using PriceHunt.Api.Features.Search;
using PriceHunt.Api.Persistence.Entities;
using PriceHunt.Api.Persistence.Seeding;
using PriceHunt.Api.Suppliers;
using PriceHunt.Api.Tests.Suppliers;

namespace PriceHunt.Api.Tests.Persistence;

public sealed class DemoHistoryGeneratorTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 2, 12, 0, 0, TimeSpan.Zero);
    private static readonly TimeSpan SearchTimeout = TimeSpan.FromSeconds(6);

    private static readonly SuppliersOptions Suppliers = SupplierTestOptions.Create(
    [
        SupplierTestOptions.Item("normal-1"),
        SupplierTestOptions.Item("normal-2"),
        SupplierTestOptions.Item("normal-3"),
        SupplierTestOptions.Item("normal-4"),
        SupplierTestOptions.Item("normal-5"),
        SupplierTestOptions.Item("flaky", SupplierBehavior.Flaky, SupplierTestOptions.FlakyFailureRate),
        SupplierTestOptions.Item("silent", SupplierBehavior.Silent),
    ]);

    public static TheoryData<int> Seeds => [1, 7, 42, DemoHistorySeeder.DemoRandomSeed];

    [Theory]
    [MemberData(nameof(Seeds))]
    public void Creates_finished_searches_within_the_period_in_chronological_order(int seed)
    {
        var searches = Create(seed);

        Assert.Equal(DemoHistoryGenerator.SearchCount, searches.Count);
        Assert.Equal(searches.OrderBy(search => search.CreatedAtUtc), searches);
        Assert.All(searches, search =>
        {
            Assert.InRange(search.CreatedAtUtc, (Now - DemoHistoryGenerator.Period).UtcDateTime, Now.UtcDateTime);
            Assert.NotEqual(Now.UtcDateTime, search.CreatedAtUtc);
            Assert.NotEqual(SearchStatus.Running, search.Status);
            Assert.NotNull(search.CompletedAtUtc);
            Assert.InRange(search.CompletedAtUtc.Value - search.CreatedAtUtc, TimeSpan.Zero, SearchTimeout);
            Assert.True(search.FromDate > DateOnly.FromDateTime(search.CreatedAtUtc));
            Assert.True(search.FromDate < search.ToDate);
        });
    }

    [Theory]
    [MemberData(nameof(Seeds))]
    public void Every_selected_supplier_has_exactly_one_response(int seed)
    {
        Assert.All(Create(seed), search =>
        {
            var selected = search.Suppliers.Select(supplier => supplier.SupplierId).ToList();
            Assert.Equal(selected.Count, search.SupplierCount);
            Assert.Equal(selected.Order(), search.Responses.Select(response => response.SupplierId).Order());
            Assert.All(search.Responses, response => Assert.Equal(search.Id, response.SearchId));
        });
    }

    [Theory]
    [MemberData(nameof(Seeds))]
    public void Responses_follow_supplier_behaviour(int seed)
    {
        Assert.All(Create(seed), search => Assert.All(search.Responses, response =>
        {
            Assert.Equal(SupplierTestOptions.Item(response.SupplierId).Name, response.SupplierName);
            Assert.InRange(response.ReceivedAtUtc, search.CreatedAtUtc, search.CompletedAtUtc!.Value);
            switch (response.Status)
            {
                case SupplierResponseStatus.Succeeded:
                    Assert.NotEqual("silent", response.SupplierId);
                    Assert.InRange(response.PriceCents!.Value, 20_000, 500_000);
                    Assert.Equal("USD", response.Currency);
                    AssertAnsweredAfterItsDelay(search, response);
                    break;
                case SupplierResponseStatus.Failed:
                    Assert.Equal("flaky", response.SupplierId);
                    Assert.Equal(SearchSession.UnavailableReason, response.ErrorMessage);
                    Assert.Null(response.PriceCents);
                    AssertAnsweredAfterItsDelay(search, response);
                    break;
                default:
                    Assert.Equal(search.CompletedAtUtc, response.ReceivedAtUtc);
                    Assert.Null(response.PriceCents);
                    Assert.Null(response.ResponseTimeMs);
                    break;
            }
        }));
    }

    [Theory]
    [MemberData(nameof(Seeds))]
    public void Status_matches_how_the_search_ended(int seed)
    {
        Assert.All(Create(seed), search =>
        {
            var duration = search.CompletedAtUtc!.Value - search.CreatedAtUtc;
            var missing = search.Responses.Any(response => response.Status == SupplierResponseStatus.NoResponse);
            switch (search.Status)
            {
                case SearchStatus.Completed:
                    Assert.False(missing);
                    Assert.Equal(search.CompletedAtUtc, search.Responses.Max(response => response.ReceivedAtUtc));
                    break;
                case SearchStatus.TimedOut:
                    Assert.True(missing);
                    Assert.Equal(SearchTimeout, duration);
                    break;
                default:
                    Assert.Equal(SearchStatus.Cancelled, search.Status);
                    Assert.True(duration < SearchTimeout);
                    break;
            }
        });
    }

    [Fact]
    public void Routes_connect_two_different_known_ports()
    {
        var ports = new PortCatalog();

        Assert.All(DemoHistoryGenerator.Routes, route =>
        {
            Assert.True(ports.Contains(route.From));
            Assert.True(ports.Contains(route.To));
            Assert.NotEqual(route.From, route.To);
        });
    }

    [Fact]
    public void Demo_seed_shows_every_search_status_and_every_response_status()
    {
        var searches = Create(DemoHistorySeeder.DemoRandomSeed);

        Assert.Equal(
            [SearchStatus.Completed, SearchStatus.TimedOut, SearchStatus.Cancelled],
            searches.Select(search => search.Status).Distinct().Order());
        Assert.Equal(
            [SupplierResponseStatus.Succeeded, SupplierResponseStatus.Failed, SupplierResponseStatus.NoResponse],
            searches.SelectMany(search => search.Responses).Select(response => response.Status).Distinct().Order());
        Assert.True(searches.DistinctBy(search => (search.FromLocation, search.ToLocation)).Count() > 1);
        Assert.Contains(searches, search => search.SupplierCount < Suppliers.Items.Count);
    }

    private static IReadOnlyList<SearchEntity> Create(int seed) =>
        new DemoHistoryGenerator(Suppliers, SearchTimeout).Create(Now, new Random(seed));

    private static void AssertAnsweredAfterItsDelay(SearchEntity search, SupplierResponseEntity response)
    {
        Assert.InRange(response.ResponseTimeMs!.Value, Suppliers.MinDelayMs, Suppliers.MaxDelayMs);
        Assert.Equal(search.CreatedAtUtc.AddMilliseconds(response.ResponseTimeMs.Value), response.ReceivedAtUtc);
    }
}
