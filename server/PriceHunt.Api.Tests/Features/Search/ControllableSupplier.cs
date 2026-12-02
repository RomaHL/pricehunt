using PriceHunt.Api.Suppliers;

namespace PriceHunt.Api.Tests.Features.Search;

internal sealed class ControllableSupplier(string id) : ISupplier
{
    private readonly TaskCompletionSource<SupplierQuote> _result = new();

    public string Id => id;

    public string Name => $"{id} name";

    public CancellationToken ReceivedToken { get; private set; }

    public async Task<SupplierQuote> GetQuoteAsync(SupplierQuoteRequest request, CancellationToken cancellationToken)
    {
        ReceivedToken = cancellationToken;
        return await _result.Task.WaitAsync(cancellationToken);
    }

    public void Respond(decimal price) => _result.SetResult(new SupplierQuote(price, "USD"));

    public void Fail(Exception exception) => _result.SetException(exception);
}
