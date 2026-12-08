// Your account: a button in the header on every page, and a card with sign-in, the sync status and the one question a
// first sign-in can ask. Shown only when this build has a backend. With Google, signing up and signing in are the same
// step: the first time creates your account.
import { useState } from 'react';
import { BACKEND } from '../backend/config';
import { useAuth } from '../backend/auth';
import { useSync, type SyncStatus } from '../backend/sync';
import type { Trip } from '../lib/trip';
import { destination } from '../data/catalog';
import { Icon } from './Icon';

const STATUS: Record<SyncStatus, string> = {
  off: '',
  loading: 'Loading your account…',
  saving: 'Saving…',
  saved: 'Your trip and saved places are in your account.',
  offline: 'Offline: your changes are kept here and will be sent when you are back online.',
};

const route = (t: Trip) => t.stops.length
  ? t.stops.map((s) => (destination(s.dest)?.name || s.dest) + ' ' + s.nights + 'n').join(' → ')
  : 'no stops yet';

/** In the header: "Sign in" when signed out, your initial when signed in. */
export function AccountButton({ current }: { current: boolean }) {
  const auth = useAuth();
  if (!BACKEND) return null;
  const me = auth.user;
  return (
    <a className={'top-account' + (me ? ' is-in' : '')} href="#/account" id="top-account" aria-current={current ? 'page' : undefined}
      aria-label={me ? 'Your account (' + me.email + ')' : 'Sign in or create an account'}>
      {me ? <span className="avatar" aria-hidden="true">{(me.email[0] || '?').toUpperCase()}</span> : <><Icon name="user" /><span>Sign in</span></>}
    </a>
  );
}

/** Two steps, so it can't happen by accident. */
function DeleteAccount() {
  const auth = useAuth();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!asking) return <button type="button" className="link-btn account-delete" id="delete-account" onClick={() => setAsking(true)}>Delete my account</button>;
  return (
    <div className="account-conflict" role="group" aria-label="Delete your account">
      <p><strong>Delete your account for good?</strong> This removes your account, your trip, travel style, checklist and saved places from
        Ghumo India's database straight away, and clears this browser's copy. It can't be undone.</p>
      <div className="account-choices">
        <button type="button" className="btn btn-danger" id="delete-confirm" disabled={busy}
          onClick={async () => { setBusy(true); const e = await auth.deleteAccount(); if (e) { setError(e); setBusy(false); } }}>
          {busy ? 'Deleting…' : 'Yes, delete everything'}</button>
        <button type="button" className="btn" onClick={() => setAsking(false)}>Keep my account</button>
      </div>
      {error && <p className="warn" role="alert">{error}</p>}
    </div>
  );
}

export function AccountCard({ title = 'Keep your trip on every device' }: { title?: string }) {
  const auth = useAuth();
  const sync = useSync();
  if (!BACKEND) return null;
  if (!auth.available) {
    return (
      <section className="panel account" aria-labelledby="account-h">
        <h2 id="account-h"><Icon name="user" />{title}</h2>
        <p className="muted">Signing in works on the Ghumo India website, not from a file saved on your computer.</p>
        <a className="btn btn-primary" href="https://utsav16.github.io/Ghumo_India/#/account">Open the website</a>
      </section>
    );
  }
  if (!auth.ready) return null;

  if (!auth.user) {
    return (
      <section className="panel account" aria-labelledby="account-h">
        <h2 id="account-h"><Icon name="user" />{title}</h2>
        <p className="muted">Sign in to keep your trip, travel style, booking checklist and saved places in your account, and see them on any
          phone or computer. Without an account they stay in this browser only.</p>
        <button type="button" className="btn btn-primary" id="sign-in" onClick={auth.signIn}>Continue with Google</button>
        <p className="fine"><strong>New here?</strong> This creates your free account. <strong>Already have one?</strong> The same button signs
          you in. Only you can see your trip and saved places; Ghumo India gets your email address from Google, and nothing else.
          {' '}<a href="privacy.html">Privacy</a></p>
        {auth.error && <p className="warn" role="alert">{auth.error}</p>}
      </section>
    );
  }

  return (
    <section className="panel account is-in" aria-labelledby="account-h">
      <h2 id="account-h"><Icon name="check" />Signed in</h2>
      <p className="account-who">{auth.user.email}</p>
      <p className="muted" aria-live="polite" id="sync-status">{STATUS[sync.status]}</p>
      {sync.conflict && (
        <div className="account-conflict" role="group" aria-label="Which trip to keep">
          <p>Your account already has a different trip. Which one should Ghumo India keep?</p>
          <div className="account-choices">
            <button type="button" className="btn" onClick={() => sync.resolve('account')}>
              <span><strong>The one in your account</strong><span className="fine">{route(sync.conflict.account)}</span></span></button>
            <button type="button" className="btn" onClick={() => sync.resolve('browser')}>
              <span><strong>The one in this browser</strong><span className="fine">{route(sync.conflict.browser)}</span></span></button>
          </div>
        </div>
      )}
      <button type="button" className="btn btn-sm" id="sign-out" onClick={auth.signOut}>Sign out</button>
      {auth.error && <p className="warn" role="alert">{auth.error}</p>}
      <DeleteAccount />
    </section>
  );
}
