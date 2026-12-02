namespace PriceHunt.Api.Features.Search;

internal sealed class SearchEndReason : IDisposable
{
    private readonly CancellationTokenSource _session = new();
    private readonly CancellationTokenSource _deadline;
    private readonly CancellationTokenRegistration _abortRegistration;
    private readonly CancellationTokenRegistration _deadlineRegistration;
    private int _status = (int)SearchStatus.Running;

    // The session token is cancelled only after the winning reason is stored, so code woken by
    // the cancellation always observes a decided Status.
    public SearchEndReason(TimeSpan timeout, TimeProvider timeProvider, CancellationToken requestAborted)
    {
        _deadline = new CancellationTokenSource(timeout, timeProvider);
        _abortRegistration = requestAborted.Register(
            static state => ((SearchEndReason)state!).End(SearchStatus.Cancelled), this);
        _deadlineRegistration = _deadline.Token.Register(
            static state => ((SearchEndReason)state!).End(SearchStatus.TimedOut), this);
    }

    public CancellationToken Token => _session.Token;

    public SearchStatus Status => (SearchStatus)Volatile.Read(ref _status);

    public bool IsDecided => Status != SearchStatus.Running;

    public bool TryComplete() => TryDecide(SearchStatus.Completed);

    public void Stop()
    {
        TryDecide(SearchStatus.Cancelled);
        _session.Cancel();
    }

    public void Dispose()
    {
        _abortRegistration.Dispose();
        _deadlineRegistration.Dispose();
        _deadline.Dispose();
        _session.Dispose();
    }

    private void End(SearchStatus status)
    {
        if (TryDecide(status))
        {
            _session.Cancel();
        }
    }

    private bool TryDecide(SearchStatus status) =>
        Interlocked.CompareExchange(ref _status, (int)status, (int)SearchStatus.Running) == (int)SearchStatus.Running;
}
