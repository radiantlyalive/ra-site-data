import { BALI_OFFSET, DAY, DOT, SETTINGS, type Settings } from "./settings";
import type { Card, MomenceEvent, StoreItem, Training } from "./types";

type Internal = Card & { free: boolean };

/* ---------- trimming: keep only what the cards use ---------- */

export function trimEvents(raw: unknown): MomenceEvent[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((e) => e && typeof e === "object").map((e: any) => ({
    title: String(e.title ?? ""),
    type: String(e.type ?? ""),
    link: String(e.link ?? ""),
    dateTime: String(e.dateTime ?? ""),
    image1: e.image1 ?? null,
    image2: e.image2 ?? null,
    fixedPrice: e.fixedPrice ?? null,
    teacher: e.teacher ?? null,
    spotsRemaining: typeof e.spotsRemaining === "number" ? e.spotsRemaining : null,
    allowWaitlist: !!e.allowWaitlist,
    published: e.published !== false,
    isCancelled: !!e.isCancelled,
    isDeleted: !!e.isDeleted,
  }));
}

export function trimStore(raw: any): StoreItem[] {
  const items = raw && Array.isArray(raw.items) ? raw.items : [];
  return items.map((it: any) => ({
    urlId: String(it.urlId ?? ""),
    title: String(it.title ?? ""),
    assetUrl: String(it.assetUrl ?? ""),
    variants: ((it.structuredContent || {}).variants || []).map((x: any) => ({
      unlimited: !!x.unlimited,
      qtyInStock: Number(x.qtyInStock) || 0,
      onSale: !!x.onSale,
      priceMoney: x.priceMoney ?? null,
      salePriceMoney: x.salePriceMoney ?? null,
    })),
  }));
}

/* ---------- formatting ---------- */

function fmt(d: Date, o: Intl.DateTimeFormatOptions, s: Settings): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: s.timeZone, ...o }).format(d);
}

/** A studio date ("YYYY-MM-DD") as a moment in Bali time. */
export function studioDay(ymd: string, endOfDay = false): Date {
  return new Date(ymd + (endOfDay ? "T23:59:59+08:00" : "T00:00:00+08:00"));
}

/** "Sound Healing | Gong Yoga Nidra" -> { tag: "Sound Healing", title: "Gong Yoga Nidra" } */
export function splitTitle(t: string): { tag: string; title: string } {
  const m = String(t || "").match(/^\s*([^|]{2,30})\s*\|\s*(.+)$/);
  return m ? { tag: m[1].trim(), title: m[2].trim() } : { tag: "", title: String(t || "").trim() };
}

/** One price format for every card. */
export function fmtIDR(p: unknown, s: Settings = SETTINGS): string {
  if (p == null || p === "" || !Number(p)) return s.noPriceLabel;
  const n = Number(p);
  if (s.priceStyle === "short") {
    if (n >= 1000000) return "IDR " + Number((n / 1000000).toFixed(1)) + "M";
    if (n >= 1000) return "IDR " + Number((n / 1000).toFixed(1)) + "K";
  }
  return "IDR " + n.toLocaleString("en-US");
}

export function fmtTime(d: Date, s: Settings = SETTINGS): string {
  if (s.timeFormat === "24h") return fmt(d, { hour: "2-digit", minute: "2-digit", hour12: false }, s);
  // Newer ICU puts a narrow no-break space before AM/PM. Use a plain space so output is the same everywhere.
  return new Intl.DateTimeFormat("en-US", { timeZone: s.timeZone, hour: "numeric", minute: "2-digit" })
    .format(d).replace(/[  ]/g, " ");
}

/** Next Monday 00:00 Bali time, as a timestamp. A Monday gives the Monday a week on. */
export function nextMonday(now: number): number {
  const bali = new Date(now + BALI_OFFSET);
  const dow = bali.getUTCDay();
  const add = ((8 - dow) % 7) || 7;
  return Date.UTC(bali.getUTCFullYear(), bali.getUTCMonth(), bali.getUTCDate() + add) - BALI_OFFSET;
}

const isHttps = (u: string) => /^https:\/\//i.test(u);

/* ---------- Momence workshops and events ---------- */

export function fromMomence(e: MomenceEvent, s: Settings = SETTINGS): Internal {
  const t = splitTitle(e.title), d = new Date(e.dateTime);
  const teacher = e.teacher && e.teacher !== "Radiantly Alive" ? "With " + e.teacher : "";
  let status = "", cta = "Book now";
  if (typeof e.spotsRemaining === "number") {
    if (e.spotsRemaining <= 0) {
      status = e.allowWaitlist ? "Waitlist" : "Sold out";
      cta = e.allowWaitlist ? "Join waitlist" : "View details";
    } else if (e.spotsRemaining <= s.showSpotsBelow) {
      status = e.spotsRemaining + (e.spotsRemaining === 1 ? " spot left" : " spots left");
    }
  }
  const img = e.image1 || e.image2 || "";
  return {
    kind: t.tag || "Workshop", status,
    date: fmt(d, { weekday: "short", day: "numeric", month: "short" }, s) + DOT + fmtTime(d, s),
    title: t.title, meta: teacher,
    price: s.showPrices ? fmtIDR(e.fixedPrice, s) : "", free: !Number(e.fixedPrice),
    cta, url: e.link, external: true,
    img: isHttps(img) ? img : "", sortAt: d.getTime(), training: false,
  };
}

export function pickWorkshops(events: MomenceEvent[], now: number, s: Settings = SETTINGS): MomenceEvent[] {
  const pool = (events || [])
    .filter((e) => e && e.published !== false && !e.isCancelled && !e.isDeleted && isHttps(e.link) && e.dateTime)
    .filter((e) => new Date(e.dateTime).getTime() > now)
    .filter(s.include);
  const pick = (from: number, to: number | null) =>
    pool.filter((e) => { const t = new Date(e.dateTime).getTime(); return t >= from && (!to || t < to); })
      .sort((a, b) => new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime())
      .slice(0, s.maxItems);
  const from = s.startFrom === "nextWeek" ? nextMonday(now) : now;
  const to = s.weeks ? from + s.weeks * 7 * DAY : null;
  let list = pick(from, to);
  if (!list.length && s.fallbackToUpcoming) list = pick(now, null);
  return list;
}

/* ---------- short trainings: config/trainings.json + the store ---------- */

export function fromStore(store: StoreItem[], trainings: Training[], now: number, s: Settings = SETTINGS): Internal[] {
  const bySlug: Record<string, StoreItem> = {};
  (store || []).forEach((it) => { bySlug[it.urlId] = it; });
  const horizon = now + s.trainingHorizonDays * DAY;
  return trainings.map((t): Internal | null => {
    let p: StoreItem | null = null;
    if (t.product) {
      p = bySlug[t.product];
      if (!p) return null;                                  // unpublished or renamed: skip, never guess
    }
    // next run that has not ended (a single start / end counts as one run)
    const runs = t.runs || [{ start: t.start as string, end: t.end as string }];
    let run = null as { start: string; end: string } | null;
    for (const r of runs) {
      if (studioDay(r.end, true).getTime() >= now) { run = r; break; }
    }
    if (!run) return null;
    const start = studioDay(run.start), end = studioDay(run.end, true);
    if (start.getTime() > horizon) return null;
    const v = (p && p.variants) || [];
    const full = v.length > 0 && v.every((x) => !x.unlimited && (x.qtyInStock || 0) <= 0);
    const prices = v.map((x) => {
      const m = x.onSale && x.salePriceMoney ? x.salePriceMoney : x.priceMoney;
      return m ? { n: Number(m.value), c: m.currency } : null;
    }).filter((x): x is { n: number; c: string } => !!x && x.n > 0).sort((a, b) => a.n - b.n);
    const price = t.priceIDR ? "From " + fmtIDR(t.priceIDR, s)
      : prices.length ? (prices.length > 1 ? "From " : "") + prices[0].c + " " + prices[0].n.toLocaleString("en-US") : "";
    const sameYear = fmt(start, { year: "numeric" }, s) === fmt(end, { year: "numeric" }, s);
    const sameMonth = sameYear && fmt(start, { month: "numeric" }, s) === fmt(end, { month: "numeric" }, s);
    let img = t.image || (p && p.assetUrl) || "";
    if (img && img.indexOf("squarespace-cdn.com") > -1 && img.indexOf("?") < 0) img += "?format=1000w";
    return {
      kind: "Short training", status: full ? "Sold out" : "",
      date: fmt(start, sameMonth ? { day: "numeric" } : { day: "numeric", month: "short" }, s) + " to " +
        fmt(end, { day: "numeric", month: "short", year: "numeric" }, s),
      title: t.title || (p && p.title) || "",
      meta: t.with ? "With " + t.with : "",
      price: s.showPrices ? price : "", free: false,
      cta: "See details", url: t.page, external: false,
      img: isHttps(img) ? img : "", sortAt: start.getTime(), training: true,
    };
  }).filter((c): c is Internal => c !== null)
    .sort((a, b) => a.sortAt - b.sortAt).slice(0, s.maxTrainings);
}

/* ---------- order and assembly ---------- */

/** Short trainings, then paid workshops and events, then free ones. Each group by date. */
export function ordered(cards: Internal[], s: Settings = SETTINGS): Internal[] {
  const rank = (c: Internal) => (c.training ? 0 : (s.freeLast && c.free ? 2 : 1));
  return cards.slice().sort((a, b) => (rank(a) - rank(b)) || (a.sortAt - b.sortAt));
}

/** Public shape: exactly the fields the cards render, nothing else. */
function toPublic(c: Internal): Card {
  return {
    kind: c.kind, status: c.status, date: c.date, title: c.title, meta: c.meta, price: c.price,
    cta: c.cta, url: c.url, external: c.external, img: c.img, sortAt: c.sortAt, training: c.training,
  };
}

export function buildCards(
  events: MomenceEvent[], store: StoreItem[], trainings: Training[], now: number, s: Settings = SETTINGS,
): Card[] {
  const list = pickWorkshops(events, now, s).map((e) => fromMomence(e, s)).concat(fromStore(store, trainings, now, s));
  return ordered(list, s).map(toPublic);
}
