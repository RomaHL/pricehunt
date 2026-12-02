import { TestBed } from '@angular/core/testing';
import { lastValueFrom, toArray } from 'rxjs';
import { ApiValidationError, HttpStatusError } from '../api/api-errors';
import { SseClient } from './sse-client';
import { SseMessage } from './sse-parser';

const encoder = new TextEncoder();

function eventStream(
  chunks: readonly string[],
  options: { keepOpen?: boolean; signal?: AbortSignal } = {},
) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)));
      if (!options.keepOpen) {
        controller.close();
      }
      options.signal?.addEventListener('abort', () =>
        controller.error(new DOMException('The operation was aborted.', 'AbortError')),
      );
    },
  });
}

function sseResponse(body: ReadableStream<Uint8Array>): Response {
  return new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
}

describe('SseClient', () => {
  let client: SseClient;
  let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;

  beforeEach(() => {
    fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
    client = TestBed.inject(SseClient);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('posts the body as JSON and asks for an event stream', async () => {
    fetchMock.mockResolvedValue(sseResponse(eventStream([])));

    await lastValueFrom(client.stream('/api/search', { fromLocation: 'NLRTM' }), {
      defaultValue: null,
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/search');
    expect(init?.method).toBe('POST');
    expect(init?.body).toBe('{"fromLocation":"NLRTM"}');
    expect(init?.headers).toEqual({
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    });
  });

  it('emits messages from a chunked body and completes at its end', async () => {
    fetchMock.mockResolvedValue(
      sseResponse(
        eventStream(['event: quote\nda', 'ta: 1\n\nevent: search-ended\ndata: 2\n', '\n']),
      ),
    );

    const messages = await lastValueFrom(client.stream('/api/search', {}).pipe(toArray()));

    expect(messages).toEqual([
      { event: 'quote', data: '1' },
      { event: 'search-ended', data: '2' },
    ]);
  });

  it('does not abort a request whose stream already ended', async () => {
    fetchMock.mockResolvedValue(sseResponse(eventStream(['data: x\n\n'])));

    await lastValueFrom(client.stream('/api/search', {}));

    expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(false);
  });

  it('aborts the request on unsubscribe and reports nothing afterwards', async () => {
    fetchMock.mockImplementation((_url, init) =>
      Promise.resolve(
        sseResponse(
          eventStream(['data: first\n\n'], { keepOpen: true, signal: init?.signal ?? undefined }),
        ),
      ),
    );
    const received: SseMessage[] = [];
    const errors: unknown[] = [];
    let completed = false;

    const subscription = client.stream('/api/search', {}).subscribe({
      next: (message) => received.push(message),
      error: (error: unknown) => errors.push(error),
      complete: () => (completed = true),
    });
    await vi.waitFor(() => expect(received).toHaveLength(1));
    subscription.unsubscribe();
    await new Promise((resolve) => setTimeout(resolve));

    const signal = fetchMock.mock.calls[0][1]?.signal;
    expect(signal?.aborted).toBe(true);
    expect(errors).toEqual([]);
    expect(completed).toBe(false);
  });

  it('maps HTTP 400 to a validation error with the problem details errors', async () => {
    const problem = {
      title: 'One or more validation errors occurred.',
      status: 400,
      errors: { toLocation: ['Destination must differ from origin.'] },
    };
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(problem), {
        status: 400,
        headers: { 'Content-Type': 'application/problem+json' },
      }),
    );

    const error = await lastValueFrom(client.stream('/api/search', {})).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiValidationError);
    expect((error as ApiValidationError).errors).toEqual(problem.errors);
  });

  it('maps any other failed status to an HTTP status error', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }));

    const error = await lastValueFrom(client.stream('/api/search', {})).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(HttpStatusError);
    expect((error as HttpStatusError).status).toBe(500);
  });

  it('reports a network failure as a stream error', async () => {
    const failure = new TypeError('Failed to fetch');
    fetchMock.mockRejectedValue(failure);

    await expect(lastValueFrom(client.stream('/api/search', {}))).rejects.toBe(failure);
  });
});
