import { describe, expect, it } from 'vitest';

import {
  businessMinutesBetween,
  formatTimelineTimestamp,
} from './payment-progress-duration';

describe('payment progress in Malaysia time', () => {
  it('counts only 09:00–17:00 MYT across a weekend', () => {
    expect(
      businessMinutesBetween(
        '2026-11-20T09:33:00.000Z',
        '2026-11-23T02:00:00.000Z'
      )
    ).toBe(60);
  });

  it('excludes Penang and KL holidays from elapsed working time', () => {
    expect(
      businessMinutesBetween(
        '2027-01-21T09:00:00.000Z',
        '2027-01-25T02:00:00.000Z'
      )
    ).toBe(60);
  });

  it('shows stage timestamps in Malaysia time', () => {
    expect(formatTimelineTimestamp('2026-11-20T09:33:00.000Z')).toContain(
      '17:33'
    );
  });
});
