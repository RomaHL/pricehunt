using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using PriceHunt.Api.Persistence.Entities;

namespace PriceHunt.Api.Persistence.Configurations;

internal sealed class SearchSupplierConfiguration : IEntityTypeConfiguration<SearchSupplierEntity>
{
    public void Configure(EntityTypeBuilder<SearchSupplierEntity> builder)
    {
        builder.ToTable("SearchSuppliers");
        builder.HasKey(supplier => new { supplier.SearchId, supplier.SupplierId });
        builder.Property(supplier => supplier.SupplierId).HasMaxLength(ColumnLengths.SupplierId);
    }
}
