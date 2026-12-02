import type { MomenceEvent, Training } from "../src/types";

/** 2026-12-02 (Wed) 12:00 Bali = 04:00Z. Next Monday in Bali is 2026-12-07. */
export const NOW = Date.parse("2026-12-02T04:00:00Z");

let n = 0;
export function ev(over: Partial<MomenceEvent> = {}): MomenceEvent {
  n++;
  return {
    title: "Workshop " + n, type: "Workshop", link: "https://momence.com/s/" + n,
    dateTime: "2026-12-08T10:00:00.000Z", image1: "https://images.momence.com/x.jpeg", image2: null,
    fixedPrice: 350000, teacher: "Ana", spotsRemaining: 10, allowWaitlist: false,
    published: true, isCancelled: false, isDeleted: false, ...over,
  };
}

export const training = (over: Partial<Training> = {}): Training => ({
  title: "T", with: "Teacher", priceIDR: 1000000, start: "2027-01-10", end: "2027-01-12", page: "/t", ...over,
});
