using System.Net;
using System.Text;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;

namespace PriceHunt.Api.Tests.Common.Errors;

public sealed class GlobalExceptionHandlerTests(PriceHuntApiFactory factory)
    : IClassFixture<PriceHuntApiFactory>
{
    private const string ThrowingPath = "/test/throw";
    private const string SecretMessage = "secret internal detail";

    [Fact]
    public async Task Unhandled_exception_returns_problem_details_without_internals()
    {
        using var client = factory
            .WithWebHostBuilder(builder => builder.ConfigureServices(services =>
                services.AddSingleton<IStartupFilter, ThrowingEndpointStartupFilter>()))
            .CreateClient();
        var cancellationToken = TestContext.Current.CancellationToken;

        using var response = await client.GetAsync(new Uri(ThrowingPath, UriKind.Relative), cancellationToken);
        var body = await response.Content.ReadAsStringAsync(cancellationToken);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>(cancellationToken);

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal(StatusCodes.Status500InternalServerError, problem?.Status);
        Assert.DoesNotContain(SecretMessage, body, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Malformed_request_body_returns_bad_request_problem_details()
    {
        using var client = factory.CreateClient();
        using var content = new StringContent("{\"fromLocation\":", Encoding.UTF8, "application/json");

        using var response = await client.PostAsync(
            new Uri("/api/search", UriKind.Relative), content, TestContext.Current.CancellationToken);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>(TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal(StatusCodes.Status400BadRequest, problem?.Status);
    }

    [Fact]
    public async Task Unparsable_query_value_returns_bad_request_problem_details()
    {
        using var client = factory.CreateClient();

        using var response = await client.GetAsync(
            new Uri("/api/history?page=abc", UriKind.Relative), TestContext.Current.CancellationToken);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>(TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal(StatusCodes.Status400BadRequest, problem?.Status);
    }

    private sealed class ThrowingEndpointStartupFilter : IStartupFilter
    {
        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
        {
            next(app);
            app.Map(ThrowingPath, branch => branch.Run(_ => throw new InvalidOperationException(SecretMessage)));
        };
    }
}
