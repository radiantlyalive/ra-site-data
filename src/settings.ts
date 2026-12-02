/** The v21 CONFIG values that are not secrets. Same values, same meaning. */
export const SETTINGS = {
  maxItems: 8,                 // workshops / events in the slider
  timeZone: "Asia/Makassar",   // Bali time (WITA, UTC+8, no daylight saving)
  startFrom: "nextWeek" as "nextWeek" | "today",
  weeks: 1 as number | null,   // 1 = next week only (Mon to Sun); null = everything from startFrom onward
  fallbackToUpcoming: false,
  showSpotsBelow: 5,           // show "X spots left" at or below this
  noPriceLabel: "Free",
  showPrices: true,
  priceStyle: "full" as "full" | "short",
  timeFormat: "12h" as "12h" | "24h",
  freeLast: true,
  trainingHorizonDays: 180,
  maxTrainings: 3,
  include: (e: { type: string }) => e.type === "Workshop",
};
export type Settings = typeof SETTINGS;

export const DAY = 86400000;
export const BALI_OFFSET = 8 * 3600000;
export const DOT = " · ";
