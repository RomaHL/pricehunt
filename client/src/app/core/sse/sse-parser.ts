export interface SseMessage {
  readonly event: string;
  readonly data: string;
}

const DEFAULT_EVENT = 'message';
const LINE_BREAK = /\r\n|\r|\n/;

export class SseParser {
  private buffer = '';
  private eventName = '';
  private dataLines: string[] = [];

  push(chunk: string): SseMessage[] {
    this.buffer += chunk;
    const messages: SseMessage[] = [];

    for (let line = this.takeLine(); line !== null; line = this.takeLine()) {
      const message = this.processLine(line);
      if (message) {
        messages.push(message);
      }
    }

    return messages;
  }

  private takeLine(): string | null {
    const match = LINE_BREAK.exec(this.buffer);
    if (!match) {
      return null;
    }

    // A trailing CR may be the first half of a CRLF whose LF arrives in the next chunk.
    if (match[0] === '\r' && match.index === this.buffer.length - 1) {
      return null;
    }

    const line = this.buffer.slice(0, match.index);
    this.buffer = this.buffer.slice(match.index + match[0].length);
    return line;
  }

  private processLine(line: string): SseMessage | null {
    if (line === '') {
      return this.dispatch();
    }

    if (line.startsWith(':')) {
      return null;
    }

    const colon = line.indexOf(':');
    const field = colon === -1 ? line : line.slice(0, colon);
    const rawValue = colon === -1 ? '' : line.slice(colon + 1);
    const value = rawValue.startsWith(' ') ? rawValue.slice(1) : rawValue;

    if (field === 'event') {
      this.eventName = value;
    } else if (field === 'data') {
      this.dataLines.push(value);
    }

    return null;
  }

  private dispatch(): SseMessage | null {
    const message =
      this.dataLines.length === 0
        ? null
        : { event: this.eventName || DEFAULT_EVENT, data: this.dataLines.join('\n') };

    this.eventName = '';
    this.dataLines = [];
    return message;
  }
}
