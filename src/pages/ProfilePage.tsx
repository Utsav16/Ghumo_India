// My traveller profile: what other travellers see before they say hello.
import { useState, type FormEvent } from 'react';
import { useStore } from '../app/store';
import { useToast } from '../app/toasts';
import { go } from '../app/router';
import { useSocial } from '../social/SocialContext';
import { AGE_RANGES, type AgeRange, type Gender, type Profile } from '../social/types';
import { Icon } from '../components/Icon';
import { INTERESTS, LANGUAGES } from '../components/People';
import { AccountCard } from '../components/AccountCard';

export function ProfilePage() {
  const { me, saveProfile, mode } = useSocial();
  const { prefs, setPrefs } = useStore();
  const toast = useToast();
  const [p, setP] = useState<Profile>(() => me || {
    id: 'me-' + Date.now().toString(36), name: '', country: '', languages: ['English'], ageRange: '25-34', gender: 'undisclosed', bio: '',
    budget: prefs.budget, pace: prefs.pace, interests: prefs.interests.length ? prefs.interests : ['heritage'],
    verified: { email: false, phone: false, id: false }, womenOnly: false, visible: true,
  });
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((x) => ({ ...x, [k]: v }));
  const toggle = (k: 'languages' | 'interests', v: string) => set(k, p[k].includes(v) ? p[k].filter((x) => x !== v) : [...p[k], v]);
  const ready = p.name.trim().length > 0 && p.country.trim().length > 0 && p.languages.length > 0;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    const clean = { ...p, name: p.name.trim().slice(0, 40), country: p.country.trim().slice(0, 60), bio: p.bio.trim().slice(0, 300),
      womenOnly: p.gender === 'woman' && p.womenOnly };
    saveProfile(clean);
    setPrefs({ ...prefs, budget: clean.budget, pace: clean.pace, interests: clean.interests });
    toast('Profile saved.');
    go('#/people');
  };

  return (
    <div className="page profile-page">
      <form className="panel" onSubmit={submit} aria-labelledby="profile-h">
        <h1 id="profile-h" className="page-title"><Icon name="users" />{me ? 'Your traveller profile' : 'Create your traveller profile'}</h1>
        <p className="muted">Other travellers see this before they say hello: your first name, country, languages, age range, travel style and the
          cities and dates of your trip. Never where you stay.</p>

        <div className="form-grid">
          <label className="field"><span className="legend">First name</span>
            <input id="pf-name" value={p.name} maxLength={40} autoComplete="given-name" onChange={(e) => set('name', e.target.value)} required /></label>
          <label className="field"><span className="legend">Country</span>
            <input id="pf-country" value={p.country} maxLength={60} autoComplete="country-name" onChange={(e) => set('country', e.target.value)} required /></label>
          <label className="field"><span className="legend">Age range</span>
            <select id="pf-age" value={p.ageRange} onChange={(e) => set('ageRange', e.target.value as AgeRange)}>
              {AGE_RANGES.map((a) => <option key={a} value={a}>{a}</option>)}
            </select></label>
          <label className="field"><span className="legend">Gender (optional)</span>
            <select id="pf-gender" value={p.gender} onChange={(e) => set('gender', e.target.value as Gender)}>
              <option value="undisclosed">Prefer not to say</option><option value="woman">Woman</option><option value="man">Man</option><option value="nonbinary">Non-binary</option>
            </select></label>
        </div>

        <fieldset><legend>Languages you speak</legend>
          <div className="opts">
            {LANGUAGES.map((l) => (
              <label className="opt" key={l}><input type="checkbox" checked={p.languages.includes(l)} onChange={() => toggle('languages', l)} /><span>{l}</span></label>
            ))}
          </div>
        </fieldset>
        <fieldset><legend>You enjoy</legend>
          <div className="opts">
            {INTERESTS.map(([v, l]) => (
              <label className="opt" key={v}><input type="checkbox" checked={p.interests.includes(v)} onChange={() => toggle('interests', v)} /><span>{l}</span></label>
            ))}
          </div>
        </fieldset>
        <div className="form-grid">
          <fieldset><legend>Budget</legend>
            <div className="opts" role="radiogroup">
              {([['budget', 'Budget'], ['mid', 'Mid-range'], ['comfort', 'Comfort']] as const).map(([v, l]) => (
                <label className="opt" key={v}><input type="radio" name="pf-budget" checked={p.budget === v} onChange={() => set('budget', v)} /><span>{l}</span></label>
              ))}
            </div></fieldset>
          <fieldset><legend>Pace</legend>
            <div className="opts" role="radiogroup">
              {([['relaxed', 'Relaxed'], ['balanced', 'Balanced'], ['packed', 'Packed']] as const).map(([v, l]) => (
                <label className="opt" key={v}><input type="radio" name="pf-pace" checked={p.pace === v} onChange={() => set('pace', v)} /><span>{l}</span></label>
              ))}
            </div></fieldset>
        </div>
        <label className="field"><span className="legend">About you (optional)</span>
          <textarea id="pf-bio" value={p.bio} maxLength={300} rows={3} placeholder="What kind of trip are you on? What would you like to do together?"
            onChange={(e) => set('bio', e.target.value)} /></label>

        <fieldset><legend>Privacy and safety</legend>
          <label className="switch"><input type="checkbox" checked={p.visible} onChange={(e) => set('visible', e.target.checked)} />
            <span>Show me to travellers who will be in the same places on the same dates</span></label>
          {p.gender === 'woman' && (
            <label className="switch"><input type="checkbox" checked={p.womenOnly} onChange={(e) => set('womenOnly', e.target.checked)} />
              <span>Only women can send me requests</span></label>
          )}
        </fieldset>

        <div className="verify">
          <h2><Icon name="shield" />Verification</h2>
          <p className="muted">Verified travellers rank higher and are easier to trust. Email, phone and ID checks need Ghumo India's server{mode === 'demo' ? ', which is not connected yet' : ''}.</p>
          <div className="verify-row">
            <button type="button" className="btn btn-sm" disabled><Icon name="check" />Verify email</button>
            <button type="button" className="btn btn-sm" disabled><Icon name="phone" />Verify phone</button>
            <button type="button" className="btn btn-sm" disabled><Icon name="badge" />Verify ID</button>
          </div>
        </div>

        <button type="submit" className="btn btn-primary btn-block" disabled={!ready}><Icon name="check" />Save profile</button>
      </form>
      <AccountCard />
    </div>
  );
}
