// Shapes of the data files built by pipeline/build_app_data.py.

export type CatId = 'nature' | 'heritage' | 'sight' | 'eat' | 'stay';
export type RegionId = 'North' | 'West' | 'Central' | 'East' | 'North-East' | 'South';

export interface PlaceInfo {
  hours?: string;
  fee?: string;
  phone?: string;
  web?: string;
  ele?: string;
  stars?: string;
  desc?: string;
  wikipedia?: string;
  wikidata?: string;
  unesco?: string;
  asi?: string;
  wifi?: string;
  cuisine?: string;
  veg?: 'only' | 'yes';
  chain?: string;
}

export interface Place {
  id: string;
  dest: string;
  cat: CatId;
  sub: string;
  name: string;
  local?: string;
  lat: number;
  lon: number;
  km: number;
  info: PlaceInfo;
}

export interface HelpPoint {
  id: string;
  dest: string;
  kind: 'medical' | 'police';
  sub: string;
  name: string;
  lat: number;
  lon: number;
  km: number;
  info: { phone?: string; emergency?: string; operator?: string };
}

export interface TipBlock {
  h?: string;
  p?: string;
}

export interface TipSection {
  id: string;
  title: string;
  blocks: TipBlock[];
}

export interface Tips {
  title: string;
  url: string;
  revised: string;
  sections: TipSection[];
}

export interface ServicePoint {
  id: string;
  dest: string;
  kind: 'car_rental' | 'travel_agent' | 'guide' | 'info' | 'taxi';
  sub: string;
  name: string;
  lat: number;
  lon: number;
  km: number;
  info: { phone?: string; web?: string; hours?: string };
}

/** One calendar month at a destination, averaged over 10 years. score = % of pleasant days. */
export interface MonthClimate {
  m: number;
  hi: number;
  lo: number;
  feels: number;
  rain: number; // mm in the month
  wet: number; // days with 2.5 mm or more
  score: number;
  interest: number | null; // Wikivoyage readers vs an average month (1.0)
}

export interface Destination {
  id: string;
  name: string;
  local?: string;
  lang?: string;
  aka?: string;
  state: string;
  region: RegionId;
  hub: string;
  lat: number;
  lon: number;
  radius_km: number;
  blurb: string;
  counts: Record<CatId, number>;
  help: { medical: number; police: number };
  services: number;
  hasTips: boolean;
  months: MonthClimate[];
  history?: { text: string; kind: 'history' | 'intro'; title: string; url: string } | null;
  highlights?: Highlight[];
  /** A suggested order for the famous places (straight lines), and its length. */
  walk?: { ids: string[]; km: number } | null;
  photo?: Photo | null;
  /** Food history and what to eat when (pipeline/food.json, summaries from Wikipedia). */
  food?: { cuisine: { title: string; text: string; url: string; photo?: Photo | null } | null; dishes: Dish[] } | null;
}

export interface Photo { src: string; author: string; license: string; licenseUrl: string; page: string }

export type Meal = 'breakfast' | 'lunch' | 'snack' | 'dinner' | 'sweet' | 'drink';
export interface Dish {
  name: string;
  meal: Meal;
  text: string;
  title?: string; // Wikipedia article
  url?: string;
  photo?: Photo | null;
  months?: number[]; // in season (only where the source says so)
  festival?: string;
  season?: string; // the sentence from the source that says so
  wv?: boolean; // described from the city's Wikivoyage guide, not Wikipedia
}

export type FoodSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner';

/** The most notable places to see at a destination, shown on the India fly-over. */
export interface Highlight {
  id: string;
  name: string;
  cat: CatId;
  sub: string;
  lat: number;
  lon: number;
}

export interface DestinationData {
  places: Place[];
  help: HelpPoint[];
  services?: ServicePoint[];
  tips: Tips | null;
  /** The best places to eat near the centre, those the Wikivoyage guide recommends, and a day of food. */
  food?: { best: string[]; wv: string[]; day: { stops: Array<{ id: string; slot: FoodSlot }>; km: number } | null };
}

export interface DataIndex {
  generated: string;
  regions: RegionId[];
  /** Each Wikipedia food article once (text, link, photo); dishes and cuisines refer to it by title until expandFood(). */
  foods?: Record<string, { title: string; text: string; url: string; photo?: Photo | null }>;
  destinations: Destination[];
}

declare global {
  interface Window {
    GHUMO_INDEX?: DataIndex;
    GHUMO_DEST?: Record<string, DestinationData>;
  }
}
