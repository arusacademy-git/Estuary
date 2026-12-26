'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  fetchPaymentVouchers,
} from '@/data/payment-vouchers/payment-voucher-api';

import type { PaymentVoucherRecord } from '@/domain/payment-vouchers/types';

const PAYMENT_VOUCHER_CACHE_TTL_MS = 60_000;

let cachedRecords: PaymentVoucherRecord[] | null = null;
let cachedAt = 0;
let pendingRequest: Promise<PaymentVoucherRecord[]> | null = null;
let latestRequest = 0;
const CHANGED_EVENT = "estuary:payment-vouchers-changed";
const CHANGED_STORAGE_KEY = "estuary:payment-vouchers-updated";

function readFreshCache() {
  if (
    !cachedRecords ||
    Date.now() - cachedAt > PAYMENT_VOUCHER_CACHE_TTL_MS
  ) {
    return null;
  }

  return cachedRecords;
}

async function loadPaymentVouchers(force = false) {
  const freshRecords = readFreshCache();

  if (!force && freshRecords) {
    return freshRecords;
  }

  if (!force && pendingRequest) {
    return pendingRequest;
  }

  const version = ++latestRequest;
  const request = fetchPaymentVouchers()
    .then((records) => {
      if (version === latestRequest) {
        cachedRecords = records;
        cachedAt = Date.now();
      }
      return records;
    })
    .finally(() => {
      if (pendingRequest === request) {
        pendingRequest = null;
      }
    });

  pendingRequest = request;
  return request;
}

export function usePaymentVouchers() {
  const initialRecords = readFreshCache();
  const [records, setRecords] = useState<PaymentVoucherRecord[]>(
    initialRecords ?? [],
  );
  const [isLoading, setIsLoading] = useState(!initialRecords);
  const [error, setError] = useState('');
  const mounted = useRef(false);
  const loadSequence = useRef(0);

  const load = useCallback(async (force = false, background = false) => {
    const sequence = ++loadSequence.current;
    if (!background) setIsLoading(true);
    setError('');
    try {
      const next = await loadPaymentVouchers(force);
      if (mounted.current && sequence === loadSequence.current) setRecords(next);
    } catch (loadError) {
      if (mounted.current && sequence === loadSequence.current)
        setError(loadError instanceof Error ? loadError.message : 'Payment Vouchers could not be loaded.');
      // Keep the last saved list during temporary background failures.
    } finally {
      if (mounted.current && sequence === loadSequence.current) setIsLoading(false);
    }
  }, []);

  const refresh = useCallback(async () => {
    await load(true);
  }, [load]);

  const reset = useCallback(async () => {
    await refresh();
  }, [refresh]);

  useEffect(() => {
    mounted.current = true;
    // A newly opened My Requests must verify server state, even with a fresh local cache.
    void load(true, true);
    const reload = () => {
      if (document.visibilityState === 'visible') void load(true, true);
    };
    const storedUpdate = (event: StorageEvent) => {
      if (event.key === CHANGED_STORAGE_KEY) reload();
    };
    window.addEventListener(CHANGED_EVENT, reload);
    window.addEventListener('estuary:finance-queue-changed', reload);
    window.addEventListener('focus', reload);
    window.addEventListener('storage', storedUpdate);
    document.addEventListener('visibilitychange', reload);
    // Covers Finance finishing on a different computer; never polls a hidden tab.
    const timer = window.setInterval(reload, 30_000);
    return () => {
      mounted.current = false;
      window.clearInterval(timer);
      window.removeEventListener(CHANGED_EVENT, reload);
      window.removeEventListener('estuary:finance-queue-changed', reload);
      window.removeEventListener('focus', reload);
      window.removeEventListener('storage', storedUpdate);
      document.removeEventListener('visibilitychange', reload);
    };
  }, [load]);

  return {
    records,
    isLoading,
    error,
    refresh,
    reset,
  };
}
