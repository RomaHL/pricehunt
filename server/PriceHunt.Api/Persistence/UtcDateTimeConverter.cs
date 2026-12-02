using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace PriceHunt.Api.Persistence;

internal sealed class UtcDateTimeConverter() : ValueConverter<DateTime, DateTime>(
    value => value,
    value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
