using System.ComponentModel.DataAnnotations;

namespace PriceHunt.Api.Persistence;

internal sealed class PersistenceOptions
{
    public const string ConnectionStringName = "PriceHunt";

    [Required]
    public string ConnectionString { get; set; } = string.Empty;
}
