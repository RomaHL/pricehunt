using System.Text.Json.Serialization;

namespace PriceHunt.Api.Features.Search;

[JsonConverter(typeof(JsonStringEnumConverter<SearchStatus>))]
internal enum SearchStatus
{
    Running,
    Completed,
    TimedOut,
    Cancelled,
}
