using PriceHunt.Api.Tests.Common;

namespace PriceHunt.Api.Tests.Features.History;

public sealed class HistoryApiFixture : IAsyncLifetime
{
    public PriceHuntApiFactory Factory { get; } = new();

    public async ValueTask InitializeAsync() =>
        await HistorySeed.SeedAsync(Factory.Services, TestContext.Current.CancellationToken);

    public async ValueTask DisposeAsync() => await Factory.DisposeAsync();
}
