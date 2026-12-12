import { auth } from '@/auth';
import { betaAccountFromSessionUser } from '@/lib/auth/beta-accounts';

import BetaShell from './beta-shell';

export default async function BetaLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();
  const account = session?.user
    ? betaAccountFromSessionUser(session.user)
    : null;

  return <BetaShell authenticatedAccount={account}>{children}</BetaShell>;
}
