// Signing in, and what happens to your data. Shown only when this build has a backend.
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

export function AccountCard() {
  const auth = useAuth();
  const sync = useSync();
  if (!BACKEND) return null;
  if (!auth.available) {
    return <p className="fine account-note">To keep your trip on all your devices, open Ghumo India on its website and sign in.</p>;
  }
  if (!auth.ready) return null;

  if (!auth.user) {
    return (
      <section className="panel account" aria-labelledby="account-h">
        <h2 id="account-h"><Icon name="heart" />Keep your trip on every device</h2>
        <p className="muted">Sign in with Google to keep your trip, travel style, checklist and saved places in your account.
          Without signing in, they stay in this browser only.</p>
        <button type="button" className="btn btn-primary" id="sign-in" onClick={auth.signIn}>Sign in with Google</button>
        {auth.error && <p className="warn" role="alert">{auth.error}</p>}
        <p className="fine">Only you can see your trip and saved places. Ghumo India gets your email address from Google, and nothing else.</p>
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
    </section>
  );
}
