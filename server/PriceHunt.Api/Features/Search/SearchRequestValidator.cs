using System.Diagnostics.CodeAnalysis;
using PriceHunt.Api.Features.Reference;
using PriceHunt.Api.Suppliers;

namespace PriceHunt.Api.Features.Search;

internal sealed class SearchRequestValidator(IPortCatalog ports, ISupplierRegistry suppliers)
{
    public bool TryValidate(
        SearchRequest request,
        [NotNullWhen(true)] out ValidatedSearch? search,
        out Dictionary<string, string[]> errors)
    {
        ArgumentNullException.ThrowIfNull(request);

        errors = [];
        ValidateLocation(request.FromLocation, "fromLocation", errors);
        ValidateLocation(request.ToLocation, "toLocation", errors);
        ValidateDifferentLocations(request, errors);
        ValidateDates(request, errors);
        var selected = ResolveSuppliers(request.SupplierIds, errors);

        if (errors.Count > 0)
        {
            search = null;
            return false;
        }

        search = new ValidatedSearch(
            new SupplierQuoteRequest(
                request.FromLocation!.ToUpperInvariant(),
                request.ToLocation!.ToUpperInvariant(),
                request.FromDate!.Value,
                request.ToDate!.Value),
            selected);
        return true;
    }

    private void ValidateLocation(string? code, string field, Dictionary<string, string[]> errors)
    {
        if (string.IsNullOrWhiteSpace(code))
        {
            errors[field] = ["Location is required."];
        }
        else if (!ports.Contains(code))
        {
            errors[field] = [$"Unknown location '{code}'."];
        }
    }

    private static void ValidateDifferentLocations(SearchRequest request, Dictionary<string, string[]> errors)
    {
        if (!errors.ContainsKey("fromLocation")
            && !errors.ContainsKey("toLocation")
            && string.Equals(request.FromLocation, request.ToLocation, StringComparison.OrdinalIgnoreCase))
        {
            errors["toLocation"] = ["Destination must differ from origin."];
        }
    }

    private static void ValidateDates(SearchRequest request, Dictionary<string, string[]> errors)
    {
        if (request.FromDate is null)
        {
            errors["fromDate"] = ["Date is required."];
        }

        if (request.ToDate is null)
        {
            errors["toDate"] = ["Date is required."];
        }

        if (request.FromDate > request.ToDate)
        {
            errors["toDate"] = ["End date must not be before start date."];
        }
    }

    private List<ISupplier> ResolveSuppliers(IReadOnlyList<string>? ids, Dictionary<string, string[]> errors)
    {
        if (ids is null)
        {
            return [.. suppliers.All];
        }

        if (ids.Count == 0)
        {
            errors["supplierIds"] = ["Select at least one supplier."];
            return [];
        }

        var messages = new List<string>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var selected = new List<ISupplier>();

        foreach (var id in ids)
        {
            if (string.IsNullOrWhiteSpace(id))
            {
                messages.Add("Supplier id must not be empty.");
            }
            else if (!seen.Add(id))
            {
                messages.Add($"Supplier '{id}' is selected more than once.");
            }
            else if (suppliers.TryGet(id, out var supplier))
            {
                selected.Add(supplier);
            }
            else
            {
                messages.Add($"Unknown supplier '{id}'.");
            }
        }

        if (messages.Count > 0)
        {
            errors["supplierIds"] = [.. messages];
        }

        return selected;
    }
}
