import Image from 'next/image';
import { redirect } from 'next/navigation';

import { auth, signIn } from '@/auth';

import styles from './login-page.module.css';

type LoginPageProps = {
  searchParams: Promise<{
    callbackUrl?: string;
    error?: string;
  }>;
};

function safeRedirectTarget(value: string | undefined) {
  if (
    !value ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value === '/beta' ||
    value.startsWith('/beta/') ||
    value.startsWith('/api/')
  ) {
    return '/dashboard';
  }
  return value;
}

function loginErrorMessage(error: string | undefined) {
  if (error === 'AccessDenied') {
    return 'This Google account is not linked to an active Estuary employee account.';
  }
  if (error === 'SessionRequired') {
    return 'Sign in with your approved Google account to continue.';
  }
  if (error) {
    return 'Google sign-in could not be completed. Please try again or contact an Estuary administrator.';
  }
  return null;
}

export default async function BetaLoginPage({ searchParams }: LoginPageProps) {
  const session = await auth();
  const parameters = await searchParams;

  if (session?.user?.userId) {
    redirect(safeRedirectTarget(parameters.callbackUrl));
  }

  const redirectTo = safeRedirectTarget(parameters.callbackUrl);
  const errorMessage = loginErrorMessage(parameters.error);

  return (
    <main className={styles.page}>
      <section className={styles.introduction}>
        <div className={styles.introductionContent}>
          <div className={styles.brandLockup}>
            <div className={styles.brandRow}>
              <Image
                alt=""
                aria-hidden="true"
                height={46}
                priority
                src="/assets/icons/estuary-icon-navy.png"
                width={46}
              />
              <p className={styles.brand}>Estuary</p>
            </div>
            <p className={styles.tagline}>Arus Academy Workspace</p>
          </div>

          <h1>One place for every payment workflow.</h1>

          <p className={styles.description}>
            Manage requests, approvals, documents, and payment records in one
            organised workspace.
          </p>

          <div className={styles.workflow} aria-label="Payment workflow">
            <div className={styles.workflowSteps}>
              <div className={styles.workflowStep}>
                <span>1</span>
                <strong>Request</strong>
              </div>
              <svg
                aria-hidden="true"
                className={styles.workflowWave}
                preserveAspectRatio="none"
                viewBox="0 0 120 36"
              >
                <path d="M0 18 C18 18 18 31 36 31 S54 5 72 5 S90 24 120 18" />
              </svg>
              <div className={styles.workflowStep}>
                <span>2</span>
                <strong>Approve</strong>
              </div>
              <svg
                aria-hidden="true"
                className={styles.workflowWave}
                preserveAspectRatio="none"
                viewBox="0 0 120 36"
              >
                <path d="M0 18 C18 18 18 5 36 5 S54 31 72 31 S90 12 120 18" />
              </svg>
              <div className={`${styles.workflowStep} ${styles.workflowPaid}`}>
                <span>3</span>
                <strong>Pay</strong>
              </div>
            </div>
            <p>
              Like streams meeting at an estuary, every request follows through
              one path, from submission to approval to payment.
            </p>
          </div>
        </div>
        <div className={styles.waveLines} aria-hidden="true">
          <span />
          <span />
        </div>
      </section>

      <section className={styles.loginArea}>
        <div className={styles.loginCard}>
          <p className={styles.accessLabel}>Secure workspace access</p>
          <h2>Welcome to Estuary</h2>
          <p className={styles.loginDescription}>
            Continue with the verified Google account registered to your active
            Estuary employee profile.
          </p>

          {errorMessage ? (
            <p className={styles.loginError} role="alert">
              {errorMessage}
            </p>
          ) : null}

          <form
            action={async () => {
              'use server';
              await signIn('google', { redirectTo });
            }}
          >
            <button className={styles.googleButton} type="submit">
              <span className={styles.googleIcon}>G</span>
              Continue with Google
            </button>
          </form>

          <aside className={styles.notice}>
            Access is limited to verified Google accounts that an Estuary
            administrator has activated. Contact your administrator if your
            work account is not recognised.
          </aside>
        </div>
      </section>
    </main>
  );
}
