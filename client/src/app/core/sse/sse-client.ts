import { Injectable } from '@angular/core';
import { Observable, Subscriber } from 'rxjs';
import { ApiValidationError, HttpStatusError, ValidationProblem } from '../api/api-errors';
import { SseMessage, SseParser } from './sse-parser';

const HTTP_BAD_REQUEST = 400;

@Injectable({ providedIn: 'root' })
export class SseClient {
  stream(url: string, body: unknown): Observable<SseMessage> {
    return new Observable<SseMessage>((subscriber) => {
      const controller = new AbortController();
      let finished = false;

      // finished is set before complete/error because both run the teardown synchronously, and
      // only an unfinished request may be aborted. After an abort the pending fetch or read
      // rejects; the subscriber is already gone, so that rejection is not a stream error.
      read(url, body, controller.signal, subscriber).then(
        () => {
          finished = true;
          subscriber.complete();
        },
        (error: unknown) => {
          finished = true;
          if (!controller.signal.aborted) {
            subscriber.error(error);
          }
        },
      );

      return () => {
        if (!finished) {
          controller.abort();
        }
      };
    });
  }
}

async function read(
  url: string,
  body: unknown,
  signal: AbortSignal,
  subscriber: Subscriber<SseMessage>,
): Promise<void> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify(body),
    signal,
  });

  if (response.status === HTTP_BAD_REQUEST) {
    const problem = (await response.json()) as ValidationProblem;
    throw new ApiValidationError(problem.errors);
  }

  if (!response.ok || !response.body) {
    throw new HttpStatusError(response.status);
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  const parser = new SseParser();

  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
    for (const message of parser.push(chunk.value)) {
      subscriber.next(message);
    }
  }
}
