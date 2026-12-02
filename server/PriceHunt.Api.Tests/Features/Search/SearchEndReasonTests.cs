using Microsoft.Extensions.Time.Testing;
using PriceHunt.Api.Features.Search;

namespace PriceHunt.Api.Tests.Features.Search;

public sealed class SearchEndReasonTests
{
    private static readonly TimeSpan Timeout = TimeSpan.FromSeconds(6);

    private readonly FakeTimeProvider _time = new();

    [Fact]
    public void Deadline_first_gives_timed_out_and_a_later_abort_does_not_change_it()
    {
        using var requestAborted = new CancellationTokenSource();
        using var endReason = new SearchEndReason(Timeout, _time, requestAborted.Token);

        _time.Advance(Timeout);
        requestAborted.Cancel();

        Assert.Equal(SearchStatus.TimedOut, endReason.Status);
        Assert.True(endReason.Token.IsCancellationRequested);
    }

    [Fact]
    public void Abort_first_gives_cancelled_and_a_later_deadline_does_not_change_it()
    {
        using var requestAborted = new CancellationTokenSource();
        using var endReason = new SearchEndReason(Timeout, _time, requestAborted.Token);

        requestAborted.Cancel();
        _time.Advance(Timeout);

        Assert.Equal(SearchStatus.Cancelled, endReason.Status);
        Assert.True(endReason.Token.IsCancellationRequested);
    }

    [Fact]
    public void Completed_first_wins_and_does_not_cancel_the_session_token()
    {
        using var endReason = new SearchEndReason(Timeout, _time, CancellationToken.None);

        Assert.True(endReason.TryComplete());
        _time.Advance(Timeout);

        Assert.Equal(SearchStatus.Completed, endReason.Status);
        Assert.False(endReason.Token.IsCancellationRequested);
    }

    [Fact]
    public void Session_token_is_cancelled_only_after_the_reason_is_decided()
    {
        using var endReason = new SearchEndReason(Timeout, _time, CancellationToken.None);
        var statusSeenOnCancel = SearchStatus.Running;
        using var registration = endReason.Token.Register(() => statusSeenOnCancel = endReason.Status);

        _time.Advance(Timeout);

        Assert.Equal(SearchStatus.TimedOut, statusSeenOnCancel);
    }

    [Fact]
    public void Already_aborted_request_is_cancelled_immediately()
    {
        using var endReason = new SearchEndReason(Timeout, _time, new CancellationToken(canceled: true));

        Assert.Equal(SearchStatus.Cancelled, endReason.Status);
        Assert.True(endReason.Token.IsCancellationRequested);
    }

    [Fact]
    public void Stop_on_an_undecided_search_counts_as_cancelled()
    {
        using var endReason = new SearchEndReason(Timeout, _time, CancellationToken.None);

        endReason.Stop();

        Assert.Equal(SearchStatus.Cancelled, endReason.Status);
        Assert.True(endReason.Token.IsCancellationRequested);
    }
}
