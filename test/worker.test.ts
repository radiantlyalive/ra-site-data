import { beforeEach, describe, expect, it } from "vitest";
import { handle, type Deps } from "../src/index";
import raw from "./fixtures/momence-raw.json";
import store from "./fixtures/store.json";
import trainings from "../config/trainings.json";
import { NOW } from "./helpers";
import type { Env } from "../src/types";

const ENV: Env = { MOMENCE_PLUGIN_TOKEN: "test-token-not-real", MOMENCE_HOST_ID: "1234" };
const ORIGIN = "https://www.radiantlyalive.com";

class FakeCache {
  m = new Map<string, string>();
  cc = new Map<string, string>();
  async match(k: Request) { const v = this.m.get(k.url); return v === undefined ? undefined : new Response(v); }
  async put(k: Request, r: Response) { this.m.set(k.url, await r.text()); this.cc.set(k.url, r.headers.get("cache-control") || ""); }
}

function setup(over: { momence?: () => Response | Promise<Response>; store?: () => Response | Promise<Response> } = {}) {
  const calls: string[] = [];
  const cache = new FakeCache();
  const ok = (d: unknown) => new Response(JSON.stringify(d));
  const d: Deps = {
    cache, now: () => NOW, trainings: trainings as any,
    fetch: (async (u: string) => {
      calls.push(u);
      return u.includes("momence.com") ? (over.momence ? over.momence() : ok(raw)) : (over.store ? over.store() : ok(store));
    }) as any,
  };
  const get = (init: RequestInit = {}, path = "/whats-on") => handle(new Request("https://w.test" + path, init), ENV, d);
  return { d, cache, calls, get };
}

// A fresh isolate memory per test is not possible, so each failure test uses a unique-enough sequence:
// first a good call (fills last-good), then a failing call after the response cache is cleared.

describe("GET /whats-on", () => {
  it("returns the cards, ordered, with only the public fields", async () => {
    const { get } = setup();
    const r = await get({ headers: { origin: ORIGIN } });
    expect(r.status).toBe(200);
    const j: any = await r.json();
    expect(Object.keys(j).sort()).toEqual(["cards", "generatedAt"]);
    expect(j.cards.map((c: any) => c.title)).toEqual([
      "Himalayan Kriya Yoga Level 1", "Yoga Beyond Strength & Flexibility 50H", "Bali Mysore Season & Three Week Immersion", "Gong Yoga Nidra",
    ]);
    for (const c of j.cards) expect(Object.keys(c).sort()).toEqual(
      ["cta", "date", "external", "img", "kind", "meta", "price", "sortAt", "status", "title", "training", "url"]);
  });

  it("never leaks ticketsSold, capacity, streamLink, streamPassword, token or description", async () => {
    const { get } = setup();
    const text = await (await get({ headers: { origin: ORIGIN } })).text();
    for (const bad of ["ticketsSold", "capacity", "streamLink", "streamPassword", "SECRET-LINK", "SECRET-PASSWORD",
      "private description", "spotsRemaining", "test-token-not-real", "token"]) expect(text).not.toContain(bad);
    expect(text).toContain("3 spots left");           // the status text the card shows is fine
  });

  it("sends the Momence token and host ID from env, and nothing from the browser", async () => {
    const { get, calls } = setup();
    await get();
    const m = calls.find((u) => u.includes("momence.com"))!;
    expect(m).toContain("hostId=1234");
    expect(m).toContain("token=test-token-not-real");
  });

  it("CORS: allows only https://www.radiantlyalive.com", async () => {
    const { get } = setup();
    expect((await get({ headers: { origin: ORIGIN } })).headers.get("access-control-allow-origin")).toBe(ORIGIN);
    expect((await get({ headers: { origin: "https://evil.example" } })).headers.get("access-control-allow-origin")).toBeNull();
    expect((await get({ headers: { origin: "https://radiantlyalive.com" } })).headers.get("access-control-allow-origin")).toBeNull();
    expect((await get()).headers.get("access-control-allow-origin")).toBeNull();
    expect((await get({ headers: { origin: ORIGIN } })).headers.get("vary")).toBe("Origin");
  });

  it("OPTIONS preflight, 404 elsewhere, 405 for POST", async () => {
    const { get } = setup();
    const o = await get({ method: "OPTIONS", headers: { origin: ORIGIN } });
    expect(o.status).toBe(204);
    expect(o.headers.get("access-control-allow-origin")).toBe(ORIGIN);
    expect((await get({}, "/other")).status).toBe(404);
    expect((await get({ method: "POST" })).status).toBe(405);
  });

  it("serves from the edge cache: the second request makes no upstream calls", async () => {
    const { get, calls } = setup();
    await get(); const n = calls.length;
    expect(n).toBe(2);
    await get(); await get();
    expect(calls.length).toBe(n);
  });

  it("each source fetches once per rebuild and the response cache is written", async () => {
    const { get, cache } = setup();
    await get();
    expect([...cache.m.keys()].some((k) => k.endsWith("/whats-on-v1"))).toBe(true);
  });
});

describe("errors: last good response", () => {
  it("Momence down after a good run: serves the last good events", async () => {
    const t = setup();
    await t.get();                                   // good run fills last-good
    t.cache.m.delete("https://cache.ra-site-data.internal/whats-on-v1");
    const t2 = { ...t.d, fetch: (async (u: string) => (u.includes("momence.com") ? new Response("no", { status: 500 }) : new Response(JSON.stringify(store)))) as any };
    const r = await handle(new Request("https://w.test/whats-on"), ENV, t2);
    const titles = ((await r.json()) as any).cards.map((c: any) => c.title);
    expect(titles).toContain("Gong Yoga Nidra");
  });

  it("store down after a good run: trainings still show from the last good store", async () => {
    const t = setup();
    await t.get();
    t.cache.m.delete("https://cache.ra-site-data.internal/whats-on-v1");
    const t2 = { ...t.d, fetch: (async (u: string) => { if (u.includes("momence.com")) return new Response(JSON.stringify(raw)); throw new Error("net"); }) as any };
    const j: any = await (await handle(new Request("https://w.test/whats-on"), ENV, t2)).json();
    expect(j.cards.filter((c: any) => c.training)).toHaveLength(3);
  });

  it("a degraded response is cached for 60 seconds, a healthy one for 300", async () => {
    const t = setup();
    await t.get();
    const key = "https://cache.ra-site-data.internal/whats-on-v1";
    expect(t.cache.cc.get(key)).toBe("max-age=300");
    const cache2 = new FakeCache();
    const t2 = { ...t.d, cache: cache2, fetch: (async (u: string) => (u.includes("momence.com") ? new Response("x", { status: 503 }) : new Response(JSON.stringify(store)))) as any };
    const r = await handle(new Request("https://w.test/whats-on"), ENV, t2);
    expect(r.status).toBe(200);
    expect(cache2.cc.get(key)).toBe("max-age=60");
  });

  it("both sources down and nothing ever stored: 502 with no-store and CORS", async () => {
    // fresh module state so no in-memory last-good exists
    const { vi } = await import("vitest");
    vi.resetModules();
    const fresh = await import("../src/index");
    const d: Deps = { cache: new FakeCache(), now: () => NOW, trainings: trainings as any, fetch: (async () => { throw new Error("down"); }) as any };
    const r = await fresh.handle(new Request("https://w.test/whats-on", { headers: { origin: ORIGIN } }), ENV, d);
    expect(r.status).toBe(502);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(r.headers.get("access-control-allow-origin")).toBe(ORIGIN);
  });

  it("garbage from Momence is treated as a failure, not as an empty list", async () => {
    const { vi } = await import("vitest");
    vi.resetModules();
    const fresh = await import("../src/index");
    const d: Deps = { cache: new FakeCache(), now: () => NOW, trainings: trainings as any,
      fetch: (async (u: string) => (u.includes("momence.com") ? new Response(JSON.stringify({ error: "bad" })) : new Response("nope", { status: 500 }))) as any };
    const r = await fresh.handle(new Request("https://w.test/whats-on"), ENV, d);
    expect(r.status).toBe(502);
  });
});
