// Both public endpoints accept small, same-origin JSON events. Check the wire
// length before reading, including when the platform has already parsed JSON.
const limit = 16 * 1024;

export async function readJsonBody(request, response) {
  function reject(status, error) {
    response.statusCode = status;
    response.end(JSON.stringify({ error }));
    return null;
  }

  const headers = request.headers;
  if (headers['sec-fetch-site'] && headers['sec-fetch-site'] !== 'same-origin') {
    return reject(403, 'cross_origin');
  }
  if (headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return reject(415, 'expected_json');
  }
  if (Number(headers['content-length']) > limit) return reject(413, 'body_too_large');

  try {
    let raw = request.body;
    if (raw === undefined) {
      const chunks = [];
      let length = 0;
      for await (const chunk of request) {
        const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        length += bytes.length;
        if (length > limit) return reject(413, 'body_too_large');
        chunks.push(bytes);
      }
      raw = Buffer.concat(chunks);
    }
    const parsed = typeof raw !== 'string' && !Buffer.isBuffer(raw);
    if (Buffer.byteLength(parsed ? JSON.stringify(raw) : raw) > limit) {
      return reject(413, 'body_too_large');
    }
    const body = parsed ? raw : JSON.parse(raw.toString());
    if (body && typeof body === 'object' && !Array.isArray(body)) return body;
  } catch {
    // Do not log untrusted input or parser errors.
  }
  return reject(400, 'invalid_json');
}
