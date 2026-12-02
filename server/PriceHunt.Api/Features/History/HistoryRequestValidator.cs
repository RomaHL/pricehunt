using System.Diagnostics.CodeAnalysis;
using System.Globalization;

namespace PriceHunt.Api.Features.History;

internal static class HistoryRequestValidator
{
    private static readonly Dictionary<string, HistorySortColumn> SortColumns =
        new(StringComparer.OrdinalIgnoreCase)
        {
            ["date"] = HistorySortColumn.Date,
            ["route"] = HistorySortColumn.Route,
            ["supplier"] = HistorySortColumn.Supplier,
            ["price"] = HistorySortColumn.Price,
            ["responseTime"] = HistorySortColumn.ResponseTime,
        };

    private static readonly Dictionary<string, SortDirection> SortDirections =
        new(StringComparer.OrdinalIgnoreCase)
        {
            ["asc"] = SortDirection.Ascending,
            ["desc"] = SortDirection.Descending,
        };

    private static readonly Dictionary<string, SupplierResponseStatus> StatusNames =
        Enum.GetValues<SupplierResponseStatus>().ToDictionary(
            status => status.ToString(),
            StringComparer.OrdinalIgnoreCase);

    public static bool TryValidate(
        HistoryRequest request,
        [NotNullWhen(true)] out HistoryQuery? query,
        out Dictionary<string, string[]> errors)
    {
        ArgumentNullException.ThrowIfNull(request);

        errors = [];
        var startUtc = ParseInstant(request.StartDate, "startDate", errors);
        var endUtc = ParseInstant(request.EndDate, "endDate", errors);
        if (startUtc >= endUtc)
        {
            errors["endDate"] = ["End date must be after start date."];
        }

        var statuses = ParseStatuses(request.Statuses, errors);
        var sortBy = ParseOption(request.SortBy, SortColumns, HistorySortColumn.Date, "sortBy", errors);
        var sortDirection = ParseOption(request.SortDirection, SortDirections, SortDirection.Descending, "sortDirection", errors);
        var page = request.Page ?? HistoryPaging.FirstPage;
        if (page < HistoryPaging.FirstPage)
        {
            errors["page"] = [$"Page must be at least {HistoryPaging.FirstPage}."];
        }

        var pageSize = request.PageSize ?? HistoryPaging.DefaultPageSize;
        if (pageSize is < 1 or > HistoryPaging.MaxPageSize)
        {
            errors["pageSize"] = [$"Page size must be between 1 and {HistoryPaging.MaxPageSize}."];
        }

        if (errors.Count > 0)
        {
            query = null;
            return false;
        }

        query = new HistoryQuery(
            startUtc,
            endUtc,
            NonBlank(request.SupplierIds).Distinct(StringComparer.OrdinalIgnoreCase).ToList(),
            NormalizeLocation(request.FromLocation),
            NormalizeLocation(request.ToLocation),
            statuses,
            sortBy,
            sortDirection,
            page,
            pageSize);
        return true;
    }

    private static DateTime? ParseInstant(string? value, string field, Dictionary<string, string[]> errors)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return null;
        }

        // DateTimeOffset parsing alone would silently assume the server's time zone for a value without an offset.
        var hasOffset = DateTime.TryParse(value, CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out var parsed)
            && parsed.Kind != DateTimeKind.Unspecified;
        if (hasOffset && DateTimeOffset.TryParse(value, CultureInfo.InvariantCulture, DateTimeStyles.None, out var instant))
        {
            return instant.UtcDateTime;
        }

        errors[field] = ["Use an ISO 8601 date-time with an offset, for example 2026-12-01T00:00:00+02:00."];
        return null;
    }

    private static List<SupplierResponseStatus> ParseStatuses(string[]? values, Dictionary<string, string[]> errors)
    {
        var statuses = new List<SupplierResponseStatus>();
        var unknown = new List<string>();
        foreach (var value in NonBlank(values))
        {
            if (StatusNames.TryGetValue(value, out var status))
            {
                statuses.Add(status);
            }
            else
            {
                unknown.Add($"Unknown status '{value}'.");
            }
        }

        if (unknown.Count > 0)
        {
            errors["statuses"] = [.. unknown];
        }

        return [.. statuses.Distinct()];
    }

    private static T ParseOption<T>(
        string? value,
        Dictionary<string, T> options,
        T defaultValue,
        string field,
        Dictionary<string, string[]> errors)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return defaultValue;
        }

        if (options.TryGetValue(value, out var option))
        {
            return option;
        }

        errors[field] = [$"Unknown value '{value}'. Allowed: {string.Join(", ", options.Keys)}."];
        return defaultValue;
    }

    private static IEnumerable<string> NonBlank(string[]? values) =>
        (values ?? []).Where(value => !string.IsNullOrWhiteSpace(value)).Select(value => value.Trim());

    private static string? NormalizeLocation(string? code) =>
        string.IsNullOrWhiteSpace(code) ? null : code.Trim().ToUpperInvariant();
}
