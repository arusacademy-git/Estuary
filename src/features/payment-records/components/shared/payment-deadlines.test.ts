import { describe, expect, it } from "vitest";

import {
  calendarHoursAfter,
  dateEndInMalaysia,
  nextBusinessDayEnd,
  nextClaimRunEnd,
  paymentHolidays,
  previousBusinessDayEnd,
} from "./payment-deadlines";

describe("payment deadlines in Malaysia time", () => {
  it("uses the end of the following working day, including weekend and holiday rollover", () => {
    expect(nextBusinessDayEnd("2026-11-20T09:33:00.000Z"))
      .toBe("2026-11-23T09:00:00.000Z");
    expect(nextBusinessDayEnd("2026-11-20T09:33:00.000Z", ["2026-11-23"]))
      .toBe("2026-11-24T09:00:00.000Z");
  });

  it("keeps the 24 hour proof deadline in elapsed hours", () => {
    expect(calendarHoursAfter("2026-11-20T09:33:00.000Z", 24))
      .toBe("2026-11-21T09:33:00.000Z");
  });

  it("sets Travel Allowance payment to the prior working day", () => {
    expect(previousBusinessDayEnd("2026-11-23"))
      .toBe("2026-11-20T09:00:00.000Z");
  });

  it("moves a weekend Claim run to the next working day", () => {
    expect(nextClaimRunEnd("2026-11-12T00:00:00.000Z"))
      .toBe("2026-11-16T09:00:00.000Z");
    expect(nextClaimRunEnd("2026-11-30T10:00:00.000Z"))
      .toBe("2026-12-15T09:00:00.000Z");
  });

  it("includes the combined Penang and KL holidays", () => {
    expect(paymentHolidays).toContain("2027-01-22"); // Thaipusam
    expect(paymentHolidays).toContain("2027-02-01"); // KL Federal Territory Day
    expect(paymentHolidays).toContain("2027-07-07"); // Penang Heritage Day
    expect(nextBusinessDayEnd("2027-01-21T01:00:00.000Z"))
      .toBe("2027-01-25T09:00:00.000Z");
  });

  it("uses month-end for February's second Claim run", () => {
    expect(nextClaimRunEnd("2027-02-20T00:00:00.000Z"))
      .toBe("2027-03-01T09:00:00.000Z");
  });

  it("shows a 30-day reconciliation date as the local workday end", () => {
    expect(dateEndInMalaysia("2026-12-23"))
      .toBe("2026-12-23T09:00:00.000Z");
  });
});
