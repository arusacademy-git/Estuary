'use client';

import { useEffect, useState } from 'react';

export function useRequesterContact(requesterId?: string, savedContact?: string) {
  const [enteredContact, setContact] = useState<string | undefined>(
    () => savedContact?.trim() ? savedContact : undefined,
  );
  const [profile, setProfile] = useState<{ userId: string; phoneNumber: string | null }>();

  useEffect(() => {
    if (!requesterId) return;
    const controller = new AbortController();

    void fetch('/api/v1/employees/me/contact', {
      cache: 'no-store',
      signal: controller.signal,
    }).then(async (response) => {
      if (!response.ok) return;
      const { data } = await response.json() as {
        data?: { userId: string; phoneNumber: string | null };
      };
      if (!controller.signal.aborted && data?.userId === requesterId) setProfile(data);
    }).catch(() => {
      // The requester can still enter a contact number manually.
    });
    return () => controller.abort();
  }, [requesterId]);

  const phoneNumber = profile?.userId === requesterId ? profile?.phoneNumber : null;
  return [enteredContact ?? phoneNumber ?? '', setContact] as const;
}
