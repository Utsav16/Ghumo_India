// Demo travellers, so the companion and chat features can be tried before Ghumo has its own server.
// They are made up, always marked "demo" in the app, and placed around the user's own dates.
import { addDays } from '../lib/dates';
import type { AgeRange, Budget, Gender, Pace, PlanStop, Profile, Traveller } from './types';

interface Person {
  name: string; country: string; languages: string[]; gender: Gender; age: AgeRange; budget: Budget; pace: Pace; interests: string[]; bio: string;
}

const PEOPLE: Person[] = [
  { name: 'Aiko', country: 'Japan', languages: ['Japanese', 'English'], gender: 'woman', age: '25-34', budget: 'mid', pace: 'balanced', interests: ['heritage', 'food', 'photo'], bio: 'Photographer on my second trip to India. Temples at sunrise, street food at night.' },
  { name: 'Lukas', country: 'Germany', languages: ['German', 'English'], gender: 'man', age: '25-34', budget: 'budget', pace: 'packed', interests: ['heritage', 'adventure', 'nature'], bio: 'Backpacking for two months. Happy to share autos and split guides.' },
  { name: 'Sofia', country: 'Spain', languages: ['Spanish', 'English'], gender: 'woman', age: '25-34', budget: 'mid', pace: 'relaxed', interests: ['spiritual', 'food', 'quiet'], bio: 'Yoga teacher, slow traveller, always looking for the best thali.' },
  { name: 'Liam', country: 'Ireland', languages: ['English'], gender: 'man', age: '35-44', budget: 'comfort', pace: 'balanced', interests: ['heritage', 'food'], bio: 'History nerd. Forts, palaces and long lunches.' },
  { name: 'Chloé', country: 'France', languages: ['French', 'English'], gender: 'woman', age: '18-24', budget: 'budget', pace: 'packed', interests: ['shopping', 'photo', 'food'], bio: 'Student on a gap year. Markets, colours and night trains.' },
  { name: 'Mateo', country: 'Argentina', languages: ['Spanish', 'English'], gender: 'man', age: '25-34', budget: 'budget', pace: 'balanced', interests: ['adventure', 'nature', 'photo'], bio: 'Climber and trekker. Looking for people for day hikes.' },
  { name: 'Emma', country: 'Netherlands', languages: ['Dutch', 'English', 'German'], gender: 'woman', age: '35-44', budget: 'mid', pace: 'balanced', interests: ['heritage', 'nature', 'quiet'], bio: 'Travelling solo for the first time in India. Prefer small groups.' },
  { name: 'Noah', country: 'Australia', languages: ['English'], gender: 'man', age: '18-24', budget: 'budget', pace: 'packed', interests: ['adventure', 'food', 'shopping'], bio: 'Hostels, chai and as much as I can fit in.' },
  { name: 'Hannah', country: 'Canada', languages: ['English', 'French'], gender: 'woman', age: '45-59', budget: 'comfort', pace: 'relaxed', interests: ['heritage', 'spiritual', 'food'], bio: 'Retired teacher. Interested in architecture and cooking classes.' },
  { name: 'Minh', country: 'Vietnam', languages: ['Vietnamese', 'English'], gender: 'man', age: '25-34', budget: 'mid', pace: 'balanced', interests: ['food', 'photo', 'heritage'], bio: 'Food blogger. I plan my days around lunch.' },
  { name: 'Olivia', country: 'United Kingdom', languages: ['English'], gender: 'woman', age: '25-34', budget: 'mid', pace: 'packed', interests: ['heritage', 'shopping', 'photo'], bio: 'Two weeks of leave and a long list. Early starts welcome.' },
  { name: 'Jonas', country: 'Sweden', languages: ['Swedish', 'English'], gender: 'man', age: '35-44', budget: 'comfort', pace: 'relaxed', interests: ['nature', 'quiet', 'spiritual'], bio: 'Here for slow mornings, good coffee and walks.' },
  { name: 'Giulia', country: 'Italy', languages: ['Italian', 'English'], gender: 'woman', age: '25-34', budget: 'mid', pace: 'balanced', interests: ['food', 'heritage', 'shopping'], bio: 'Architect. Stepwells and havelis are my thing.' },
  { name: 'Ethan', country: 'United States', languages: ['English', 'Spanish'], gender: 'man', age: '45-59', budget: 'comfort', pace: 'balanced', interests: ['heritage', 'photo', 'nature'], bio: 'Travelling with my camera. Glad to share a car for day trips.' },
  { name: 'Sara', country: 'Israel', languages: ['Hebrew', 'English'], gender: 'woman', age: '18-24', budget: 'budget', pace: 'packed', interests: ['adventure', 'spiritual', 'nature'], bio: 'After the army, three months on the road. Treks and festivals.' },
  { name: 'Kai', country: 'New Zealand', languages: ['English'], gender: 'nonbinary', age: '25-34', budget: 'budget', pace: 'relaxed', interests: ['quiet', 'nature', 'food'], bio: 'Musician, slow travel, always up for a sunset spot.' },
  { name: 'Ana', country: 'Brazil', languages: ['Portuguese', 'Spanish', 'English'], gender: 'woman', age: '35-44', budget: 'mid', pace: 'balanced', interests: ['food', 'spiritual', 'heritage'], bio: 'Chef on a spice trip. Markets and cooking classes.' },
  { name: 'Yuto', country: 'Japan', languages: ['Japanese'], gender: 'man', age: '25-34', budget: 'mid', pace: 'balanced', interests: ['heritage', 'photo'], bio: 'Little English, lots of enthusiasm. Translation apps ready.' },
];

/** A small deterministic random generator, so the same trip always gets the same demo travellers. */
function seeded(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function profileFor(p: Person, n: number, r: () => number): Profile {
  const idVerified = r() < 0.6;
  const count = Math.floor(r() * 24);
  return {
    id: 'demo-' + n + '-' + p.name.toLowerCase().replace(/[^a-z]/g, ''),
    name: p.name, country: p.country, languages: p.languages, ageRange: p.age, gender: p.gender, bio: p.bio,
    budget: p.budget, pace: p.pace, interests: p.interests,
    verified: { email: true, phone: idVerified || r() < 0.5, id: idVerified },
    rating: count ? { avg: Math.round((4.2 + r() * 0.8) * 10) / 10, count } : undefined,
    womenOnly: p.gender === 'woman' && r() < 0.25,
    visible: true,
    demo: true,
  };
}

/** About three demo travellers around each stop of the plan, a few with a second stop, plus two on the same
 *  route a month later (they should not match: proof that dates matter). */
export function demoTravellers(plan: PlanStop[], dests: string[]): Traveller[] {
  if (!plan.length) return [];
  const r = seeded(plan.map((s) => s.dest + s.from + s.to).join('|'));
  const out: Traveller[] = [];
  let n = 0;
  for (const stop of plan) {
    for (let k = 0; k < 3; k++) {
      const person = PEOPLE[(n + Math.floor(r() * 3)) % PEOPLE.length];
      const from = addDays(stop.from, Math.floor(r() * 7) - 3);
      const to = addDays(from, 1 + Math.floor(r() * 4));
      const trip: PlanStop[] = [{ dest: stop.dest, from, to }];
      if (r() < 0.7) {
        const others = dests.filter((d) => d !== stop.dest);
        const next = plan.find((s) => s.dest !== stop.dest && s.from >= stop.to && r() < 0.6)?.dest || others[Math.floor(r() * others.length)];
        trip.push({ dest: next, from: to, to: addDays(to, 2 + Math.floor(r() * 3)) });
      }
      out.push({ profile: profileFor(person, n, r), plan: trip });
      n++;
    }
  }
  for (let k = 0; k < 2; k++) {
    const person = PEOPLE[(n + 5) % PEOPLE.length];
    const later = plan.map((s) => ({ dest: s.dest, from: addDays(s.from, 35), to: addDays(s.to, 35) }));
    out.push({ profile: profileFor(person, n, r), plan: later });
    n++;
  }
  // The same person should not appear twice under different ids in one run.
  const seen = new Set<string>();
  return out.filter((t) => (seen.has(t.profile.name) ? false : (seen.add(t.profile.name), true)));
}

const pick = <T,>(xs: T[], r: () => number) => xs[Math.floor(r() * xs.length)];

/** What a demo traveller says back (clearly a simulation: these messages carry the demo flag). */
export function demoReply(kind: 'hello' | 'text' | 'route' | 'meetup' | 'group', ctx: { me: string; dest: string; days?: string; place?: string },
  seed: string): string {
  const r = seeded(seed);
  switch (kind) {
    case 'hello':
      return pick([
        `Hi ${ctx.me}! Yes, I'm in ${ctx.dest}${ctx.days ? ' ' + ctx.days : ''}. Would be great to explore together.`,
        `Hey ${ctx.me}, nice to meet you! I'd love company in ${ctx.dest}. What's on your list?`,
        `Hello! Happy to meet up in ${ctx.dest}. Shall we pick a place and a time?`,
      ], r);
    case 'route':
      return pick([`Nice route! We overlap in ${ctx.dest}. Want to plan a day there?`, `Thanks for sharing. ${ctx.dest} lines up for us both.`], r);
    case 'meetup':
      return pick([`Sounds good, see you at ${ctx.place}!`, `Perfect, ${ctx.place} works for me. I'll message when I'm close.`], r);
    case 'group':
      return pick([`Hi all! Anyone up for an early start tomorrow? Mornings are cooler for sightseeing.`, `Hello everyone, I can share a car for a day trip if anyone wants to split it.`], r);
    default:
      return pick(['Sounds great!', 'Good idea, count me in.', 'Let me check and get back to you.', 'Yes! What time suits you?'], r);
  }
}
