using PriceHunt.Api.Common.Errors;
using PriceHunt.Api.Common.Health;
using PriceHunt.Api.Common.OpenApi;
using PriceHunt.Api.Common.Time;
using PriceHunt.Api.Features.History;
using PriceHunt.Api.Features.Reference;
using PriceHunt.Api.Features.Search;
using PriceHunt.Api.Persistence;
using PriceHunt.Api.Suppliers;

var builder = WebApplication.CreateBuilder(args);

builder.Services
    .AddErrorHandling()
    .AddTimeProvider()
    .AddHealth()
    .AddApiDocumentation()
    .AddSuppliers()
    .AddPersistence()
    .AddReferenceFeature()
    .AddSearchFeature()
    .AddHistoryFeature();

var app = builder.Build();

await app.MigrateDatabaseAsync();
await app.SeedDemoHistoryAsync();

app.UseErrorHandling();

app.MapHealth();
app.MapApiDocumentation();
app.MapReferenceEndpoints();
app.MapSearchEndpoints();
app.MapHistoryEndpoints();

await app.RunAsync();
