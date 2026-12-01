using PriceHunt.Api.Suppliers;

namespace PriceHunt.Api.Tests.Suppliers;

public sealed class SuppliersOptionsValidatorTests
{
    private readonly SuppliersOptionsValidator _validator = new();

    [Fact]
    public void Valid_options_pass()
    {
        var result = _validator.Validate(null, SupplierTestOptions.Create());

        Assert.True(result.Succeeded);
    }

    [Fact]
    public void Duplicate_ids_ignoring_case_fail()
    {
        var options = SupplierTestOptions.Create([SupplierTestOptions.Item("acme"), SupplierTestOptions.Item("ACME")]);

        AssertFails(options, "used more than once");
    }

    [Fact]
    public void Min_delay_not_less_than_max_delay_fails()
    {
        var valid = SupplierTestOptions.Create();
        var options = Copy(valid, minDelayMs: valid.MaxDelayMs);

        AssertFails(options, "MinDelayMs");
    }

    [Fact]
    public void Min_price_not_less_than_max_price_fails()
    {
        var valid = SupplierTestOptions.Create();
        var options = Copy(valid, minPrice: valid.MaxPrice + 1);

        AssertFails(options, "MinPrice");
    }

    [Theory]
    [InlineData(-0.1)]
    [InlineData(1.1)]
    public void Failure_rate_outside_zero_to_one_fails(double failureRate)
    {
        var options = SupplierTestOptions.Create([SupplierTestOptions.Item("flaky", SupplierBehavior.Flaky, failureRate)]);

        AssertFails(options, "between 0 and 1");
    }

    [Fact]
    public void Flaky_without_failure_rate_fails()
    {
        var options = SupplierTestOptions.Create([SupplierTestOptions.Item("flaky", SupplierBehavior.Flaky)]);

        AssertFails(options, "must have a FailureRate");
    }

    [Fact]
    public void Empty_items_fail()
    {
        var options = SupplierTestOptions.Create([]);

        AssertFails(options, "at least one supplier");
    }

    private void AssertFails(SuppliersOptions options, string expectedMessagePart)
    {
        var result = _validator.Validate(null, options);

        Assert.True(result.Failed);
        Assert.Contains(result.Failures!, failure => failure.Contains(expectedMessagePart, StringComparison.Ordinal));
    }

    private static SuppliersOptions Copy(SuppliersOptions source, int? minDelayMs = null, decimal? minPrice = null) => new()
    {
        MinDelayMs = minDelayMs ?? source.MinDelayMs,
        MaxDelayMs = source.MaxDelayMs,
        MinPrice = minPrice ?? source.MinPrice,
        MaxPrice = source.MaxPrice,
        Currency = source.Currency,
        Seed = source.Seed,
        Items = source.Items,
    };
}
