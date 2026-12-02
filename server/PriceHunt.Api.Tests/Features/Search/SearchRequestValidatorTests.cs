using Microsoft.Extensions.Options;
using PriceHunt.Api.Features.Reference;
using PriceHunt.Api.Features.Search;
using PriceHunt.Api.Suppliers;
using PriceHunt.Api.Tests.Suppliers;

namespace PriceHunt.Api.Tests.Features.Search;

public sealed class SearchRequestValidatorTests
{
    private static readonly DateOnly FromDate = new(2026, 12, 10);
    private static readonly DateOnly ToDate = new(2026, 12, 20);

    private readonly SearchRequestValidator _validator = CreateValidator();

    [Fact]
    public void Valid_request_without_supplier_ids_selects_all_suppliers_and_normalizes_codes()
    {
        Assert.True(_validator.TryValidate(Request() with { FromLocation = "nlrtm" }, out var search, out _));
        Assert.Equal("NLRTM", search.Quote.FromLocation);
        Assert.Equal(["normal", "flaky", "silent"], search.Suppliers.Select(supplier => supplier.Id));
    }

    [Fact]
    public void Valid_request_keeps_selected_suppliers_in_request_order()
    {
        Assert.True(_validator.TryValidate(Request(["silent", "NORMAL"]), out var search, out _));
        Assert.Equal(["silent", "normal"], search.Suppliers.Select(supplier => supplier.Id));
    }

    [Fact]
    public void Missing_fields_are_reported()
    {
        AssertInvalid(new SearchRequest(null, " ", null, null, null), "fromLocation", "toLocation", "fromDate", "toDate");
    }

    [Fact]
    public void Unknown_location_is_rejected()
    {
        AssertInvalid(Request() with { ToLocation = "XXXXX" }, "toLocation");
    }

    [Fact]
    public void Same_locations_are_rejected()
    {
        AssertInvalid(Request() with { ToLocation = "nlrtm" }, "toLocation");
    }

    [Fact]
    public void From_date_after_to_date_is_rejected()
    {
        AssertInvalid(Request() with { FromDate = ToDate, ToDate = FromDate }, "toDate");
    }

    [Fact]
    public void Same_from_and_to_date_is_accepted()
    {
        Assert.True(_validator.TryValidate(Request() with { ToDate = FromDate }, out _, out _));
    }

    [Fact]
    public void Empty_supplier_list_is_rejected()
    {
        AssertInvalid(Request([]), "supplierIds");
    }

    [Fact]
    public void Unknown_supplier_is_rejected()
    {
        AssertInvalid(Request(["normal", "ghost"]), "supplierIds");
    }

    [Fact]
    public void Duplicate_supplier_is_rejected_case_insensitively()
    {
        AssertInvalid(Request(["normal", "Normal"]), "supplierIds");
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData(" ")]
    public void Missing_supplier_id_is_rejected(string? id)
    {
        AssertInvalid(Request(["normal", id!]), "supplierIds");
    }

    private void AssertInvalid(SearchRequest request, params string[] fields)
    {
        var valid = _validator.TryValidate(request, out var search, out var errors);

        Assert.False(valid);
        Assert.Null(search);
        Assert.Equal(fields.Order(), errors.Keys.Order());
    }

    private static SearchRequest Request(IReadOnlyList<string>? supplierIds = null) =>
        new("NLRTM", "CNSHA", FromDate, ToDate, supplierIds);

    private static SearchRequestValidator CreateValidator()
    {
        var options = SupplierTestOptions.Create();
        var factory = new SimulatedSupplierFactory(
            Options.Create(options),
            new SystemRandomSource(Options.Create(options)),
            TimeProvider.System);
        return new SearchRequestValidator(new PortCatalog(), new SupplierRegistry(factory, []));
    }
}
