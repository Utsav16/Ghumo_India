// Travellers, their plans, and conversations. The same shapes are used by the demo and (later) the live server.

export type AgeRange = '18-24' | '25-34' | '35-44' | '45-59' | '60+';
export type Gender = 'woman' | 'man' | 'nonbinary' | 'undisclosed';
export type Budget = 'budget' | 'mid' | 'comfort';
export type Pace = 'relaxed' | 'balanced' | 'packed';

export const AGE_RANGES: AgeRange[] = ['18-24', '25-34', '35-44', '45-59', '60+'];

export interface Profile {
  id: string;
  name: string;
  country: string;
  languages: string[];
  ageRange: AgeRange;
  gender: Gender;
  bio: string;
  budget: Budget;
  pace: Pace;
  interests: string[];
  verified: { email: boolean; phone: boolean; id: boolean };
  rating?: { avg: number; count: number };
  womenOnly: boolean; // only women may message this traveller
  visible: boolean; // shown in other travellers' matches
  demo?: boolean;
}

/** One stop of a plan as other travellers see it: a city and a date window, nothing more precise. */
export interface PlanStop {
  dest: string;
  from: string; // arrive, "2027-03-12"
  to: string; // leave
}

export interface Traveller {
  profile: Profile;
  plan: PlanStop[];
}

export interface Filters {
  flexDays: number; // how many days either side still counts as "together"
  dest: string; // 'all' or a destination id
  womenOnly: boolean;
  verifiedOnly: boolean;
  sharedLanguage: boolean;
}

export const DEFAULT_FILTERS: Filters = { flexDays: 1, dest: 'all', womenOnly: false, verifiedOnly: false, sharedLanguage: true };

export interface Overlap {
  dest: string;
  from: string;
  to: string;
  days: number; // days in the same place (including a little flexibility)
  exact: boolean; // true when the actual dates overlap, without flexibility
}

export interface Match {
  traveller: Traveller;
  overlaps: Overlap[];
  sharedDays: number;
  score: number; // 0-100
  reasons: string[];
}

export interface Meetup {
  dest: string;
  placeId?: string;
  placeName: string;
  lat?: number;
  lon?: number;
  date: string;
  time: string; // "09:30"
  note: string;
  rsvp: Record<string, 'yes' | 'maybe' | 'no'>;
}

export type MessageBody =
  | { kind: 'text'; text: string }
  | { kind: 'route'; plan: PlanStop[]; title: string }
  | { kind: 'meetup'; meetup: Meetup }
  | { kind: 'system'; text: string };

export interface Message {
  id: string;
  conv: string;
  from: string; // profile id, or "system"
  at: string; // ISO time
  body: MessageBody;
  demo?: boolean; // written by a demo traveller
}

export interface Conversation {
  id: string;
  kind: 'direct' | 'group';
  title: string;
  members: string[]; // profile ids
  status: 'request' | 'active' | 'declined';
  requestedBy?: string;
  dest?: string; // groups: the destination
  month?: string; // groups: "2027-03"
  createdAt: string;
  lastRead: string; // when I last read it
}

export interface Report {
  user: string;
  reason: 'harassment' | 'scam' | 'fake' | 'unsafe' | 'other';
  note: string;
  at: string;
}
