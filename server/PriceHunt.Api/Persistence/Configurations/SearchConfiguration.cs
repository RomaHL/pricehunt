using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PriceHunt.Api.Persistence.Entities;

namespace PriceHunt.Api.Persistence.Configurations;

internal sealed class SearchConfiguration : IEntityTypeConfiguration<SearchEntity>
{
    public void Configure(EntityTypeBuilder<SearchEntity> builder)
    {
        builder.ToTable("Searches");
        builder.HasKey(search => search.Id);
        builder.Property(search => search.Id).ValueGeneratedNever();
        builder.Property(search => search.FromLocation).HasMaxLength(ColumnLengths.PortCode);
        builder.Property(search => search.ToLocation).HasMaxLength(ColumnLengths.PortCode);

        builder.HasMany(search => search.Suppliers)
            .WithOne()
            .HasForeignKey(supplier => supplier.SearchId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasMany(search => search.Responses)
            .WithOne()
            .HasForeignKey(response => response.SearchId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(search => new { search.FromLocation, search.ToLocation });
    }
}
