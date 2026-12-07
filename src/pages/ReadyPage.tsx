// "Get ready": everything to sort out before flying to India, in the order it has to happen, each fact with its source.
// Checked on 5 Dec 2026 (see src/data/advice.ts for the sources).
import type { ReactNode } from 'react';
import { useStore } from '../app/store';
import { CHECKED, HEALTH, LAWS, LGBTQ, MONEY, PHONE, RESPECT, ROADS, S, WOMEN, DAILY, type Src } from '../data/advice';
import { AIR_SUVIDHA_URL, EARRIVAL_URL, EVISA_URL, GOVUK_INDIA } from '../lib/checklist';
import { entryAdvice, PASSPORTS, type PassportKind } from '../lib/advice';
import { useReveal } from '../lib/motion';
import { Icon, type IconName } from '../components/Icon';
import { SourceLinks, TipList } from '../components/Advice';
import { PageHero } from '../components/PageHero';

interface TickDef { id: string; label: string }

function Topic({ id, n, icon, title, children, sources, ticks }: {
  id: string; n: number; icon: IconName; title: string; children: ReactNode; sources?: Src[]; ticks?: TickDef[];
}) {
  const { checks, setCheck } = useStore();
  return (
    <section className="panel topic" id={'ready-' + id} aria-labelledby={'ready-' + id + '-h'} data-reveal>
      <h2 id={'ready-' + id + '-h'}><span className="topic-n" aria-hidden="true">{n}</span><Icon name={icon} />{title}</h2>
      <div className="topic-body">{children}</div>
      <div className="topic-foot">
        <span className="fine">{sources && sources.length ? <>Sources<SourceLinks src={sources} />. </> : null}Checked {CHECKED}.</span>
        {ticks && ticks.map((t) => (
          <label className="switch tick" key={t.id} data-tick={t.id}>
            <input type="checkbox" checked={!!checks[t.id]} onChange={(e) => setCheck(t.id, e.target.checked)} />
            <span>{t.label}</span>
          </label>
        ))}
      </div>
    </section>
  );
}

const TOC: Array<[string, string]> = [
  ['entry', 'Can I go?'], ['visa', 'e-Visa'], ['land', 'Before you land'], ['trains', 'Trains'], ['money', 'Money'], ['phone', 'Phone'],
  ['health', 'Health'], ['laws', 'Laws'], ['customs', 'Customs'], ['moving', 'Getting around'], ['women', 'Women'], ['daily', 'Everyday'],
];

export function ReadyPage() {
  const { prefs, setPrefs, setCheck } = useStore();
  const root = useReveal<HTMLDivElement>();
  const entry = entryAdvice(prefs.passport);
  const jump = (id: string) => document.getElementById('ready-' + id)?.scrollIntoView({ block: 'start' });

  return (
    <div className="page ready" ref={root}>
      <PageHero dest="delhi" kicker="Get ready" icon="badge" title="Before you fly to India">
        <p>What to sort out, in the order it has to happen. Rules depend on your nationality, so also check your own government's travel advice
          and the official Indian sites linked below.</p>
        <nav className="toc" aria-label="On this page">
          {TOC.map(([id, label], i) => <button type="button" key={id} className="chip toc-chip" onClick={() => jump(id)}><span>{i + 1}</span>{label}</button>)}
        </nav>
      </PageHero>

      <Topic id="entry" n={1} icon="globe" title="Can I go? Check your passport and visa type" sources={[S.evisa, S.fcdoEntry]}
        ticks={[{ id: 'passport', label: 'My passport is valid and has 2 blank pages' }]}>
        <label className="field entry-pick">
          <span className="legend">Which passport will you travel on?</span>
          <select id="passport-kind" value={prefs.passport} onChange={(e) => { setPrefs({ ...prefs, passport: e.target.value as PassportKind }); setCheck('entry', !!e.target.value); }}>
            <option value="">Choose…</option>
            {PASSPORTS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </label>
        {entry && (
          <div className={'entry-result note-' + entry.tone} id="entry-result" aria-live="polite">
            <strong>{entry.title}</strong>
            <p>{entry.text}<SourceLinks src={entry.src} /></p>
          </div>
        )}
        <ul className="tip-list">
          <li>Your passport must be <strong>valid for at least 6 months</strong> after you arrive, with <strong>2 blank pages</strong>.<SourceLinks src={[S.fcdoEntry]} /></li>
          <li>Going beyond Ghumo India's destinations? Some areas (much of the north-east, the Andaman Islands, parts of the Himalaya) need a special permit as well.</li>
        </ul>
      </Topic>

      <Topic id="visa" n={2} icon="badge" title="Apply for your e-Visa" sources={[S.evisa, S.fcdoEntry]} ticks={[{ id: 'visa', label: 'I have my e-Visa' }]}>
        <ul className="tip-list">
          <li><strong>Book your flights first:</strong> the application asks when and where you arrive.</li>
          <li>e-Tourist visas last 30 days, 1 year or 5 years (the longer ones allow up to 180 days in India per calendar year).</li>
          <li><strong>Apply at least 4 days before you arrive</strong>, and no earlier than 120 days before. The fee is not refunded.</li>
          <li>Travel only when the status shows <strong>“GRANTED”</strong>, and carry a copy. Your fingerprints and photo are taken when you arrive.</li>
          <li>Use only the official site: “fast-track” sites charge extra. The e-Visa is <strong>not valid for protected or restricted areas</strong>.</li>
        </ul>
        <a className="btn btn-sm btn-primary" href={EVISA_URL} target="_blank" rel="noopener noreferrer"><Icon name="globe" />Official e-Visa site</a>
      </Topic>

      <Topic id="land" n={3} icon="plane" title="In the last 3 days: two online forms" sources={[S.fcdoEntry, S.evisa, S.airSuvidha]}>
        <ul className="tip-list">
          <li><strong>e-Arrival card:</strong> fill it in online in the <strong>72 hours before you land</strong>. It is not a visa.</li>
          <li><strong>Air Suvidha health declaration:</strong> mandatory for all international passengers, <strong>up to 24 hours before arrival</strong>. Use only the official site.</li>
          <li>Declare more than US$5,000 in cash at customs. Vapes are banned; satellite phones and GPS devices need a licence.<SourceLinks src={[S.fcdoSafety]} /></li>
        </ul>
        <div className="hero-actions">
          <a className="btn btn-sm" href={EARRIVAL_URL} target="_blank" rel="noopener noreferrer"><Icon name="globe" />Official e-Arrival card</a>
          <a className="btn btn-sm" href={AIR_SUVIDHA_URL} target="_blank" rel="noopener noreferrer"><Icon name="globe" />Official Air Suvidha</a>
          <a className="btn btn-sm btn-primary" href="#/arrive"><Icon name="plane" />Plan your arrival</a>
        </div>
      </Topic>

      <Topic id="trains" n={4} icon="train" title="Trains as a foreign visitor" sources={[S.seat61]}>
        <ul className="tip-list">
          <li><strong>Bookings open 60 days ahead</strong> for most long-distance trains, and popular trains sell out.</li>
          <li><strong>Foreign Tourist (FT) quota:</strong> a few seats kept for foreign visitors on about 200 trains a day. They cost a little more, and you can book them online.</li>
          <li><strong>Last-minute Tatkal tickets online need an Aadhaar number</strong> (since 1 July 2025), which rules out most visitors.</li>
          <li>Registering on IRCTC with a foreign mobile costs ₹122, and the code sometimes does not arrive: try between 11:30 and 17:30 Indian time.</li>
          <li>Or book at an International Tourist Bureau: at New Delhi station it is one flight up, above platform 1 (ignore anyone who says it is closed). In Mumbai, counter 4 at CSMT.</li>
          <li>12go accepts foreign cards; Cleartrip and MakeMyTrip do not work for overseas visitors.</li>
        </ul>
      </Topic>

      <Topic id="money" n={5} icon="ticket" title="Money" sources={[S.india, S.fcdoEntry]} ticks={[{ id: 'money', label: 'Cards and some cash sorted' }]}>
        <TipList tips={[...MONEY, { text: 'You cannot bring Indian rupees in freely; change money or use ATMs after you arrive.', src: [S.fcdoEntry] }]} />
      </Topic>

      <Topic id="phone" n={6} icon="phone" title="Phone and internet" sources={[S.india]} ticks={[{ id: 'phone', label: 'I know how I will get online' }]}>
        <TipList tips={PHONE} />
      </Topic>

      <Topic id="health" n={7} icon="hospital" title="Health and insurance" sources={[S.cdc, S.who, S.india]}
        ticks={[{ id: 'health', label: 'Seen a doctor about vaccines' }, { id: 'insurance', label: 'I have travel insurance' }]}>
        <TipList tips={HEALTH} />
        <p className="muted">Check “When to go” for each city: northern summers are very hot, the monsoon brings heavy rain, and Delhi's air is worst from December to February.</p>
        <a className="btn btn-sm" href={GOVUK_INDIA + '/health'} target="_blank" rel="noopener noreferrer"><Icon name="globe" />GOV.UK health advice</a>
      </Topic>

      <Topic id="laws" n={8} icon="shield" title="Laws and local rules" sources={[S.india, S.fcdoSafety]}>
        <TipList tips={LAWS} />
      </Topic>

      <Topic id="customs" n={9} icon="temple" title="Respect local customs" sources={[S.india]}>
        <TipList tips={RESPECT} />
      </Topic>

      <Topic id="moving" n={10} icon="car" title="Getting around safely" sources={[S.fcdoSafety, S.india]}>
        <TipList tips={[...ROADS, { text: 'App cabs (Uber, Ola) work in most big cities, but not in Goa, where they are banned.', src: [S.goa] }]} />
        <a className="btn btn-sm" href="#/safety"><Icon name="shield" />Scams to know, and help</a>
      </Topic>

      <Topic id="women" n={11} icon="users" title="Women and LGBTQ+ travellers" sources={[S.fcdoSafety]}>
        <TipList tips={[...WOMEN, ...LGBTQ]} />
      </Topic>

      <Topic id="daily" n={12} icon="info" title="Everyday things">
        <TipList tips={DAILY} />
      </Topic>

      <section className="panel next-step" data-reveal>
        <h2><Icon name="india" />Next: choose where and when</h2>
        <p className="muted">See which places are at their best in your month, then build your route.</p>
        <div className="hero-actions">
          <a className="btn btn-primary" href="#/india"><Icon name="plane" />Fly over India</a>
          <a className="btn" href="#/trip"><Icon name="route" />Build my route</a>
        </div>
      </section>
    </div>
  );
}
