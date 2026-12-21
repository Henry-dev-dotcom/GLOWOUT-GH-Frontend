import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { Button, Card, PageHero } from '../../components/Common';

// Opened from the link in a confirmation email: /verify-email?token=... (new account)
// or /verify-email?change=1&token=... (a change of email).
export function VerifyEmailPage({ navigate, params = {} }) {
  const { verifyEmail, currentUser, logout } = useStore();
  const token = params.token || '';
  const change = params.change === '1';
  const [state, setState] = useState({ status: token ? 'working' : 'error', message: token ? '' : 'This link is missing its token. Open the link from the email again.' });
  const started = useRef(false);

  useEffect(() => {
    // the link is one-time: React's double effect in development must not spend it twice
    if (!token || started.current) return;
    started.current = true;
    verifyEmail(token, change).then((result) => setState(result.ok ? { status: 'done', message: '' } : { status: result.code === 'SIGN_IN_FIRST' || result.code === 'OTHER_ACCOUNT' ? 'sign-in' : 'error', other: result.code === 'OTHER_ACCOUNT', message: result.message }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // the link only works for the account it was sent for: sign in to that one, then it finishes by itself
  async function signInFirst() {
    if (currentUser || state.other) await logout();
    navigate('login', { next: 'verify-email', token, change: change ? '1' : undefined });
  }

  return (
    <>
      <PageHero eyebrow="Account Access" title={change ? 'Confirm your new email' : 'Confirm your email'}>
        {change ? 'One click and your account uses the new address.' : 'Confirming your email links your orders to your account.'}
      </PageHero>
      <section className="pb-16">
        <div className="container-lux flex justify-center">
          <Card className="w-full max-w-md p-7" role="status" aria-live="polite">
            {state.status === 'working' && <p className="text-sm leading-6 text-muted">Confirming…</p>}
            {state.status === 'done' && (
              <div>
                <h3 className="font-display text-2xl font-normal">{change ? 'Email changed' : 'Email confirmed'}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{change ? 'Sign in with your new email from now on.' : 'Orders placed with this email now show in your account.'}</p>
                <Button className="mt-6 w-full" onClick={() => navigate(currentUser ? 'account' : 'login')}>{currentUser ? 'Go to my account' : 'Sign in'}</Button>
              </div>
            )}
            {state.status === 'sign-in' && (
              <div>
                <h3 className="font-display text-2xl font-normal">{state.other ? 'This link is for another account' : 'One more step: sign in'}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{state.other
                  ? `You are signed in${currentUser ? ` as ${currentUser.email}` : ''}. Sign in to the account you asked for this email from, and we finish confirming it.`
                  : 'Sign in to your account and we finish confirming your email. This keeps anyone else from using your link.'}</p>
                <p className="mt-2 text-sm leading-6 text-muted">Did not create an account? Close this page: nothing has changed.</p>
                <Button className="mt-6 w-full" onClick={signInFirst}>{state.other ? 'Switch account' : 'Sign in'}</Button>
              </div>
            )}
            {state.status === 'error' && (
              <div>
                <h3 className="font-display text-2xl font-normal">This link did not work</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{state.message}</p>
                <Button className="mt-6 w-full" onClick={() => navigate(currentUser ? 'account' : 'login', currentUser ? { tab: 'profile' } : {})}>{currentUser ? 'Send a new link from my account' : 'Sign in to get a new link'}</Button>
              </div>
            )}
          </Card>
        </div>
      </section>
    </>
  );
}
