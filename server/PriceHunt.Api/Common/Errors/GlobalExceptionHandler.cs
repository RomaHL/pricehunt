using Microsoft.AspNetCore.Diagnostics;

namespace PriceHunt.Api.Common.Errors;

internal sealed partial class GlobalExceptionHandler(
    IProblemDetailsService problemDetailsService,
    ILogger<GlobalExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        var (status, title) = Describe(exception, httpContext.Request.Path);
        httpContext.Response.StatusCode = status;

        return await problemDetailsService.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = httpContext,
            Exception = exception,
            ProblemDetails =
            {
                Status = status,
                Title = title,
            },
        });
    }

    private (int Status, string Title) Describe(Exception exception, string path)
    {
        if (exception is BadHttpRequestException badRequest)
        {
            LogBadRequest(logger, badRequest, path);
            return (badRequest.StatusCode, "The request is invalid.");
        }

        LogUnhandledException(logger, exception, path);
        return (StatusCodes.Status500InternalServerError, "An unexpected error occurred.");
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "Unhandled exception for {Path}")]
    private static partial void LogUnhandledException(ILogger logger, Exception exception, string path);

    [LoggerMessage(Level = LogLevel.Information, Message = "Bad request for {Path}")]
    private static partial void LogBadRequest(ILogger logger, Exception exception, string path);
}
