using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;

namespace PriceHunt.Api.Tests.Common;

public sealed class PriceHuntApiFactory : WebApplicationFactory<Program>
{
    private readonly string _connectionString =
        $"Data Source=pricehunt-{Guid.NewGuid():N};Mode=Memory;Cache=Shared";

    private readonly SqliteConnection _keepAlive;

    public PriceHuntApiFactory()
    {
        // A shared in-memory database lives only while at least one connection to it is open.
        _keepAlive = new SqliteConnection(_connectionString);
        _keepAlive.Open();
    }

    public override async ValueTask DisposeAsync()
    {
        await base.DisposeAsync();
        await _keepAlive.DisposeAsync();
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder) =>
        builder.UseSetting("ConnectionStrings:PriceHunt", _connectionString);
}
