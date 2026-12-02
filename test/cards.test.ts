import { describe, expect, it } from "vitest";
import { buildCards, fmtIDR, fmtTime, fromMomence, fromStore, nextMonday, pickWorkshops, splitTitle, studioDay, trimStore } from "../src/cards";
import trainings from "../config/trainings.json";
import storeFixture from "./fixtures/store.json";
import { NOW, ev, training } from "./helpers";
import type { Training } from "../src/types";

const baliMidnight = (ymd: string) => Date.parse(ymd + "T00:00:00+08:00");

describe("nextMonday (Bali time)", () => {
  it("Wednesday gives the coming Monday", () => expect(nextMonday(NOW)).toBe(baliMidnight("2026-12-07")));
  it("Sunday gives the next day", () => expect(nextMonday(Date.parse("2026-12-06T12:00:00+08:00"))).toBe(baliMidnight("2026-12-07")));
  it("Monday gives the Monday a week on", () => expect(nextMonday(Date.parse("2026-12-07T09:00:00+08:00"))).toBe(baliMidnight("2026-12-14")));
  it("Saturday gives the Monday after", () => expect(nextMonday(Date.parse("2026-12-05T23:00:00+08:00"))).toBe(baliMidnight("2026-12-07")));
  it("uses Bali's date, not UTC's (Sunday 23:00 Bali is Sunday 15:00Z)", () =>
    expect(nextMonday(Date.parse("2026-12-06T15:00:00Z"))).toBe(baliMidnight("2026-12-07")));
  it("Sunday 00:30 Bali is still Sunday in Bali (Saturday in UTC)", () =>
    expect(nextMonday(Date.parse("2026-12-06T00:30:00+08:00"))).toBe(baliMidnight("2026-12-07")));
});

describe("workshop filter and window", () => {
  const pick = (events: any[]) => pickWorkshops(events, NOW).map((e) => e.title);
  it("keeps a Workshop next week", () => expect(pick([ev({ title: "A" })])).toEqual(["A"]));
  it("drops other types", () => expect(pick([ev({ title: "A", type: "Regular" })])).toEqual([]));
  it("drops cancelled, deleted, unpublished", () =>
    expect(pick([ev({ isCancelled: true }), ev({ isDeleted: true }), ev({ published: false })])).toEqual([]));
  it("drops events without a link or date", () => expect(pick([ev({ link: "" }), ev({ dateTime: "" })])).toEqual([]));
  it("drops non-https links", () => expect(pick([ev({ link: "javascript:alert(1)" }), ev({ link: "http://momence.com/s/1" })])).toEqual([]));
  it("window starts next Monday 00:00 Bali (inclusive)", () => {
    expect(pick([ev({ title: "in", dateTime: "2026-12-06T16:00:00Z" })])).toEqual(["in"]);       // Mon 00:00 WITA
    expect(pick([ev({ title: "out", dateTime: "2026-12-06T15:59:00Z" })])).toEqual([]);          // Sun 23:59 WITA
  });
  it("window is one week (next Monday 00:00 up to the following Monday, exclusive)", () => {
    expect(pick([ev({ title: "in", dateTime: "2026-12-13T15:59:00Z" })])).toEqual(["in"]);       // Sun 23:59 WITA
    expect(pick([ev({ title: "out", dateTime: "2026-12-13T16:00:00Z" })])).toEqual([]);          // next Mon 00:00 WITA
  });
  it("this week's events are not shown", () => expect(pick([ev({ dateTime: "2026-12-03T10:00:00Z" })])).toEqual([]));
  it("sorts by date and caps at 8", () => {
    const many = Array.from({ length: 10 }, (_, i) => ev({ title: "e" + i, dateTime: `2026-12-0${8 + (i % 2)}T${String(10 + (9 - i)).padStart(2, "0")}:00:00Z` }));
    const out = pick(many);
    expect(out).toHaveLength(8);
    const times = pickWorkshops(many, NOW).map((e) => Date.parse(e.dateTime));
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });
});

describe("workshop card rules", () => {
  it("splits 'Tag | Title' into label and title", () => {
    expect(splitTitle("Sound Healing | Gong Yoga Nidra")).toEqual({ tag: "Sound Healing", title: "Gong Yoga Nidra" });
    expect(splitTitle("Plain title")).toEqual({ tag: "", title: "Plain title" });
  });
  it("label falls back to Workshop", () => expect(fromMomence(ev({ title: "Plain" })).kind).toBe("Workshop"));
  it("formats date and 12h time in Bali time", () => {
    const c = fromMomence(ev({ dateTime: "2026-12-08T10:00:00.000Z" }));    // 18:00 WITA, Tuesday
    expect(c.date).toMatch(/^Tue,? 8 Dec · 6:00 PM$/);
  });
  it("time uses a plain space, never a narrow no-break space", () => expect(fmtTime(new Date("2026-12-08T10:00:00Z"))).toBe("6:00 PM"));
  it("teacher line, and none for the studio itself", () => {
    expect(fromMomence(ev({ teacher: "Ana" })).meta).toBe("With Ana");
    expect(fromMomence(ev({ teacher: "Radiantly Alive" })).meta).toBe("");
    expect(fromMomence(ev({ teacher: null })).meta).toBe("");
  });
  it("status: spots left at or below 5", () => {
    expect(fromMomence(ev({ spotsRemaining: 5 })).status).toBe("5 spots left");
    expect(fromMomence(ev({ spotsRemaining: 1 })).status).toBe("1 spot left");
    expect(fromMomence(ev({ spotsRemaining: 6 })).status).toBe("");
    expect(fromMomence(ev({ spotsRemaining: null })).status).toBe("");
  });
  it("status: waitlist or sold out when no spots", () => {
    const w = fromMomence(ev({ spotsRemaining: 0, allowWaitlist: true }));
    expect([w.status, w.cta]).toEqual(["Waitlist", "Join waitlist"]);
    const s = fromMomence(ev({ spotsRemaining: 0, allowWaitlist: false }));
    expect([s.status, s.cta]).toEqual(["Sold out", "View details"]);
    expect(fromMomence(ev()).cta).toBe("Book now");
  });
  it("price: full IDR format, Free when no fixed price", () => {
    expect(fmtIDR(350000)).toBe("IDR 350,000");
    expect(fromMomence(ev({ fixedPrice: 350000 })).price).toBe("IDR 350,000");
    expect(fromMomence(ev({ fixedPrice: null })).price).toBe("Free");
    expect(fromMomence(ev({ fixedPrice: 0 })).price).toBe("Free");
  });
  it("image falls back from image1 to image2; link opens in a new tab", () => {
    expect(fromMomence(ev({ image1: null, image2: "https://x.test/b.jpg" })).img).toBe("https://x.test/b.jpg");
    expect(fromMomence(ev()).external).toBe(true);
  });
});

describe("order", () => {
  it("short trainings, then paid by date, then free by date", () => {
    const cards = buildCards([
      ev({ title: "Free late", fixedPrice: null, dateTime: "2026-12-09T10:00:00Z" }),
      ev({ title: "Paid late", fixedPrice: 1, dateTime: "2026-12-10T10:00:00Z" }),
      ev({ title: "Free early", fixedPrice: null, dateTime: "2026-12-08T10:00:00Z" }),
      ev({ title: "Paid early", fixedPrice: 1, dateTime: "2026-12-08T11:00:00Z" }),
    ], [], [training({ title: "Training" })], NOW);
    expect(cards.map((c) => c.title)).toEqual(["Training", "Paid early", "Paid late", "Free early", "Free late"]);
  });
});

describe("short training runs", () => {
  const run = (t: Partial<Training>, now = NOW) => fromStore([], [training(t)], now);
  it("single start / end counts as one run", () => expect(run({})).toHaveLength(1));
  it("shows the next run that has not ended", () => {
    const t = { runs: [{ start: "2026-12-10", end: "2026-12-12" }, { start: "2027-02-01", end: "2027-02-03" }], start: undefined, end: undefined };
    expect(run(t)[0].date).toBe("10 to 12 Dec 2026");
    expect(run(t, Date.parse("2026-12-13T00:00:00+08:00"))[0].date).toBe("1 to 3 Feb 2027");
  });
  it("a run in progress is still shown until the end of its last day (Bali)", () => {
    const t = { start: "2026-12-01", end: "2026-12-02" };
    expect(run(t, Date.parse("2026-12-02T23:00:00+08:00"))).toHaveLength(1);
    expect(run(t, Date.parse("2026-12-03T00:00:00+08:00"))).toHaveLength(0);
  });
  it("no run left: skipped", () => expect(run({ start: "2026-11-01", end: "2026-11-02" })).toHaveLength(0));
  it("horizon: starts within 180 days only", () => {
    const in180 = new Date(NOW + 180 * 86400000 - 86400000).toISOString().slice(0, 10);
    const in181 = new Date(NOW + 182 * 86400000).toISOString().slice(0, 10);
    expect(run({ start: in180, end: in180 })).toHaveLength(1);
    expect(run({ start: in181, end: in181 })).toHaveLength(0);
  });
  it("a training that is running counts as inside the horizon", () => expect(run({ start: "2026-12-01", end: "2026-12-05" })).toHaveLength(1));
  it("limit is 3, soonest first", () => {
    const five = ["2027-01-05", "2027-01-04", "2027-01-03", "2027-01-02", "2027-01-01"].map((d) => training({ title: d, start: d, end: d }));
    expect(fromStore([], five, NOW).map((c) => c.title)).toEqual(["2027-01-01", "2027-01-02", "2027-01-03"]);
  });
  it("product missing from the store is skipped, never guessed; no product is fine", () => {
    expect(run({ product: "not-in-store" })).toHaveLength(0);
    expect(run({})).toHaveLength(1);
  });
  it("date text: same month, different month, different year", () => {
    expect(run({ start: "2027-01-10", end: "2027-01-12" })[0].date).toBe("10 to 12 Jan 2027");
    expect(run({ start: "2027-03-16", end: "2027-04-04" }, NOW)[0].date).toBe("16 Mar to 4 Apr 2027");
    expect(run({ start: "2026-12-29", end: "2027-01-03" })[0].date).toBe("29 Dec to 3 Jan 2027");
  });
  it("training card basics", () => {
    const c = run({})[0];
    expect([c.kind, c.cta, c.external, c.training, c.meta]).toEqual(["Short training", "See details", false, true, "With Teacher"]);
  });
});

describe("short training price and status", () => {
  const store = trimStore(storeFixture);
  const cfg = trainings as Training[];
  it("fixed IDR price wins: 'From IDR 16,700,000'", () => {
    const c = fromStore(store, cfg, Date.parse("2026-12-02T04:00:00Z")).find((x) => x.title.startsWith("Himalayan"))!;
    expect(c.price).toBe("From IDR 16,700,000");
  });
  it("without priceIDR the store's lowest USD price is shown ('From' when several)", () => {
    const item = (variants: any[]) => [{ urlId: "p", title: "Store title", assetUrl: "https://images.squarespace-cdn.com/a.jpg", variants }];
    const v = (value: string, extra: any = {}) => ({ unlimited: true, qtyInStock: 0, onSale: false, priceMoney: { currency: "USD", value }, salePriceMoney: null, ...extra });
    const t = [training({ product: "p", priceIDR: undefined, title: "" })];
    expect(fromStore(item([v("500.00"), v("325.00")]), t, NOW)[0].price).toBe("From USD 325");
    expect(fromStore(item([v("500.00")]), t, NOW)[0].price).toBe("USD 500");
    expect(fromStore(item([v("500.00", { onSale: true, salePriceMoney: { currency: "USD", value: "400.00" } })]), t, NOW)[0].price).toBe("USD 400");
    expect(fromStore(item([]), t, NOW)[0].price).toBe("");
    expect(fromStore(item([v("500.00")]), t, NOW)[0].title).toBe("Store title");     // title falls back to the store's
  });
  it("sold out only when every variant is limited and out of stock", () => {
    const t = [training({ product: "p" })];
    const mk = (variants: any[]) => [{ urlId: "p", title: "", assetUrl: "", variants }];
    const lim = (q: number) => ({ unlimited: false, qtyInStock: q, onSale: false, priceMoney: null, salePriceMoney: null });
    expect(fromStore(mk([lim(0), lim(0)]), t, NOW)[0].status).toBe("Sold out");
    expect(fromStore(mk([lim(0), lim(2)]), t, NOW)[0].status).toBe("");
    expect(fromStore(mk([{ ...lim(0), unlimited: true }]), t, NOW)[0].status).toBe("");
    expect(fromStore(mk([]), t, NOW)[0].status).toBe("");
  });
  it("image: squarespace CDN gets ?format=1000w once, others are left alone", () => {
    const c = (image: string) => fromStore([], [training({ image })], NOW)[0].img;
    expect(c("https://images.squarespace-cdn.com/a.jpg")).toBe("https://images.squarespace-cdn.com/a.jpg?format=1000w");
    expect(c("https://images.squarespace-cdn.com/a.jpg?format=500w")).toBe("https://images.squarespace-cdn.com/a.jpg?format=500w");
    expect(c("https://other.test/a.jpg")).toBe("https://other.test/a.jpg");
  });
});

describe("the real config/trainings.json", () => {
  const store = trimStore(storeFixture);
  const cards = (now: number) => fromStore(store, trainings as Training[], now);
  it("on 2 Dec 2026: all three show, in date order, Himalayan on its first run", () => {
    const c = cards(NOW);
    expect(c.map((x) => x.title)).toEqual(["Himalayan Kriya Yoga Level 1", "Yoga Beyond Strength & Flexibility 50H", "Bali Mysore Season & Three Week Immersion"]);
    expect(c.map((x) => x.date)).toEqual(["29 Jan to 5 Feb 2027", "19 to 25 Feb 2027", "16 Mar to 4 Apr 2027"]);
    expect(c.map((x) => x.price)).toEqual(["From IDR 16,700,000", "From IDR 21,100,000", "From IDR 6,800,000"]);
  });
  it("after the first Himalayan run, the second run shows", () =>
    expect(cards(Date.parse("2027-02-10T00:00:00+08:00")).find((x) => x.title.startsWith("Himalayan"))!.date).toBe("23 to 30 Mar 2027"));
  it("Simon has no store product and still shows when the store is empty", () =>
    expect(fromStore([], trainings as Training[], NOW).map((x) => x.title)).toEqual(["Yoga Beyond Strength & Flexibility 50H"]));
  it("studioDay is Bali time", () => expect(studioDay("2027-01-29").toISOString()).toBe("2027-01-28T16:00:00.000Z"));
});
