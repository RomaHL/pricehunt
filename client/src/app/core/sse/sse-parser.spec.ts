import { SseParser } from './sse-parser';

describe('SseParser', () => {
  let parser: SseParser;

  beforeEach(() => {
    parser = new SseParser();
  });

  it('emits a frame only once its terminating blank line arrives', () => {
    expect(parser.push('event: quote\nda')).toEqual([]);
    expect(parser.push('ta: {"price":1}\n')).toEqual([]);
    expect(parser.push('\n')).toEqual([{ event: 'quote', data: '{"price":1}' }]);
  });

  it('joins a CRLF line break split between two chunks', () => {
    expect(parser.push('event: quote\r\ndata: 1\r\n\r')).toEqual([]);
    expect(parser.push('\nevent: quote\r\ndata: 2\r\n\r\n')).toEqual([
      { event: 'quote', data: '1' },
      { event: 'quote', data: '2' },
    ]);
  });

  it('emits several frames from one chunk in order', () => {
    const chunk =
      'event: search-started\ndata: a\n\n' +
      'event: quote\ndata: b\n\n' +
      'event: search-ended\ndata: c\n\n';

    expect(parser.push(chunk)).toEqual([
      { event: 'search-started', data: 'a' },
      { event: 'quote', data: 'b' },
      { event: 'search-ended', data: 'c' },
    ]);
  });

  it('ignores comment lines', () => {
    expect(parser.push(': keep-alive\n\n:another\nevent: quote\n: inside\ndata: x\n\n')).toEqual([
      { event: 'quote', data: 'x' },
    ]);
  });

  it('joins multi-line data with line feeds', () => {
    expect(parser.push('data: first\ndata: second\n\n')).toEqual([
      { event: 'message', data: 'first\nsecond' },
    ]);
  });

  it('uses the default event name when none is given', () => {
    expect(parser.push('data: x\n\n')).toEqual([{ event: 'message', data: 'x' }]);
  });

  it('accepts CR-only line endings', () => {
    expect(parser.push('event: quote\rdata: x\r\r\n')).toEqual([{ event: 'quote', data: 'x' }]);
  });

  it('strips only one leading space from a value', () => {
    expect(parser.push('data:  padded\ndata:tight\n\n')).toEqual([
      { event: 'message', data: ' padded\ntight' },
    ]);
  });

  it('does not emit a frame without data and does not leak its event name', () => {
    expect(parser.push('event: quote\n\ndata: x\n\n')).toEqual([{ event: 'message', data: 'x' }]);
  });

  it('ignores unknown fields', () => {
    expect(parser.push('retry: 1000\nid: 7\nevent: quote\ndata: x\n\n')).toEqual([
      { event: 'quote', data: 'x' },
    ]);
  });

  it('does not emit an unterminated frame', () => {
    expect(parser.push('event: quote\ndata: x\n')).toEqual([]);
  });
});
