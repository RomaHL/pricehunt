using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PriceHunt.Api.Persistence.Entities;

namespace PriceHunt.Api.Persistence.Configurations;

internal sealed class SupplierResponseConfiguration : IEntityTypeConfiguration<SupplierResponseEntity>
{
    public void Configure(EntityTypeBuilder<SupplierResponseEntity> builder)
    {
        builder.ToTable("SupplierResponses");
        builder.HasKey(response => response.Id);
        builder.Property(response => response.SupplierId).HasMaxLength(ColumnLengths.SupplierId);
        builder.Property(response => response.SupplierName).HasMaxLength(ColumnLengths.SupplierName);
        builder.Property(response => response.Currency).HasMaxLength(ColumnLengths.Currency);
        builder.Property(response => response.ErrorMessage).HasMaxLength(ColumnLengths.ErrorMessage);

        builder.HasIndex(response => response.ReceivedAtUtc);
        builder.HasIndex(response => new { response.SupplierId, response.ReceivedAtUtc });
        builder.HasIndex(response => response.SearchId);
    }
}
