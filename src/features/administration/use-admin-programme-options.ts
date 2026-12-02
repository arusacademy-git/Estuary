'use client';

import { useEffect, useState } from 'react';

import { DIVISION_SELECT_OPTIONS } from '@/shared/constants/payment-options';
import { ADMIN_SETTINGS_EVENT, activeProgrammeOptions } from './admin-settings';

export function useAdminProgrammeOptions() {
  const [options, setOptions] = useState(DIVISION_SELECT_OPTIONS);

  useEffect(() => {
    const refresh = () => setOptions(activeProgrammeOptions());
    queueMicrotask(refresh);
    window.addEventListener(ADMIN_SETTINGS_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(ADMIN_SETTINGS_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  return options;
}
