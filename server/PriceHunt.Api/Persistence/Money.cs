namespace PriceHunt.Api.Persistence;

internal static class Money
{
    private const decimal CentsPerUnit = 100m;

    public static long ToCents(decimal amount) =>
        decimal.ToInt64(decimal.Round(amount * CentsPerUnit, MidpointRounding.AwayFromZero));

    public static decimal FromCents(long cents) => cents / CentsPerUnit;
}
