import { readJsonBody } from '../server/jsonBody.js';
const allowedKinds = new Set([
  'boot_error',
  'runtime_error',
  'unhandled_rejection',
  'performance',
]);

export default async function handler(request, response) {
  response.setHeader('Content-Type', 'application/json');
  response.setHeader('Cache-Control', 'no-store');

  if (request.method !== 'POST') {
    response.statusCode = 405;
    response.end(JSON.stringify({ error: 'method_not_allowed' }));
    return;
  }

  const body = await readJsonBody(request, response);
  if (!body) return;
  if (!allowedKinds.has(body.kind) || typeof body.message !== 'string') {
    response.statusCode = 400;
    response.end(JSON.stringify({ error: 'invalid_report' }));
    return;
  }

  const log = body.kind === 'performance' ? console.info : console.error;
  log(JSON.stringify({
    level: body.kind === 'performance' ? 'info' : 'error',
    source: 'bloombound-client',
    kind: body.kind,
    message: body.message.slice(0, 500),
    stack: typeof body.stack === 'string' ? body.stack.slice(0, 2400) : undefined,
    path: typeof body.path === 'string' ? body.path.slice(0, 200) : undefined,
    world: typeof body.world === 'string' ? body.world.slice(0, 40) : undefined,
    release: typeof body.release === 'string' ? body.release.slice(0, 100) : undefined,
    metadata: sanitizeMetadata(body.metadata),
    occurredAt: typeof body.occurredAt === 'string' ? body.occurredAt.slice(0, 40) : undefined,
  }));

  response.end(JSON.stringify({ accepted: true }));
}

function sanitizeMetadata(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return undefined;
  }
  return Object.fromEntries(
    Object.entries(value)
      .slice(0, 20)
      .filter(([, item]) =>
        typeof item === 'string' ||
        typeof item === 'number' ||
        typeof item === 'boolean'
      )
      .map(([key, item]) => [key.slice(0, 80), typeof item === 'string' ? item.slice(0, 200) : item]),
  );
}
