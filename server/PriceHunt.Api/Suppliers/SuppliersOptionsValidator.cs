using Microsoft.Extensions.Options;

namespace PriceHunt.Api.Suppliers;

internal sealed class SuppliersOptionsValidator : IValidateOptions<SuppliersOptions>
{
    public ValidateOptionsResult Validate(string? name, SuppliersOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);

        var failures = new List<string>();

        if (options.MinDelayMs >= options.MaxDelayMs)
        {
            failures.Add("MinDelayMs must be less than MaxDelayMs.");
        }

        if (options.MinPrice >= options.MaxPrice)
        {
            failures.Add("MinPrice must be less than MaxPrice.");
        }

        if (options.Items.Count == 0)
        {
            failures.Add("Items must contain at least one supplier.");
        }

        foreach (var item in options.Items)
        {
            failures.AddRange(ValidateItem(item));
        }

        failures.AddRange(options.Items
            .Where(item => !string.IsNullOrWhiteSpace(item.Id))
            .GroupBy(item => item.Id, StringComparer.OrdinalIgnoreCase)
            .Where(group => group.Count() > 1)
            .Select(group => $"Supplier id '{group.Key}' is used more than once."));

        return failures.Count == 0 ? ValidateOptionsResult.Success : ValidateOptionsResult.Fail(failures);
    }

    private static IEnumerable<string> ValidateItem(SupplierItemOptions item)
    {
        if (string.IsNullOrWhiteSpace(item.Id))
        {
            yield return "Every supplier must have an Id.";
        }

        if (string.IsNullOrWhiteSpace(item.Name))
        {
            yield return $"Supplier '{item.Id}' must have a Name.";
        }

        if (!Enum.IsDefined(item.Behavior))
        {
            yield return $"Supplier '{item.Id}' has an unknown Behavior.";
        }

        if (item.Behavior == SupplierBehavior.Flaky && item.FailureRate is null)
        {
            yield return $"Flaky supplier '{item.Id}' must have a FailureRate.";
        }

        if (item.FailureRate is < 0 or > 1)
        {
            yield return $"FailureRate of supplier '{item.Id}' must be between 0 and 1.";
        }
    }
}
