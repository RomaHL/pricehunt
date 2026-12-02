using Microsoft.AspNetCore.Http.HttpResults;
using PriceHunt.Api.Features.Reference;

namespace PriceHunt.Api.Features.History;

internal static class HistoryFeature
{
    public static IServiceCollection AddHistoryFeature(this IServiceCollection services) => services;

    public static IEndpointRouteBuilder MapHistoryEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var group = endpoints.MapGroup("/api").WithTags("History");

        group.MapGet("/history", GetHistory).WithName(nameof(GetHistory));

        return endpoints;
    }

    private static async Task<Results<Ok<HistoryPage>, ValidationProblem>> GetHistory(
        [AsParameters] HistoryRequest request,
        IHistoryReader reader,
        IPortCatalog ports,
        CancellationToken cancellationToken)
    {
        if (!HistoryRequestValidator.TryValidate(request, out var query, out var errors))
        {
            return TypedResults.ValidationProblem(errors);
        }

        var result = await reader.GetPageAsync(query, cancellationToken);
        var items = result.Records.Select(record => ToItem(record, ports)).ToList();
        return TypedResults.Ok(new HistoryPage(items, query.Page, query.PageSize, result.TotalCount));
    }

    private static HistoryItem ToItem(HistoryRecord record, IPortCatalog ports) => new(
        record.Id,
        record.SearchId,
        record.ReceivedAt,
        ToRouteEnd(record.FromLocation, ports),
        ToRouteEnd(record.ToLocation, ports),
        record.SupplierId,
        record.SupplierName,
        record.Status,
        record.Price,
        record.Currency,
        record.ResponseTimeMs);

    private static RouteEnd ToRouteEnd(string code, IPortCatalog ports) =>
        new(code, ports.TryGet(code, out var port) ? port.Name : code);
}
