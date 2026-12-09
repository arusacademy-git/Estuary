'use client';

import {
  useEffect,
  useState,
} from 'react';

import type { ReactNode } from 'react';

import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';

import RoleSidebar from './role-sidebar';
import { BetaHeaderIcons } from './beta-header-icons';

import {
  clearAuthenticatedBetaAccount,
  storeAuthenticatedBetaAccount,
  type BetaAccount,
} from '@/lib/auth/beta-accounts';

import styles from './beta.module.css';
import { loadSharedProgrammes } from '@/features/administration/admin-settings';

type PaymentContext = {
  type: 'payment-voucher' | 'invoice' | 'travel' | 'cash-advance' | 'petty-cash' | 'claim';
};

function paymentContext(pathname: string): PaymentContext | null {
  const detailRoute = pathname.includes('/payment-records/')
    || pathname.includes('/payment-requests/')
    || /^(?:\/beta)?\/payment-vouchers\/[^/]+/.test(pathname);
  if (!detailRoute || pathname.endsWith('/new') || pathname.endsWith('/bulk')) return null;
  if (pathname.includes('/petty-cash/')) return { type: 'petty-cash' };
  if (pathname.includes('/cash-advance/')) return { type: 'cash-advance' };
  if (pathname.includes('/invoice-payment')) return { type: 'invoice' };
  if (pathname.includes('/travel-allowance')) return { type: 'travel' };
  if (pathname.includes('/claims/')) return { type: 'claim' };
  if (pathname.includes('/payment-vouchers/')) return { type: 'payment-voucher' };
  return null;
}

export default function BetaShell({
  children,
  authenticatedAccount,
}: Readonly<{
  children: ReactNode;
  authenticatedAccount: BetaAccount | null;
}>) {
  const pathname = usePathname();

  const isPublicPage =
    pathname === '/' ||
    pathname === '/beta' ||
    pathname.startsWith('/recipient/') ||
    pathname.startsWith('/beta/recipient/');
  const account = authenticatedAccount;
  const currentPaymentContext = paymentContext(pathname);
  const [legacySessionReady, setLegacySessionReady] = useState(false);
  const [programmeState, setProgrammeState] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let active = true;
    if (account) {
      storeAuthenticatedBetaAccount(account);
    } else {
      clearAuthenticatedBetaAccount();
    }
    queueMicrotask(() => {
      if (active) setLegacySessionReady(true);
    });
    return () => {
      active = false;
    };
  }, [account]);

  useEffect(() => {
    if (!account) return;
    let active = true;
    loadSharedProgrammes().then(() => { if (active) setProgrammeState('ready'); })
      .catch(() => { if (active) setProgrammeState('error'); });
    return () => { active = false; };
  }, [account]);

  async function handleSignOut() {
    clearAuthenticatedBetaAccount();
    await signOut({ redirectTo: '/' });
  }

  if (isPublicPage) {
    return children;
  }

  if (!legacySessionReady || !account || programmeState !== 'ready') {
    return (
      <main className={styles.sessionLoading}>
        {programmeState === 'error' ? 'Shared programme settings are unavailable. Reload to try again.' : 'Loading your Estuary workspace…'}
      </main>
    );
  }

  return (
    <div className={styles.shell}>
      <RoleSidebar account={account} />

      <main className={styles.main} data-payment-context={currentPaymentContext?.type}>
        <header className={styles.header}>
          <strong className={styles.headerBrand}>
            Estuary Beta
          </strong>

          <div className={styles.headerAccount}>
            <BetaHeaderIcons accountId={account.id} />

            <div className={styles.headerIdentity}>
              <span>{account.name}</span>
              <small>{account.position}</small>
            </div>

            <button
              className={styles.signOutButton}
              type="button"
              onClick={handleSignOut}
            >
              Sign out
            </button>
          </div>
        </header>

        {children}
      </main>
    </div>
  );
}
