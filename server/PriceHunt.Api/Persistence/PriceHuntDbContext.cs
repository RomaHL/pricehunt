using Microsoft.EntityFrameworkCore;
using PriceHunt.Api.Features.History;
using PriceHunt.Api.Features.Search;
using PriceHunt.Api.Persistence.Entities;

namespace PriceHunt.Api.Persistence;

internal sealed class PriceHuntDbContext(DbContextOptions<PriceHuntDbContext> options) : DbContext(options)
{
    public DbSet<SearchEntity> Searches => Set<SearchEntity>();

    public DbSet<SearchSupplierEntity> SearchSuppliers => Set<SearchSupplierEntity>();

    public DbSet<SupplierResponseEntity> SupplierResponses => Set<SupplierResponseEntity>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        configurationBuilder.Properties<DateTime>().HaveConversion<UtcDateTimeConverter>();
        configurationBuilder.Properties<SearchStatus>().HaveConversion<string>().HaveMaxLength(ColumnLengths.Status);
        configurationBuilder.Properties<SupplierResponseStatus>().HaveConversion<string>().HaveMaxLength(ColumnLengths.Status);
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder) =>
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(PriceHuntDbContext).Assembly);
}
