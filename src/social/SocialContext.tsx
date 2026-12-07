// The traveller-companion state: my profile, matches, conversations and messages.
// Until Ghumo has its server this runs in demo mode: demo travellers, and everything saved in this browser.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { destination, destinations } from '../data/catalog';
import { useStore } from '../app/store';
import { load, save } from '../lib/storage';
import { schedule } from '../lib/trip';
import { fmtDay } from '../lib/dates';
import { demoReply, demoTravellers } from './demo';
import { findMatches, monthsOf, planFromSchedule } from './match';
import { DEFAULT_FILTERS, type Conversation, type Filters, type Match, type Message, type MessageBody, type PlanStop,
  type Profile, type Report, type Traveller } from './types';

interface SocialState {
  me: Profile | null;
  filters: Filters;
  conversations: Conversation[];
  messages: Message[];
  people: Record<string, Profile>; // everyone I have talked to, kept even if the demo travellers change
  blocked: string[];
  reports: Report[];
  seeded: boolean; // the demo has sent its one example request
}

const EMPTY: SocialState = { me: null, filters: DEFAULT_FILTERS, conversations: [], messages: [], people: {}, blocked: [], reports: [], seeded: false };

function clean(raw: unknown): SocialState {
  if (!raw || typeof raw !== 'object') return EMPTY;
  const r = raw as Partial<SocialState>;
  return {
    me: r.me && typeof r.me === 'object' && typeof r.me.name === 'string' ? r.me : null,
    filters: { ...DEFAULT_FILTERS, ...(r.filters || {}) },
    conversations: Array.isArray(r.conversations) ? r.conversations : [],
    messages: Array.isArray(r.messages) ? r.messages.slice(-2000) : [],
    people: r.people && typeof r.people === 'object' ? r.people : {},
    blocked: Array.isArray(r.blocked) ? r.blocked : [],
    reports: Array.isArray(r.reports) ? r.reports : [],
    seeded: !!r.seeded,
  };
}

let seq = 0;
const uid = (p: string) => p + '-' + Date.now().toString(36) + (++seq).toString(36);
const nowIso = () => new Date().toISOString();
export const DEMO_DELAY = 1600;

export interface Social {
  mode: 'demo';
  me: Profile | null;
  saveProfile: (p: Profile) => void;
  plan: PlanStop[];
  travellers: Traveller[];
  filters: Filters;
  setFilters: (f: Filters) => void;
  matches: Match[];
  conversations: Conversation[];
  messages: (conv: string) => Message[];
  person: (id: string) => Profile | undefined;
  unread: (conv: string) => number;
  totalUnread: number;
  requestChat: (to: Traveller, text: string) => string;
  respond: (conv: string, accept: boolean) => void;
  send: (conv: string, body: MessageBody) => void;
  rsvp: (msg: string, answer: 'yes' | 'maybe' | 'no') => void;
  joinGroup: (dest: string, month: string) => string;
  markRead: (conv: string) => void;
  block: (user: string) => void;
  report: (user: string, reason: Report['reason'], note: string) => void;
  isBlocked: (user: string) => boolean;
  groupsForPlan: Array<{ dest: string; month: string; members: Traveller[] }>;
}

const SocialContext = createContext<Social | null>(null);

export function groupId(dest: string, month: string) {
  return 'group-' + dest + '-' + month;
}

export function SocialProvider({ children }: { children: ReactNode }) {
  const { trip } = useStore();
  const [state, setState] = useState<SocialState>(() => load('social', EMPTY, clean));
  useEffect(() => save('social', state), [state]);
  const timers = useRef<number[]>([]);
  useEffect(() => () => { timers.current.forEach((t) => clearTimeout(t)); }, []);
  const later = useCallback((fn: () => void, ms = DEMO_DELAY) => { timers.current.push(window.setTimeout(fn, ms)); }, []);

  const plan = useMemo(() => planFromSchedule(schedule(trip).stops), [trip]);
  const travellers = useMemo(() => demoTravellers(plan, destinations().map((d) => d.id)), [plan]);
  const blocked = useMemo(() => new Set(state.blocked), [state.blocked]);
  const name = useCallback((id: string) => destination(id)?.name || id, []);
  const matches = useMemo(() => (state.me ? findMatches({ profile: state.me, plan }, travellers, state.filters, name, blocked) : []),
    [state.me, plan, travellers, state.filters, name, blocked]);

  const groupsForPlan = useMemo(() => {
    const out: Array<{ dest: string; month: string; members: Traveller[] }> = [];
    for (const stop of plan) for (const month of monthsOf(stop)) {
      if (out.some((g) => g.dest === stop.dest && g.month === month)) continue;
      const members = travellers.filter((t) => !blocked.has(t.profile.id) && t.plan.some((p) => p.dest === stop.dest && monthsOf(p).includes(month)));
      out.push({ dest: stop.dest, month, members });
    }
    return out;
  }, [plan, travellers, blocked]);

  const push = useCallback((conv: string, from: string, body: MessageBody, demo = false) => {
    const msg: Message = { id: uid('m'), conv, from, at: nowIso(), body, demo };
    setState((s) => ({ ...s, messages: [...s.messages, msg] }));
    return msg;
  }, []);

  // The demo's one incoming request, so accepting and declining can be tried too.
  useEffect(() => {
    if (!state.me || state.seeded || !matches.length) return;
    const m = matches.find((x) => !state.conversations.some((c) => c.members.includes(x.traveller.profile.id)));
    if (!m) return;
    const p = m.traveller.profile, o = m.overlaps[0];
    const conv: Conversation = { id: uid('c'), kind: 'direct', title: p.name, members: [p.id], status: 'request', requestedBy: p.id,
      createdAt: nowIso(), lastRead: '' };
    const text = 'Hi ' + state.me.name + '! I saw we are both in ' + name(o.dest) + ' around ' + fmtDay(o.from) + '. Want to explore together?';
    setState((s) => ({ ...s, seeded: true, people: { ...s.people, [p.id]: p }, conversations: [conv, ...s.conversations],
      messages: [...s.messages, { id: uid('m'), conv: conv.id, from: p.id, at: nowIso(), body: { kind: 'text', text }, demo: true }] }));
  }, [state.me, state.seeded, state.conversations, matches, name]);

  const replyAs = useCallback((conv: Conversation, kind: Parameters<typeof demoReply>[0], extra: { place?: string } = {}) => {
    const p = state.people[conv.members[0]];
    if (!state.me) return;
    const m = matches.find((x) => x.traveller.profile.id === conv.members[0]);
    const o = m?.overlaps[0];
    const ctx = { me: state.me.name, dest: name(o?.dest || conv.dest || plan[0]?.dest || ''), days: o ? fmtDay(o.from) + '–' + fmtDay(o.to) : '', place: extra.place };
    const from = conv.kind === 'group' ? conv.members[Math.floor(Math.random() * conv.members.length)] : conv.members[0];
    // A little after any "accepted" notice, like a person typing.
    later(() => push(conv.id, from, { kind: 'text', text: demoReply(kind, ctx, conv.id + kind + (p?.name || '')) }, true), DEMO_DELAY + 900);
  }, [state.me, state.people, matches, name, plan, later, push]);

  const value = useMemo<Social>(() => ({
    mode: 'demo',
    me: state.me,
    saveProfile: (p) => setState((s) => ({ ...s, me: p })),
    plan,
    travellers,
    filters: state.filters,
    setFilters: (f) => setState((s) => ({ ...s, filters: f })),
    matches,
    conversations: state.conversations.filter((c) => !c.members.some((m) => blocked.has(m)) && c.status !== 'declined'),
    messages: (conv) => state.messages.filter((m) => m.conv === conv),
    person: (id) => state.people[id] || travellers.find((t) => t.profile.id === id)?.profile || (state.me && state.me.id === id ? state.me : undefined),
    unread: (conv) => {
      const c = state.conversations.find((x) => x.id === conv);
      return c ? state.messages.filter((m) => m.conv === conv && m.from !== state.me?.id && m.at > c.lastRead).length : 0;
    },
    totalUnread: state.conversations.filter((c) => c.status !== 'declined' && !c.members.some((m) => blocked.has(m)))
      .reduce((n, c) => n + state.messages.filter((m) => m.conv === c.id && m.from !== state.me?.id && m.at > c.lastRead).length, 0),
    requestChat: (to, text) => {
      const existing = state.conversations.find((c) => c.kind === 'direct' && c.members[0] === to.profile.id);
      if (existing) return existing.id;
      const conv: Conversation = { id: uid('c'), kind: 'direct', title: to.profile.name, members: [to.profile.id], status: 'request',
        requestedBy: state.me!.id, createdAt: nowIso(), lastRead: nowIso() };
      setState((s) => ({ ...s, people: { ...s.people, [to.profile.id]: to.profile }, conversations: [conv, ...s.conversations] }));
      push(conv.id, state.me!.id, { kind: 'text', text });
      // Demo: the other traveller accepts and answers.
      later(() => {
        setState((s) => ({ ...s, conversations: s.conversations.map((c) => (c.id === conv.id ? { ...c, status: 'active' } : c)) }));
        push(conv.id, 'system', { kind: 'system', text: to.profile.name + ' accepted your request.' });
      });
      replyAs({ ...conv, status: 'active' }, 'hello');
      return conv.id;
    },
    respond: (conv, accept) => {
      setState((s) => ({ ...s, conversations: s.conversations.map((c) => (c.id === conv ? { ...c, status: accept ? 'active' : 'declined' } : c)) }));
      if (accept) push(conv, 'system', { kind: 'system', text: 'You accepted. You can chat now.' });
    },
    send: (conv, body) => {
      const c = state.conversations.find((x) => x.id === conv);
      if (!c || !state.me || c.status !== 'active') return;
      push(conv, state.me.id, body);
      if (body.kind === 'meetup') {
        later(() => setState((s) => ({ ...s, messages: s.messages.map((m) => (m.conv === conv && m.body.kind === 'meetup' && m.from === s.me?.id
          ? { ...m, body: { kind: 'meetup', meetup: { ...m.body.meetup, rsvp: { ...m.body.meetup.rsvp, [c.members[0]]: 'yes' } } } } : m)) })));
        replyAs(c, 'meetup', { place: body.meetup.placeName });
      } else if (body.kind === 'route') replyAs(c, 'route');
      else replyAs(c, c.kind === 'group' ? 'group' : 'text');
    },
    rsvp: (msg, answer) => setState((s) => ({ ...s, messages: s.messages.map((m) => (m.id === msg && m.body.kind === 'meetup' && s.me
      ? { ...m, body: { kind: 'meetup', meetup: { ...m.body.meetup, rsvp: { ...m.body.meetup.rsvp, [s.me.id]: answer } } } } : m)) })),
    joinGroup: (dest, month) => {
      const id = groupId(dest, month);
      if (state.conversations.some((c) => c.id === id)) return id;
      const g = groupsForPlan.find((x) => x.dest === dest && x.month === month);
      const members = (g ? g.members : []).map((t) => t.profile);
      const [y, mo] = month.split('-');
      const title = name(dest) + ' travellers · ' + new Date(Date.UTC(+y, +mo - 1, 1)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
      const conv: Conversation = { id, kind: 'group', title, members: members.map((p) => p.id), status: 'active', dest, month,
        createdAt: nowIso(), lastRead: nowIso() };
      setState((s) => ({ ...s, people: { ...s.people, ...Object.fromEntries(members.map((p) => [p.id, p])) }, conversations: [conv, ...s.conversations] }));
      push(id, 'system', { kind: 'system', text: 'You joined. ' + members.length + ' other travellers are in ' + name(dest) + ' this month. Be kind, and meet in public places.' });
      if (members.length) replyAs(conv, 'group');
      return id;
    },
    markRead: (conv) => setState((s) => ({ ...s, conversations: s.conversations.map((c) => (c.id === conv ? { ...c, lastRead: nowIso() } : c)) })),
    block: (user) => setState((s) => ({ ...s, blocked: [...new Set([...s.blocked, user])] })),
    report: (user, reason, note) => setState((s) => ({ ...s, reports: [...s.reports, { user, reason, note: note.slice(0, 500), at: nowIso() }] })),
    isBlocked: (user) => blocked.has(user),
    groupsForPlan,
  }), [state, plan, travellers, matches, blocked, groupsForPlan, push, later, replyAs, name]);

  return <SocialContext.Provider value={value}>{children}</SocialContext.Provider>;
}

export function useSocial(): Social {
  const s = useContext(SocialContext);
  if (!s) throw new Error('useSocial outside SocialProvider');
  return s;
}

