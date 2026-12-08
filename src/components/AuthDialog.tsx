// The sign-in window, over any page: sign in, create an account (name, email, password), forgot password, and a new
// password after the reset email. Google works for both signing in and signing up. A native <dialog>, so the keyboard,
// Esc and screen readers work as they should.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { BACKEND } from '../backend/config';
import { useAuth, type AuthView } from '../backend/auth';
import { Icon } from './Icon';

const TITLES: Record<AuthView, string> = {
  signin: 'Sign in', signup: 'Create your account', forgot: 'Reset your password', newpass: 'Choose a new password',
};
const MIN_PASSWORD = 8;

function GoogleButton({ label }: { label: string }) {
  const auth = useAuth();
  return (
    <button type="button" className="btn auth-google" id="auth-google" onClick={auth.google} disabled={!auth.available}>
      <svg className="g-logo" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6C12.3 13.6 17.6 9.5 24 9.5z" /><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.5 5.8c4.4-4 6.8-10 6.8-17.2z" /><path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6C1 16.5 0 20.1 0 24s1 7.5 2.6 10.7l7.8-6z" /><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.8-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.3 2.3-6.4 0-11.7-4.1-13.6-9.8l-7.8 6C6.6 42.6 14.6 48 24 48z" /></svg>
      {label}
    </button>
  );
}

function Field({ id, label, children, hint }: { id: string; label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="auth-field" htmlFor={id}>
      <span className="legend">{label}</span>
      {children}
      {hint && <span className="fine">{hint}</span>}
    </label>
  );
}

export function AuthDialog() {
  const auth = useAuth();
  const ref = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const view = auth.view;

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (view && !d.open) d.showModal();
    if (!view && d.open) d.close();
    setError('');
    setDone('');
    setPassword('');
  }, [view]);

  if (!BACKEND) return null;
  const go = (v: AuthView) => auth.open(v);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !view) return;
    setError('');
    setDone('');
    if ((view === 'signup' || view === 'newpass') && password.length < MIN_PASSWORD) { setError('Use at least ' + MIN_PASSWORD + ' characters for the password.'); return; }
    setBusy(true);
    try {
      if (view === 'signin') {
        const err = await auth.emailSignIn(email, password);
        if (err) setError(err); // on success the window closes by itself
      } else if (view === 'signup') {
        const r = await auth.emailSignUp(name, email, password);
        if (r.error) setError(r.error);
        else if (r.confirm) setDone('Check your inbox: we sent a link to ' + email.trim() + '. Open it on this device to finish creating your account.');
      } else if (view === 'forgot') {
        const err = await auth.sendReset(email);
        if (err) setError(err);
        else setDone('If there is an account for ' + email.trim() + ', a link to choose a new password is on its way. Open it on this device.');
      } else {
        const err = await auth.setPassword(password);
        if (err) setError(err);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog ref={ref} className="auth-dialog" aria-labelledby="auth-title" onClose={() => auth.close()}
      onClick={(e) => { if (e.target === ref.current) auth.close(); }}>
      {view && (
        <div className="auth-box">
          <button type="button" className="icon-btn auth-x" aria-label="Close" onClick={() => auth.close()}><Icon name="x" /></button>
          <p className="kicker">Ghumo India</p>
          <h2 id="auth-title">{TITLES[view]}</h2>
          {!auth.available && <p className="warn">Signing in works on the website, <a href="https://utsav16.github.io/Ghumo_India/">utsav16.github.io/Ghumo_India</a>,
            not from a file saved on this computer.</p>}
          {(view === 'signin' || view === 'signup') && (
            <>
              <GoogleButton label={view === 'signin' ? 'Sign in with Google' : 'Sign up with Google'} />
              <p className="auth-or"><span>or with your email</span></p>
            </>
          )}
          {view === 'newpass' && <p className="muted">You opened the reset link. Choose a new password for your account.</p>}
          {view === 'forgot' && <p className="muted">Enter your email, and we'll send you a link to choose a new password.</p>}
          <form onSubmit={submit} className="auth-form" noValidate={false}>
            {view === 'signup' && (
              <Field id="auth-name" label="Your name"><input id="auth-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={60} required /></Field>
            )}
            {view !== 'newpass' && (
              <Field id="auth-email" label="Email"><input id="auth-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={200} required /></Field>
            )}
            {view !== 'forgot' && (
              <Field id="auth-password" label={view === 'newpass' ? 'New password' : 'Password'}
                hint={view === 'signin' ? undefined : 'At least ' + MIN_PASSWORD + ' characters.'}>
                <span className="auth-pass">
                  <input id="auth-password" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)}
                    autoComplete={view === 'signin' ? 'current-password' : 'new-password'} minLength={view === 'signin' ? undefined : MIN_PASSWORD} maxLength={72} required />
                  <button type="button" className="link-btn" onClick={() => setShow((x) => !x)} aria-pressed={show}>{show ? 'Hide' : 'Show'}</button>
                </span>
              </Field>
            )}
            {error && <p className="warn" role="alert" id="auth-error">{error}</p>}
            {done && <p className="auth-done" role="status" id="auth-done">{done}</p>}
            <button type="submit" className="btn btn-primary auth-submit" id="auth-submit" disabled={busy || !auth.available}>
              {busy ? 'One moment…' : view === 'signin' ? 'Sign in' : view === 'signup' ? 'Create account' : view === 'forgot' ? 'Send the link' : 'Save the new password'}
            </button>
          </form>
          {view === 'signin' && <button type="button" className="link-btn" id="auth-forgot" onClick={() => go('forgot')}>Forgot your password?</button>}
          <p className="auth-switch">
            {view === 'signin' && <>New to Ghumo India? <button type="button" className="link-btn" id="auth-to-signup" onClick={() => go('signup')}>Create an account</button></>}
            {view === 'signup' && <>Already have an account? <button type="button" className="link-btn" id="auth-to-signin" onClick={() => go('signin')}>Sign in</button></>}
            {view === 'forgot' && <><button type="button" className="link-btn" onClick={() => go('signin')}>Back to sign in</button></>}
          </p>
          <p className="fine auth-note">Your trip, travel style, checklist and saved places are kept in your account, where only you can see them.
            {' '}<a href="privacy.html">Privacy</a></p>
        </div>
      )}
    </dialog>
  );
}
