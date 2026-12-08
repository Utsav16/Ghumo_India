// App shell: top bar, tabs (bottom on phones, side rail on wide screens), the page, and place details on top.
import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { destination, loadIndex } from '../data/catalog';
import type { DataIndex } from '../data/types';
import { StoreProvider, useStore } from './store';
import { ToastProvider } from './toasts';
import { NavContext, type Nav } from './nav';
import { go, useLoc, withPlace, type Page } from './router';
import { Icon, type IconName } from '../components/Icon';
import { HomePage } from '../pages/HomePage';
import { DestinationPage } from '../pages/DestinationPage';
import { PlaceSheet } from '../pages/PlaceSheet';
import { TripPage } from '../pages/TripPage';
import { SafetyPage } from '../pages/SafetyPage';
import { PeoplePage } from '../pages/PeoplePage';
import { IndiaPage } from '../pages/IndiaPage';
import { ProfilePage } from '../pages/ProfilePage';
import { ChatsPage } from '../pages/ChatsPage';
import { ChatPage } from '../pages/ChatPage';
import { StartPage } from '../pages/StartPage';
import { ReadyPage } from '../pages/ReadyPage';
import { BookPage } from '../pages/BookPage';
import { ArrivePage } from '../pages/ArrivePage';
import { FoodPage } from '../pages/FoodPage';
import { TourPage, ToursPage } from '../pages/ToursPage';
import { TripDocPage } from '../pages/TripDocPage';
import { AccountPage } from '../pages/AccountPage';
import { AccountButton } from '../components/AccountCard';
import { AuthDialog } from '../components/AuthDialog';
import { SocialProvider, useSocial } from '../social/SocialContext';
import { AuthProvider } from '../backend/auth';
import { SyncProvider } from '../backend/sync';
import { Scene } from '../components/Scene';

type TabId = 'discover' | 'india' | 'food' | 'tours' | 'trip' | 'people' | 'chats' | 'safety';
// Across the top on wide screens; a floating dock on phones (where "wide" tabs are left to the pages that link to them).
const TABS: Array<{ id: TabId; label: string; icon: IconName; href: string; wide?: boolean }> = [
  { id: 'discover', label: 'Explore', icon: 'compass', href: '#/' },
  { id: 'india', label: 'India', icon: 'india', href: '#/india' },
  { id: 'food', label: 'Food', icon: 'food', href: '#/food' },
  { id: 'tours', label: 'Tours', icon: 'globe', href: '#/tours', wide: true },
  { id: 'trip', label: 'Plan', icon: 'route', href: '#/trip' },
  { id: 'people', label: 'People', icon: 'users', href: '#/people' },
  { id: 'chats', label: 'Chats', icon: 'nav', href: '#/chats' },
  { id: 'safety', label: 'Safety', icon: 'shield', href: '#/safety' },
];

function tabOf(p: Page): TabId | null {
  switch (p.name) {
    case 'trip': case 'book': case 'tripdoc': return 'trip';
    case 'tours': case 'tour': return 'tours';
    case 'food': return 'food';
    case 'india': return 'india';
    case 'people': case 'profile': return 'people';
    case 'chats': case 'chat': return 'chats';
    case 'safety': case 'arrive': return 'safety';
    case 'start': case 'ready': case 'account': return null; // reached from the top bar, not a section
    default: return 'discover';
  }
}

class Boundary extends Component<{ children: ReactNode }, { error: string }> {
  state = { error: '' };
  static getDerivedStateFromError(e: Error) {
    return { error: e.message || 'Unknown error' };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="page"><div className="panel"><h2>Something went wrong</h2><p className="muted">{this.state.error}</p>
          <button type="button" className="btn" onClick={() => location.reload()}>Reload</button></div></div>
      );
    }
    return this.props.children;
  }
}

function NotFound() {
  return <div className="page"><div className="panel"><h2>Not found</h2><p className="muted">That destination is not in Ghumo India yet.</p>
    <a className="btn" href="#/"><Icon name="back" />All destinations</a></div></div>;
}

const TITLES: Partial<Record<Page['name'], string>> = {
  start: 'Start here', ready: 'Get ready', book: 'Book your trip', arrive: 'Arrive safely', food: 'Food', tours: 'Complete India tours', tour: 'India tour', trip: 'My trip', tripdoc: 'Your trip plan', account: 'Your account', india: 'India at a glance', people: 'Travel together', profile: 'Your profile', chats: 'Chats', chat: 'Chat', safety: 'Safety',
};

function Shell() {
  const loc = useLoc();
  const { trip } = useStore();
  const { totalUnread } = useSocial();
  const pushed = useRef(false);
  useEffect(() => { if (!loc.place) pushed.current = false; }, [loc.place]);

  const nav = useMemo<Nav>(() => ({
    openPlace: (dest, id, opts) => {
      if (!opts || !opts.replace) pushed.current = true;
      go(withPlace(loc.base, dest, id), !!(opts && opts.replace));
    },
    closePlace: () => {
      if (pushed.current) { pushed.current = false; history.back(); }
      else go(loc.base, true);
    },
  }), [loc.base]);

  const page = loc.page;
  const dest = page.name === 'dest' ? destination(page.dest) : undefined;
  const tab = tabOf(page);
  useEffect(() => {
    const where = page.name === 'dest' ? (dest ? dest.name : 'Not found') : TITLES[page.name] || 'Plan your India trip';
    document.title = (totalUnread ? '(' + totalUnread + ') ' : '') + where + ' · Ghumo India';
  }, [page, dest, totalUnread]);
  // Which page this is, ignoring list/map mode: switching mode keeps the page (and its filters) as it is.
  const pageKey = page.name === 'dest' ? 'dest:' + page.dest : page.name === 'chat' ? 'chat:' + page.id : page.name === 'food' ? 'food:' + (page.dest || '')
    : page.name === 'tour' ? 'tour:' + page.id : page.name;
  useEffect(() => { document.querySelector('.view')?.scrollTo(0, 0); }, [pageKey]);

  let body: ReactNode;
  if (page.name === 'dest') body = dest ? <DestinationPage key={dest.id} d={dest} mode={page.mode} /> : <NotFound />;
  else if (page.name === 'start') body = <StartPage />;
  else if (page.name === 'ready') body = <ReadyPage />;
  else if (page.name === 'book') body = <BookPage />;
  else if (page.name === 'arrive') body = <ArrivePage />;
  else if (page.name === 'food') body = <FoodPage key={page.dest || ''} dest={page.dest} />;
  else if (page.name === 'tours') body = <ToursPage />;
  else if (page.name === 'tour') body = <TourPage key={page.id} id={page.id} />;
  else if (page.name === 'trip') body = <TripPage />;
  else if (page.name === 'tripdoc') body = <TripDocPage />;
  else if (page.name === 'account') body = <AccountPage />;
  else if (page.name === 'india') body = <IndiaPage />;
  else if (page.name === 'people') body = <PeoplePage />;
  else if (page.name === 'profile') body = <ProfilePage />;
  else if (page.name === 'chats') body = <ChatsPage />;
  else if (page.name === 'chat') body = <ChatPage key={page.id} id={page.id} />;
  else if (page.name === 'safety') body = <SafetyPage />;
  else body = <HomePage />;

  return (
    <NavContext.Provider value={nav}>
      <Scene />
      <div className="shell">
        <header className="topbar">
          <a className="brand" href="#/"><img src="icons/icon.svg" alt="" width={30} height={30} /><span className="brand-name">Ghumo <span className="brand-sub">India</span></span></a>
          <nav className="tabs" aria-label="Main">
            {TABS.map((t) => (
              <a key={t.id} className={'tab' + (t.wide ? ' tab-wide' : '')} href={t.href} data-tab={t.id} aria-current={tab === t.id ? 'page' : undefined}
                aria-label={t.id === 'chats' && totalUnread ? 'Chats, ' + totalUnread + ' unread' : undefined}>
                <Icon name={t.icon} /><span>{t.label}</span>
                {t.id === 'chats' && totalUnread > 0 && <span className="tab-badge" aria-hidden="true">{totalUnread}</span>}
              </a>
            ))}
          </nav>
          <div className="top-actions">
            <a className="top-start" href="#/start" aria-label="Start here: your trip step by step" aria-current={page.name === 'start' ? 'page' : undefined}>
              <Icon name="sparkle" /><span>Start here</span></a>
            <a className="trip-pill" href="#/trip"><Icon name="route" />{trip.stops.length
              ? <><span className="hide-sm">My trip · </span>{trip.stops.length + (trip.stops.length === 1 ? ' stop' : ' stops')}</> : 'Plan a trip'}</a>
            <AccountButton current={page.name === 'account'} />
            <a className="top-sos" href="#/safety" aria-label="Emergency help and safety">SOS</a>
          </div>
        </header>
        <main id="main">
          <div className={'view view-' + page.name}><Boundary key={pageKey}>{body}</Boundary></div>
        </main>
      </div>
      {loc.place && <Boundary key={'p' + loc.place.id}><PlaceSheet key={loc.place.id} dest={loc.place.dest} id={loc.place.id} /></Boundary>}
      <AuthDialog />
    </NavContext.Provider>
  );
}

export function App() {
  const [index, setIndex] = useState<DataIndex | null>(() => window.GHUMO_INDEX || null);
  const [error, setError] = useState('');
  const start = useCallback(() => {
    setError('');
    loadIndex().then(setIndex, (e: Error) => setError(e.message));
  }, []);
  useEffect(() => { if (!index) start(); }, [index, start]);

  if (error) {
    return (
      <div className="boot"><h1>Ghumo India could not start</h1><p>{error}</p>
        <p className="muted">Build the data with <code>python -I pipeline/build_app_data.py</code>, then run <code>npm run build</code>.</p>
        <button type="button" className="btn" onClick={start}>Try again</button></div>
    );
  }
  if (!index) return <div className="boot"><p className="muted">Loading Ghumo India…</p></div>;
  return (
    <StoreProvider>
      <ToastProvider>
        <AuthProvider>
          <SyncProvider>
            <SocialProvider>
              <Shell />
            </SocialProvider>
          </SyncProvider>
        </AuthProvider>
      </ToastProvider>
    </StoreProvider>
  );
}
