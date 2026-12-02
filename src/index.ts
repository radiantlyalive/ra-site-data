import { buildCards, trimEvents, trimStore } from "./cards";
import trainings from "../config/trainings.json";
import type { Env, MomenceEvent, StoreItem, Training, WhatsOnResponse } from "./types";

const DEFAULT_ORIGIN = "https://www.radiantlyalive.com";
const DEFAULT_STORE_URL = "https://www.radiantlyalive.com/short-trainings-shop?format=json";
const FRESH_SECONDS = 300;          // edge cache for a full, healthy response (5 minutes)
const DEGRADED_SECONDS = 60;        // a response built with a failed source is retried sooner
const LAST_GOOD_SECONDS = 7 * 86400;
const FETCH_TIMEOUT_MS = 8000;

/** What the handler needs from the platform, so tests can swap it. */
export interface Deps {
  cache: { match(k: Request): Promise<Response | undefined>; put(k: Request, r: Response): Promise<void> };
  fetch: typeof fetch;
  now: () => number;
  trainings: Training[];
}

const key = (name: string) => new Request("https://cache.ra-site-data.internal/" + name);

// Last good source data, kept in this isolate too. The Cache API does not work on *.workers.dev,
// so this is the fallback there. On a custom domain the Cache API copy survives across isolates.
const memory: { events?: MomenceEvent[]; store?: StoreItem[] } = {};

async function readLast<T>(d: Deps, name: "events" | "store"): Promise<T | null> {
  try {
    const hit = await d.cache.match(key("last-good-" + name));
    if (hit) return (await hit.json()) as T;
  } catch { /* fall through to memory */ }
  return (memory[name] as T | undefined) ?? null;
}
async function writeLast(d: Deps, name: "events" | "store", data: unknown): Promise<void> {
  (memory as any)[name] = data;
  try {
    await d.cache.put(key("last-good-" + name), new Response(JSON.stringify(data), {
      headers: { "content-type": "application/json", "cache-control": "max-age=" + LAST_GOOD_SECONDS },
    }));
  } catch { /* best effort */ }
}

async function getJSON(d: Deps, url: string): Promise<unknown | null> {
  try {
    const r = await d.fetch(url, {
      headers: { accept: "application/json", "user-agent": "ra-site-data-worker" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}

interface Built { body: WhatsOnResponse; degraded: boolean }

async function build(env: Env, d: Deps): Promise<Built | null> {
  const momenceUrl = "https://momence.com/_api/primary/api/v1/Events?hostId=" +
    encodeURIComponent(env.MOMENCE_HOST_ID) + "&token=" + encodeURIComponent(env.MOMENCE_PLUGIN_TOKEN);
  const [rawEvents, rawStore] = await Promise.all([
    getJSON(d, momenceUrl),
    getJSON(d, env.STORE_URL || DEFAULT_STORE_URL),
  ]);
  let events: MomenceEvent[] | null = Array.isArray(rawEvents) ? trimEvents(rawEvents) : null;
  let store: StoreItem[] | null = rawStore && typeof rawStore === "object" && Array.isArray((rawStore as any).items)
    ? trimStore(rawStore) : null;
  if (events) await writeLast(d, "events", events); else events = await readLast<MomenceEvent[]>(d, "events");
  if (store) await writeLast(d, "store", store); else store = await readLast<StoreItem[]>(d, "store");
  const degraded = !rawEvents || !rawStore || events === null || store === null;
  if (events === null && store === null) return null;       // nothing, and nothing ever worked
  // One failed source never hides the other (same as v21).
  const now = d.now();
  const cards = buildCards(events || [], store || [], d.trainings, now);
  return { body: { generatedAt: new Date(now).toISOString(), cards }, degraded };
}

function cors(req: Request, env: Env): Record<string, string> {
  const allowed = env.ALLOWED_ORIGIN || DEFAULT_ORIGIN;
  const h: Record<string, string> = { vary: "Origin" };
  if (req.headers.get("origin") === allowed) {
    h["access-control-allow-origin"] = allowed;
    h["access-control-allow-methods"] = "GET, OPTIONS";
    h["access-control-max-age"] = "86400";
  }
  return h;
}

export async function handle(req: Request, env: Env, d: Deps): Promise<Response> {
  const url = new URL(req.url);
  const c = cors(req, env);
  if (url.pathname !== "/whats-on") return new Response("Not found", { status: 404, headers: c });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: c });
  if (req.method !== "GET" && req.method !== "HEAD") return new Response("Method not allowed", { status: 405, headers: { ...c, allow: "GET, OPTIONS" } });

  const ck = key("whats-on-v1");
  let payload: string | undefined;
  let ttl = FRESH_SECONDS;
  const hit = await d.cache.match(ck);
  if (hit) {
    payload = await hit.text();
  } else {
    const built = await build(env, d);
    if (!built) {
      return new Response(JSON.stringify({ error: "unavailable" }), {
        status: 502, headers: { ...c, "content-type": "application/json", "cache-control": "no-store" },
      });
    }
    payload = JSON.stringify(built.body);
    ttl = built.degraded ? DEGRADED_SECONDS : FRESH_SECONDS;
    await d.cache.put(ck, new Response(payload, {
      headers: { "content-type": "application/json", "cache-control": "max-age=" + ttl },
    }));
  }
  return new Response(req.method === "HEAD" ? null : payload, {
    headers: { ...c, "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=" + Math.min(ttl, 60) },
  });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    return handle(req, env, {
      cache: (caches as any).default,
      fetch: (u, i) => fetch(u, i),
      now: () => Date.now(),
      trainings: trainings as Training[],
    });
  },
};
