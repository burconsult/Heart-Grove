import { describe, expect, it, vi } from 'vitest';
import stats from '../../api/stats.js';
import telemetry from '../../api/telemetry.js';
import { normalizePlayerColor } from '../../src/core/ProfileStore';

function post(handler: typeof telemetry, body: unknown, headers = {}) {
  const request = {
    method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body,
    async *[Symbol.asyncIterator]() {
      yield Buffer.alloc(8192);
      yield Buffer.alloc(8193);
    },
  };
  const response = { statusCode: 200, setHeader: vi.fn(), end: vi.fn() };
  return handler(request, response).then(() => response.statusCode);
}

describe('public events', () => {
  for (const handler of [stats, telemetry]) {
    it('rejects oversized parsed, buffered, and streaming input before processing', async () => {
      const large = '🌷'.repeat(4097);
      for (const body of [{ message: large }, large, Buffer.from(large), undefined]) {
        expect(await post(handler, body)).toBe(413);
      }
      expect(await post(handler, {}, { 'content-length': '20000' })).toBe(413);
    });

    it('rejects cross-site, non-JSON, and malformed requests', async () => {
      expect(await post(handler, {}, { 'sec-fetch-site': 'cross-site' })).toBe(403);
      expect(await post(handler, {}, { 'content-type': 'text/plain' })).toBe(415);
      expect(await post(handler, '{')).toBe(400);
      expect(await post(handler, 'null')).toBe(400);
    });
  }

  it('accepts same-origin diagnostics and bounds metadata before logging', async () => {
    const log = vi.spyOn(console, 'info').mockImplementation(() => {});
    try {
      const report = { kind: 'performance', message: 'sample', metadata: { source: 'a'.repeat(350) } };
      expect(await post(telemetry, JSON.stringify(report), { 'sec-fetch-site': 'same-origin' })).toBe(200);
      const sample = JSON.parse(log.mock.calls[0][0]);
      expect(sample.source).toBe('bloombound-client');
      expect(sample.metadata.source).toHaveLength(200);
    } finally {
      log.mockRestore();
    }
  });
});

describe('local profile', () => {
  it('rejects inherited color names', () => {
    expect(normalizePlayerColor('constructor')).toBe(normalizePlayerColor(null));
  });
});
