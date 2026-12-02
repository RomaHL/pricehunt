using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PriceHunt.Api.Persistence.Migrations;

/// <inheritdoc />
public partial class _20261202110642_InitialCreate : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "Searches",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "TEXT", nullable: false),
                FromLocation = table.Column<string>(type: "TEXT", maxLength: 5, nullable: false),
                ToLocation = table.Column<string>(type: "TEXT", maxLength: 5, nullable: false),
                FromDate = table.Column<DateOnly>(type: "TEXT", nullable: false),
                ToDate = table.Column<DateOnly>(type: "TEXT", nullable: false),
                CreatedAtUtc = table.Column<DateTime>(type: "TEXT", nullable: false),
                CompletedAtUtc = table.Column<DateTime>(type: "TEXT", nullable: true),
                Status = table.Column<string>(type: "TEXT", maxLength: 16, nullable: false),
                SupplierCount = table.Column<int>(type: "INTEGER", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Searches", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "SearchSuppliers",
            columns: table => new
            {
                SearchId = table.Column<Guid>(type: "TEXT", nullable: false),
                SupplierId = table.Column<string>(type: "TEXT", maxLength: 64, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_SearchSuppliers", x => new { x.SearchId, x.SupplierId });
                table.ForeignKey(
                    name: "FK_SearchSuppliers_Searches_SearchId",
                    column: x => x.SearchId,
                    principalTable: "Searches",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "SupplierResponses",
            columns: table => new
            {
                Id = table.Column<long>(type: "INTEGER", nullable: false)
                    .Annotation("Sqlite:Autoincrement", true),
                SearchId = table.Column<Guid>(type: "TEXT", nullable: false),
                SupplierId = table.Column<string>(type: "TEXT", maxLength: 64, nullable: false),
                SupplierName = table.Column<string>(type: "TEXT", maxLength: 128, nullable: false),
                Status = table.Column<string>(type: "TEXT", maxLength: 16, nullable: false),
                PriceCents = table.Column<long>(type: "INTEGER", nullable: true),
                Currency = table.Column<string>(type: "TEXT", maxLength: 3, nullable: true),
                ResponseTimeMs = table.Column<int>(type: "INTEGER", nullable: true),
                ErrorMessage = table.Column<string>(type: "TEXT", maxLength: 256, nullable: true),
                ReceivedAtUtc = table.Column<DateTime>(type: "TEXT", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_SupplierResponses", x => x.Id);
                table.ForeignKey(
                    name: "FK_SupplierResponses_Searches_SearchId",
                    column: x => x.SearchId,
                    principalTable: "Searches",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "IX_Searches_FromLocation_ToLocation",
            table: "Searches",
            columns: new[] { "FromLocation", "ToLocation" });

        migrationBuilder.CreateIndex(
            name: "IX_SupplierResponses_ReceivedAtUtc",
            table: "SupplierResponses",
            column: "ReceivedAtUtc");

        migrationBuilder.CreateIndex(
            name: "IX_SupplierResponses_SearchId",
            table: "SupplierResponses",
            column: "SearchId");

        migrationBuilder.CreateIndex(
            name: "IX_SupplierResponses_SupplierId_ReceivedAtUtc",
            table: "SupplierResponses",
            columns: new[] { "SupplierId", "ReceivedAtUtc" });
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "SearchSuppliers");

        migrationBuilder.DropTable(
            name: "SupplierResponses");

        migrationBuilder.DropTable(
            name: "Searches");
    }
}
