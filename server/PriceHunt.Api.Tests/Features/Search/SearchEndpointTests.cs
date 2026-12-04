using System.Net;
using System.Net.ServerSentEvents;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using PriceHunt.Api.Suppliers;
using PriceHunt.Api.Tests.Common;

namespace PriceHunt.Api.Tests.Features.Search;

public sealed class SearchEndpointTests : IDisposable
{
    private static readonly Uri SearchUri = new("/api/search", UriKind.Relative);
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private static readonly TimeSpan EventWaitLimit = TimeSpan.FromSeconds(10);

    private readonly PriceHuntApiFactory _rootFactory = new();
    private readonly WebApplicationFactory<Program> _factory;

    public SearchEndpointTests() =>
        _factory = _rootFactory.WithWebHostBuilder(builder => builder
            .UseSetting("Suppliers:MinDelayMs", "1")
            .UseSetting("Suppliers:MaxDelayMs", "20"));

    [Fact]
    public async Task Search_streams_started_quotes_and_completed_events()
    {
        using var client = _factory.CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Post, SearchUri)
        {
            Content = JsonContent.Create(
                new SearchBody("NLRTM", "CNSHA", "2026-12-10", "2026-12-20", ["bluewake", "coralbay"]),
                options: Json),
        };

        using var response = await client.SendAsync(
            request, HttpCompletionOption.ResponseHeadersRead, TestContext.Current.CancellationToken);
        var stream = await response.Content.ReadAsStreamAsync(TestContext.Current.CancellationToken);
        var items = new List<SseItem<string>>();
        await foreach (var item in SseParser.Create(stream).EnumerateAsync(TestContext.Current.CancellationToken))
        {
            items.Add(item);
        }

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("text/event-stream", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal(["identity"], response.Content.Headers.ContentEncoding);
        Assert.True(response.Headers.CacheControl?.NoCache);
        Assert.Equal(["search-started", "quote", "quote", "search-ended"], items.Select(item => item.EventType));

        var payloads = items.Select(item => JsonElement.Parse(item.Data)).ToList();
        var searchId = payloads[0].GetProperty("searchId").GetGuid();
        Assert.All(payloads, payload => Assert.Equal(searchId, payload.GetProperty("searchId").GetGuid()));
        Assert.All(payloads, payload => Assert.False(payload.TryGetProperty("eventName", out _)));
        Assert.Equal(
            ["bluewake", "coralbay"],
            payloads.Skip(1).Take(2).Select(payload => payload.GetProperty("supplierId").GetString()).Order());

        var ended = JsonSerializer.Deserialize<SearchEndedPayload>(items[^1].Data, Json);
        Assert.Equal(new SearchEndedPayload("Completed", 2, 2, 2, 0, 0), ended);
    }

    [Fact]
    public async Task A_quote_reaches_the_client_while_another_supplier_is_still_pending()
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        var fast = new ControllableSupplier("fast");
        var slow = new ControllableSupplier("slow");
        using var factory = _rootFactory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.AddSingleton<ISupplier>(fast);
            services.AddSingleton<ISupplier>(slow);
        }));
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Post, SearchUri)
        {
            Content = JsonContent.Create(
                new SearchBody("NLRTM", "CNSHA", "2026-12-10", "2026-12-20", ["fast", "slow"]),
                options: Json),
        };

        using var response = await client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancellationToken);
        var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
        await using var events = SseParser.Create(stream).EnumerateAsync(cancellationToken).GetAsyncEnumerator(cancellationToken);
        var started = await NextEventTypeAsync(events);
        fast.Respond(100m);
        var first = await NextEventTypeAsync(events);
        var firstSupplier = JsonElement.Parse(events.Current.Data).GetProperty("supplierId").GetString();
        var slowStillRunning = !slow.ReceivedToken.IsCancellationRequested;
        slow.Respond(200m);
        var rest = new List<string>();
        while (await events.MoveNextAsync())
        {
            rest.Add(events.Current.EventType);
        }

        Assert.Equal("search-started", started);
        Assert.Equal("quote", first);
        Assert.Equal("fast", firstSupplier);
        Assert.True(slowStillRunning);
        Assert.Equal(["quote", "search-ended"], rest);
    }

    [Fact]
    public async Task Invalid_request_returns_validation_problem_before_streaming()
    {
        using var client = _factory.CreateClient();

        using var response = await client.PostAsJsonAsync(
            SearchUri,
            new SearchBody("NLRTM", "NLRTM", "2026-12-10", "2026-12-20", null),
            TestContext.Current.CancellationToken);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>(TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.True(problem.GetProperty("errors").TryGetProperty("toLocation", out _));
    }

    public void Dispose() => _rootFactory.Dispose();

    private static async Task<string> NextEventTypeAsync(IAsyncEnumerator<SseItem<string>> events)
    {
        Assert.True(await events.MoveNextAsync().AsTask().WaitAsync(EventWaitLimit, TestContext.Current.CancellationToken));
        return events.Current.EventType;
    }

    private sealed record SearchBody(
        string FromLocation,
        string ToLocation,
        string FromDate,
        string ToDate,
        IReadOnlyList<string>? SupplierIds);

    private sealed record SearchEndedPayload(
        string Status,
        int TotalCount,
        int RespondedCount,
        int SucceededCount,
        int FailedCount,
        int NoResponseCount);
}
