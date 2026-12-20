import { readJsonBody } from '../server/jsonBody.js';
import { createHash } from 'node:crypto';
import { Redis } from '@upstash/redis';

const keys = {
  visitors: 'bloombound:stats:visitors',
  visits: 'bloombound:stats:visits',
  completions: 'bloombound:stats:completions',
};

const allowedEvents = new Set([
  'visit',
  'game_complete',
]);

let redis = null;

export default async function handler(request, response) {
  const start = Date.now();
  response.setHeader('Content-Type', 'application/json');

  if (request.method !== 'GET' && request.method !== 'POST') {
    response.statusCode = 405;
    response.end(JSON.stringify({ error: 'method_not_allowed' }));
    return;
  }

  try {
    const body = request.method === 'POST' ? await readJsonBody(request, response) : undefined;
    if (body === null) return;
    const store = getRedis();
    if (!store) {
      response.statusCode = 200;
      response.end(JSON.stringify({ available: false }));
      return;
    }

    if (request.method === 'GET') {
      response.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=300');
      response.end(JSON.stringify(await readPublicStats(store)));
      return;
    }

    const event = sanitizeEvent(body?.event);
    if (!event) {
      response.statusCode = 400;
      response.end(JSON.stringify({ error: 'invalid_event' }));
      return;
    }

    await writeEvent(store, event, body);
    response.end(JSON.stringify(await readPublicStats(store)));
  } catch {
    console.error(JSON.stringify({
      level: 'error',
      route: '/api/stats',
      message: 'Stats service unavailable',
      ms: Date.now() - start,
    }));
    response.statusCode = 500;
    response.end(JSON.stringify({ available: false }));
  }
}

function getRedis() {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  if (!url || !token) {
    return null;
  }

  redis ??= new Redis({ url, token });
  return redis;
}

async function readPublicStats(store) {
  const [
    totalVisitors,
    totalVisits,
    completions,
  ] = await Promise.all([
    store.scard(keys.visitors),
    store.get(keys.visits),
    store.get(keys.completions),
  ]);

  return {
    available: true,
    totalVisitors: Number(totalVisitors ?? 0),
    totalVisits: Number(totalVisits ?? 0),
    completions: Number(completions ?? 0),
  };
}

async function writeEvent(store, event, body) {
  const writes = [];
  if (event === 'visit') {
    writes.push(store.incr(keys.visits));
    const visitorHash = hashVisitorId(body?.visitorId);
    if (visitorHash) {
      writes.push(store.sadd(keys.visitors, visitorHash));
    }
  } else if (event === 'game_complete') {
    writes.push(store.incr(keys.completions));
  }

  await Promise.all(writes);
}

function sanitizeEvent(event) {
  return typeof event === 'string' && allowedEvents.has(event) ? event : null;
}

function hashVisitorId(value) {
  if (typeof value !== 'string' || value.length < 8 || value.length > 128) {
    return null;
  }

  return createHash('sha256')
    .update(process.env.BLOOMBOUND_STATS_SALT ?? 'bloombound-public-stats-v1')
    .update(':')
    .update(value)
    .digest('hex');
}
