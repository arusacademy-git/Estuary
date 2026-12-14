'use client';

import { useEffect, useState } from 'react';
import type { BetaAccount } from '@/lib/auth/beta-accounts';

export type ActiveDirector = {
  id: string;
  name: string;
  email: string;
  position: string;
};

const developerDirector: ActiveDirector = {
  id: 'estuary-developer-director',
  name: 'Developer Test Director',
  email: 'estuary-developer-director@estuary.invalid',
  position: 'Director',
};

export function useActiveDirectors(account: BetaAccount | null) {
  const [directors, setDirectors] = useState<ActiveDirector[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!account) return;
    let active = true;
    async function refresh() {
      try {
        const response = await fetch('/api/v1/people/directors', { cache: 'no-store' });
        if (!response.ok) throw new Error('Could not load Directors. Reload this page and try again.');
        const body = await response.json() as { data: Omit<ActiveDirector, 'position'>[] };
        if (!active) return;
        setDirectors([
          ...body.data.map((director) => ({ ...director, position: 'Director' })),
          ...(account?.developer ? [developerDirector] : []),
        ]);
        setError('');
      } catch {
        if (active) {
          setDirectors([]);
          setError('Could not load Directors. Reload this page and try again.');
        }
      }
    }
    void refresh();
    window.addEventListener('focus', refresh);
    return () => { active = false; window.removeEventListener('focus', refresh); };
  }, [account]);

  return { directors, directorDirectoryError: error };
}
