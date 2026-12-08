// #/account: sign in or create an account, what is kept in it, and your trip plan to download.
import { useStore } from '../app/store';
import { AccountCard } from '../components/AccountCard';
import { Icon } from '../components/Icon';
import { BACKEND } from '../backend/config';
import { useAuth } from '../backend/auth';
import { tripReady } from './TripDocPage';

export function AccountPage() {
  const { trip } = useStore();
  const { user } = useAuth();
  return (
    <div className="page account-page">
      <header className="page-hero">
        <p className="kicker">Your account</p>
        <h1 className="page-title">{user ? 'Your Ghumo India account' : 'Sign in or create your account'}</h1>
        <p className="muted">Free, with your email or your Google account. Your trip, travel style, booking checklist and saved places then follow
          you to any phone or computer.</p>
      </header>
      {BACKEND ? <AccountCard title={user ? 'Signed in' : 'Sign in or sign up'} />
        : <section className="panel"><p className="muted">Accounts are not switched on in this copy of Ghumo India.</p></section>}
      <section className="panel account-what" aria-labelledby="what-h">
        <h2 id="what-h"><Icon name="shield" />What your account keeps, and who sees it</h2>
        <ul>
          <li><strong>Your trip:</strong> the cities, nights and start date. Only you can see it.</li>
          <li><strong>Your travel style and booking checklist ticks.</strong> Only you.</li>
          <li><strong>Places you saved.</strong> Only you.</li>
          <li><strong>Your name and email</strong> (with Google, also your profile picture link): used to sign you in. Never your password, contacts or files.</li>
        </ul>
        <p className="fine">The full details, including the AI planner, are in the <a href="privacy.html">privacy policy</a>. You can delete your account,
          and everything in it, at any time here.</p>
      </section>
      <section className="panel" aria-labelledby="doc-h">
        <h2 id="doc-h"><Icon name="download" />Your trip plan</h2>
        {tripReady(trip)
          ? <><p className="muted">The whole trip on one page: the route, every day, bookings in order, what to know, and emergency numbers.</p>
            <a className="btn btn-primary" href="#/trip/plan" id="account-doc"><Icon name="download" />Download my trip</a></>
          : <><p className="muted">Add a start date and at least one stop to your trip, and you can download the complete plan.</p>
            <a className="btn" href="#/trip"><Icon name="route" />Build my trip</a></>}
      </section>
    </div>
  );
}
