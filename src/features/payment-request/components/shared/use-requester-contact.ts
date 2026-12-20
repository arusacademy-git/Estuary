'use client';

import { useEffect, useState } from 'react';

type RequesterProfile = { userId: string; phoneNumber: string | null; position: string | null };

export function useRequesterProfile(requesterId?: string, savedContact?: string) {
  const [enteredContact, setContact] = useState<string | undefined>(
    () => savedContact?.trim() ? savedContact : undefined,
  );
  const [profile, setProfile] = useState<RequesterProfile>();

  useEffect(() => {
    if (!requesterId) return;
    const controller = new AbortController();

    void fetch('/api/v1/employees/me/contact', {
      cache: 'no-store',
      signal: controller.signal,
    }).then(async (response) => {
      if (!response.ok) return;
      const { data } = await response.json() as { data?: RequesterProfile };
      if (!controller.signal.aborted && data?.userId === requesterId) setProfile(data);
    }).catch(() => {
      // The requester can still enter a contact number manually.
    });
    return () => controller.abort();
  }, [requesterId]);

  const currentProfile = profile?.userId === requesterId ? profile : undefined;
  return {
    contact: enteredContact ?? currentProfile?.phoneNumber ?? '',
    setContact,
    position: currentProfile?.position,
  };
}

export function useRequesterContact(requesterId?: string, savedContact?: string) {
  const { contact, setContact } = useRequesterProfile(requesterId, savedContact);
  return [contact, setContact] as const;
}
