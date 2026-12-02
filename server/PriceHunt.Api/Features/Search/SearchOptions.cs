using System.ComponentModel.DataAnnotations;

namespace PriceHunt.Api.Features.Search;

internal sealed class SearchOptions
{
    public const string SectionName = "Search";

    [Range(typeof(TimeSpan), "00:00:00.001", "00:01:00", ParseLimitsInInvariantCulture = true)]
    public TimeSpan Timeout { get; init; } = TimeSpan.FromSeconds(6);

    [Range(typeof(TimeSpan), "00:00:00.001", "00:01:00", ParseLimitsInInvariantCulture = true)]
    public TimeSpan PersistenceTimeout { get; init; } = TimeSpan.FromSeconds(5);

    [Range(typeof(TimeSpan), "00:00:00.001", "00:01:00", ParseLimitsInInvariantCulture = true)]
    public TimeSpan CancellationGracePeriod { get; init; } = TimeSpan.FromSeconds(1);
}
