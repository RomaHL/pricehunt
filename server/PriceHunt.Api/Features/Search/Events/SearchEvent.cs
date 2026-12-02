using System.Text.Json.Serialization;

namespace PriceHunt.Api.Features.Search.Events;

[JsonDerivedType(typeof(SearchStartedEvent))]
[JsonDerivedType(typeof(QuoteEvent))]
[JsonDerivedType(typeof(SupplierFailedEvent))]
[JsonDerivedType(typeof(SearchEndedEvent))]
internal abstract record SearchEvent(
    [property: JsonPropertyOrder(-1)] Guid SearchId,
    [property: JsonIgnore] string EventName);
