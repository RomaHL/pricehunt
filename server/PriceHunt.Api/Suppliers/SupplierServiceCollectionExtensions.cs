using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;

namespace PriceHunt.Api.Suppliers;

internal static class SupplierServiceCollectionExtensions
{
    public static IServiceCollection AddSuppliers(this IServiceCollection services)
    {
        services.AddOptions<SuppliersOptions>()
            .BindConfiguration(SuppliersOptions.SectionName)
            .ValidateDataAnnotations()
            .ValidateOnStart();
        services.TryAddEnumerable(ServiceDescriptor.Singleton<IValidateOptions<SuppliersOptions>, SuppliersOptionsValidator>());

        services.AddSingleton<IRandomSource, SystemRandomSource>();
        services.AddSingleton<SimulatedSupplierFactory>();
        services.AddSingleton<ISupplierRegistry, SupplierRegistry>();
        return services;
    }

    public static IServiceCollection AddSupplier<TSupplier>(this IServiceCollection services)
        where TSupplier : class, ISupplier
    {
        services.TryAddEnumerable(ServiceDescriptor.Singleton<ISupplier, TSupplier>());
        return services;
    }
}
