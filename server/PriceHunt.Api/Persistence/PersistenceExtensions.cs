using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using PriceHunt.Api.Features.History;
using PriceHunt.Api.Features.Search;
using PriceHunt.Api.Persistence.Seeding;

namespace PriceHunt.Api.Persistence;

internal static class PersistenceExtensions
{
    public static IServiceCollection AddPersistence(this IServiceCollection services)
    {
        services.AddOptions<PersistenceOptions>()
            .Configure<IConfiguration>((options, configuration) =>
                options.ConnectionString = configuration.GetConnectionString(PersistenceOptions.ConnectionStringName) ?? string.Empty)
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddDbContextFactory<PriceHuntDbContext>((provider, builder) =>
        {
            var options = provider.GetRequiredService<IOptions<PersistenceOptions>>().Value;
            var environment = provider.GetRequiredService<IHostEnvironment>();
            builder.UseSqlite(ResolveConnectionString(options.ConnectionString, environment.ContentRootPath));
        });

        services.AddOptions<SeedOptions>()
            .BindConfiguration(SeedOptions.SectionName)
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddSingleton<ISearchRecorder, EfSearchRecorder>();
        services.AddSingleton<IHistoryReader, EfHistoryReader>();
        services.AddSingleton<DemoHistorySeeder>();
        return services;
    }

    public static async Task MigrateDatabaseAsync(this WebApplication app)
    {
        var cancellationToken = app.Lifetime.ApplicationStopping;
        var contextFactory = app.Services.GetRequiredService<IDbContextFactory<PriceHuntDbContext>>();
        await using var context = await contextFactory.CreateDbContextAsync(cancellationToken);
        await context.Database.MigrateAsync(cancellationToken);
    }

    public static Task SeedDemoHistoryAsync(this WebApplication app) =>
        app.Services.GetRequiredService<DemoHistorySeeder>().SeedAsync(app.Lifetime.ApplicationStopping);

    private static string ResolveConnectionString(string connectionString, string contentRootPath)
    {
        var builder = new SqliteConnectionStringBuilder(connectionString);
        var isInMemory = builder.Mode == SqliteOpenMode.Memory
            || string.Equals(builder.DataSource, ":memory:", StringComparison.Ordinal);
        if (isInMemory || Path.IsPathRooted(builder.DataSource))
        {
            return connectionString;
        }

        builder.DataSource = Path.Combine(contentRootPath, builder.DataSource);
        return builder.ToString();
    }
}
