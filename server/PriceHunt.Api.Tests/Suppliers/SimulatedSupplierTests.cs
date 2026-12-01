using Microsoft.Extensions.Options;
using Microsoft.Extensions.Time.Testing;
using PriceHunt.Api.Suppliers;

namespace PriceHunt.Api.Tests.Suppliers;

public sealed class SimulatedSupplierTests
{
    private const int FlakyRuns = 1000;
    private static readonly SupplierQuoteRequest Request =
        new("NLRTM", "CNSHA", new DateOnly(2026, 12, 10), new DateOnly(2026, 12, 20));

    private readonly SuppliersOptions _options = SupplierTestOptions.Create();
    private readonly FakeTimeProvider _time = new();

    [Fact]
    public async Task Normal_returns_price_in_range_only_after_its_delay()
    {
        var supplier = CreateSupplier(SupplierBehavior.Normal);

        var quoteTask = supplier.GetQuoteAsync(Request, TestContext.Current.CancellationToken);
        _time.Advance(TimeSpan.FromMilliseconds(_options.MinDelayMs - 1));
        Assert.False(quoteTask.IsCompleted);

        _time.Advance(TimeSpan.FromMilliseconds(_options.MaxDelayMs));
        var quote = await quoteTask;

        Assert.InRange(quote.Price, _options.MinPrice, _options.MaxPrice);
        Assert.Equal(quote.Price, decimal.Round(quote.Price, 2));
        Assert.Equal("USD", quote.Currency);
    }

    [Fact]
    public async Task Normal_throws_operation_cancelled_when_cancelled_during_delay()
    {
        var supplier = CreateSupplier(SupplierBehavior.Normal);
        using var cancellation = new CancellationTokenSource();

        var quoteTask = supplier.GetQuoteAsync(Request, cancellation.Token);
        await cancellation.CancelAsync();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => quoteTask);
    }

    [Fact]
    public async Task Flaky_fails_about_thirty_percent_of_calls()
    {
        var supplier = CreateSupplier(SupplierBehavior.Flaky, SupplierTestOptions.FlakyFailureRate);
        var failures = 0;

        for (var run = 0; run < FlakyRuns; run++)
        {
            var quoteTask = supplier.GetQuoteAsync(Request, TestContext.Current.CancellationToken);
            _time.Advance(TimeSpan.FromMilliseconds(_options.MaxDelayMs));
            try
            {
                await quoteTask;
            }
            catch (SupplierUnavailableException)
            {
                failures++;
            }
        }

        Assert.InRange((double)failures / FlakyRuns, 0.25, 0.35);
    }

    [Fact]
    public async Task Silent_never_responds_and_throws_operation_cancelled_on_cancel()
    {
        var supplier = CreateSupplier(SupplierBehavior.Silent);
        using var cancellation = new CancellationTokenSource();

        var quoteTask = supplier.GetQuoteAsync(Request, cancellation.Token);
        _time.Advance(TimeSpan.FromHours(1));
        Assert.False(quoteTask.IsCompleted);

        await cancellation.CancelAsync();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => quoteTask);
    }

    private SimulatedSupplier CreateSupplier(SupplierBehavior behavior, double? failureRate = null) =>
        new(
            SupplierTestOptions.Item("test", behavior, failureRate),
            _options,
            new SystemRandomSource(Options.Create(_options)),
            _time);
}
