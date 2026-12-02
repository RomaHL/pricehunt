using System.Text.Json.Serialization;

namespace PriceHunt.Api.Features.History;

[JsonConverter(typeof(JsonStringEnumConverter<SupplierResponseStatus>))]
internal enum SupplierResponseStatus
{
    Succeeded,
    Failed,
    NoResponse,
}
