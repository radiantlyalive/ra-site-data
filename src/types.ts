/** One run of a short training. Dates are studio dates (Bali), inclusive, "YYYY-MM-DD". */
export interface Run { start: string; end: string }

/** One entry of config/trainings.json. */
export interface Training {
  /** Store item URL slug (after /p/). Optional: leave out for a training booked elsewhere (Momence). */
  product?: string;
  title: string;
  with?: string;
  /** Fixed "From" price in IDR. Without it the card shows the store's lowest USD price. */
  priceIDR?: number;
  image?: string;
  /** Single run. Use "runs" instead when the training is held more than once. */
  start?: string;
  end?: string;
  runs?: Run[];
  page: string;
}

/** Only the Momence fields the cards need. Everything else is dropped on arrival. */
export interface MomenceEvent {
  title: string;
  type: string;
  link: string;
  dateTime: string;
  image1: string | null;
  image2: string | null;
  fixedPrice: number | null;
  teacher: string | null;
  spotsRemaining: number | null;
  allowWaitlist: boolean;
  published: boolean;
  isCancelled: boolean;
  isDeleted: boolean;
}

export interface StoreVariant {
  unlimited: boolean;
  qtyInStock: number;
  onSale: boolean;
  priceMoney: { currency: string; value: string } | null;
  salePriceMoney: { currency: string; value: string } | null;
}
export interface StoreItem { urlId: string; title: string; assetUrl: string; variants: StoreVariant[] }

/** The card the page renders. This is the whole public payload per card. */
export interface Card {
  kind: string;
  status: string;
  date: string;
  title: string;
  meta: string;
  price: string;
  cta: string;
  url: string;
  external: boolean;
  img: string;
  sortAt: number;
  training: boolean;
}

export interface WhatsOnResponse {
  generatedAt: string;
  cards: Card[];
}

export interface Env {
  MOMENCE_PLUGIN_TOKEN: string;
  MOMENCE_HOST_ID: string;
  STORE_URL?: string;
  ALLOWED_ORIGIN?: string;
}
