import { z } from "zod";
import {
  DIVISION_OPTIONS,
  PAYMENT_VOUCHER_ACCOUNT_OPTIONS,
} from "@/shared/constants/payment-options";
import { betaAccounts, type BetaAccount } from "@/lib/auth/beta-accounts";
import {
  defaultClaimPolicy,
  type AdminClaimPolicy,
} from "./claim-policy-settings";
export type { AdminClaimPolicy } from "./claim-policy-settings";

export const ADMIN_SETTINGS_KEY = "estuary-beta-admin-settings-v1";
export const ADMIN_SETTINGS_EVENT = "estuary:admin-settings-changed";

export type AdminProgramme = {
  id: string;
  code: string;
  name: string;
  managerId: string;
  managerName?: string;
  active: boolean;
};
export type AdminAccountingCode = {
  id: string;
  code: string;
  name: string;
  description: string;
  active: boolean;
};
export type AdminEmployee = {
  id: string;
  name: string;
  email: string;
  role: "staff" | "director" | "finance";
  programmeId: string;
  joinedAt: string;
  employmentStartDate?: string | null;
  active: boolean;
};
export type AdminClaimOverride = Partial<AdminClaimPolicy>;
export type AdminSettings = {
  programmes: AdminProgramme[];
  accountingCodes: AdminAccountingCode[];
  employees: AdminEmployee[];
  claimPolicy: AdminClaimPolicy;
  claimOverrides: Record<string, AdminClaimOverride>;
};

export function canAccessAdministration(
  account: BetaAccount | null | undefined,
) {
  return account?.isAdministrator === true;
}

export function createDefaultAdminSettings(): AdminSettings {
  return {
    programmes: DIVISION_OPTIONS.map((code) => ({
      id: `programme-${code}`,
      code,
      name: code,
      managerId: "",
      active: true,
    })),
    accountingCodes: PAYMENT_VOUCHER_ACCOUNT_OPTIONS.map((option) => ({
      id: `account-${option.value}`,
      code: option.value,
      name: option.label.replace(`${option.value} – `, ""),
      description: "",
      active: true,
    })),
    employees: betaAccounts.map((account) => ({
      id: account.id,
      name: account.name,
      email: account.email,
      role: account.role === "manager" ? ("staff" as const) : account.role,
      programmeId: "",
      joinedAt: "2026-01-01",
      active: true,
    })),
    claimPolicy: defaultClaimPolicy(),
    claimOverrides: {},
  };
}

export function readAdminSettings(): AdminSettings {
  const defaults = createDefaultAdminSettings();
  if (typeof window === "undefined") return defaults;
  try {
    const saved = window.localStorage.getItem(ADMIN_SETTINGS_KEY);
    if (!saved) return defaults;
    const parsed = JSON.parse(saved) as Omit<
      Partial<AdminSettings>,
      "employees"
    > & {
      employees?: Array<
        Omit<AdminEmployee, "role"> & {
          role: AdminEmployee["role"] | "manager";
        }
      >;
    };
    const employees: AdminEmployee[] = Array.isArray(parsed.employees)
      ? parsed.employees.map((employee) => ({
          ...employee,
          role: employee.role === "manager" ? "staff" : employee.role,
        }))
      : defaults.employees;
    return {
      programmes: Array.isArray(parsed.programmes)
        ? parsed.programmes
        : defaults.programmes,
      accountingCodes: Array.isArray(parsed.accountingCodes)
        ? parsed.accountingCodes
        : defaults.accountingCodes,
      employees,
      claimPolicy:
        parsed.claimPolicy && typeof parsed.claimPolicy === "object"
          ? { ...defaults.claimPolicy, ...parsed.claimPolicy }
          : defaults.claimPolicy,
      claimOverrides:
        parsed.claimOverrides && typeof parsed.claimOverrides === "object"
          ? parsed.claimOverrides
          : defaults.claimOverrides,
    };
  } catch {
    return defaults;
  }
}

export function effectiveClaimPolicy(
  employeeId: string,
  settings = readAdminSettings(),
): AdminClaimPolicy {
  return {
    ...settings.claimPolicy,
    ...(settings.claimOverrides[employeeId] ?? {}),
  };
}

export function cacheClaimOverride(
  userId: string,
  override: AdminClaimOverride,
) {
  const settings = readAdminSettings();
  const claimOverrides = { ...settings.claimOverrides };
  if (Object.keys(override).length) claimOverrides[userId] = override;
  else delete claimOverrides[userId];
  window.localStorage.setItem(
    ADMIN_SETTINGS_KEY,
    JSON.stringify({ ...settings, claimOverrides }),
  );
  window.dispatchEvent(new Event(ADMIN_SETTINGS_EVENT));
  return claimOverrides;
}

export function managedProgrammesFor(
  accountId: string,
  settings = readAdminSettings(),
) {
  return settings.programmes.filter(
    (programme) => programme.active && programme.managerId === accountId,
  );
}

export function travelProjectCodesFor(
  account: BetaAccount | null | undefined,
  settings = readAdminSettings(),
) {
  if (!account) return [];
  const programmes =
    account.role === "director"
      ? settings.programmes.filter((programme) => programme.active)
      : managedProgrammesFor(account.id, settings);
  return programmes.map((programme) => programme.code);
}

export function isProjectManagerAccount(
  account: BetaAccount | null | undefined,
  settings = readAdminSettings(),
) {
  return Boolean(account && managedProgrammesFor(account.id, settings).length);
}

export function projectManagerFor(
  projectCodeOrName: string,
  settings = readAdminSettings(),
) {
  const key = projectCodeOrName.trim().toLocaleLowerCase();
  const programme = settings.programmes.find(
    (item) =>
      item.active &&
      (item.code.trim().toLocaleLowerCase() === key ||
        item.name.trim().toLocaleLowerCase() === key),
  );
  return programme?.managerId || undefined;
}

export function savedProjectManagerName(
  programme: AdminProgramme,
  employees: readonly Pick<AdminEmployee, "id" | "name">[],
) {
  if (!programme.managerId) return undefined;
  return (
    programme.managerName?.trim() ||
    employees.find((employee) => employee.id === programme.managerId)?.name ||
    "Assigned employee"
  );
}

export async function loadSharedProgrammes() {
  const [programmeResponse, accountResponse, claimResponse, overrideResponse] =
    await Promise.all([
      fetch("/api/v1/administration/programmes", { cache: "no-store" }),
      fetch("/api/v1/administration/accounting-codes", { cache: "no-store" }),
      fetch("/api/v1/administration/claim-policy", { cache: "no-store" }),
      fetch("/api/v1/administration/claim-overrides", { cache: "no-store" }),
    ]);
  const programmeBody = (await programmeResponse.json()) as {
    data?: AdminProgramme[];
    message?: string;
  };
  const accountBody = (await accountResponse.json()) as {
    data?: AdminAccountingCode[];
    message?: string;
  };
  const claimBody = (await claimResponse.json()) as {
    data?: AdminClaimPolicy;
    message?: string;
  };
  const overrideBody = (await overrideResponse.json()) as {
    data?: Record<string, AdminClaimOverride>;
    message?: string;
  };
  if (!programmeResponse.ok || !Array.isArray(programmeBody.data))
    throw new Error(
      programmeBody.message ?? "Project settings are unavailable.",
    );
  if (!accountResponse.ok || !Array.isArray(accountBody.data))
    throw new Error(accountBody.message ?? "Accounting codes are unavailable.");
  if (!claimResponse.ok || !claimBody.data)
    throw new Error(claimBody.message ?? "Claim entitlements are unavailable.");
  if (!overrideResponse.ok || !overrideBody.data)
    throw new Error(
      overrideBody.message ?? "Employee Claim entitlements are unavailable.",
    );
  const settings = {
    ...readAdminSettings(),
    programmes: programmeBody.data,
    accountingCodes: accountBody.data,
    claimPolicy: claimBody.data,
    claimOverrides: overrideBody.data,
  };
  window.localStorage.setItem(ADMIN_SETTINGS_KEY, JSON.stringify(settings));
  window.dispatchEvent(new Event(ADMIN_SETTINGS_EVENT));
  return settings;
}

export async function saveAdminSettings(settings: AdminSettings) {
  const previous = readAdminSettings();
  let saved = settings;
  if (
    JSON.stringify(settings.programmes) !== JSON.stringify(previous.programmes)
  ) {
    const response = await fetch("/api/v1/administration/programmes", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ programmes: settings.programmes }),
    });
    const body = (await response.json().catch(() => null)) as {
      data?: AdminProgramme[];
      message?: string;
    } | null;
    if (!response.ok || !body?.data)
      throw new Error(body?.message ?? "Project settings could not be saved.");
    saved = { ...saved, programmes: body.data };
  }
  if (
    JSON.stringify(settings.accountingCodes) !==
    JSON.stringify(previous.accountingCodes)
  ) {
    const response = await fetch("/api/v1/administration/accounting-codes", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountingCodes: settings.accountingCodes }),
    });
    const body = (await response.json().catch(() => null)) as {
      data?: AdminAccountingCode[];
      message?: string;
    } | null;
    if (!response.ok || !body?.data)
      throw new Error(body?.message ?? "Accounting codes could not be saved.");
    saved = { ...saved, accountingCodes: body.data };
  }
  if (
    JSON.stringify(settings.claimPolicy) !==
    JSON.stringify(previous.claimPolicy)
  ) {
    const response = await fetch("/api/v1/administration/claim-policy", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings.claimPolicy),
    });
    const body = (await response.json().catch(() => null)) as {
      data?: AdminClaimPolicy;
      message?: string;
    } | null;
    if (!response.ok || !body?.data)
      throw new Error(
        body?.message ?? "Claim entitlements could not be saved.",
      );
    saved = { ...saved, claimPolicy: body.data };
  }
  window.localStorage.setItem(ADMIN_SETTINGS_KEY, JSON.stringify(saved));
  window.dispatchEvent(new Event(ADMIN_SETTINGS_EVENT));
  return saved;
}

// Enable each payment type only after its saved workflow is implemented.
export const paymentWorkflowTypes = [
  { type: "INVOICE_PAYMENT", label: "Invoice Payment", available: true },
  { type: "EXPENSE_CLAIM", label: "Claims", available: false },
  { type: "CASH_ADVANCE", label: "Cash Advance", available: true },
  { type: "PETTY_CASH", label: "Petty Cash", available: true },
  { type: "TRAVEL_ALLOWANCE", label: "Travel Allowance", available: false },
  { type: "PAYMENT_VOUCHER", label: "Payment Voucher", available: false },
] as const;
export const paymentWorkflowSettingsSchema = z
  .object({
    version: z.literal(1),
    managerApproval: z
      .object({
        INVOICE_PAYMENT: z.boolean(),
        EXPENSE_CLAIM: z.literal(false),
        CASH_ADVANCE: z.boolean(),
        PETTY_CASH: z.boolean(),
        TRAVEL_ALLOWANCE: z.literal(false),
        PAYMENT_VOUCHER: z.literal(false),
      })
      .strict(),
  })
  .strict();
export type PaymentWorkflowSettings = z.infer<
  typeof paymentWorkflowSettingsSchema
>;
export function defaultPaymentWorkflowSettings(): PaymentWorkflowSettings {
  return {
    version: 1,
    managerApproval: {
      INVOICE_PAYMENT: false,
      EXPENSE_CLAIM: false,
      CASH_ADVANCE: false,
      PETTY_CASH: false,
      TRAVEL_ALLOWANCE: false,
      PAYMENT_VOUCHER: false,
    },
  };
}
export function parsePaymentWorkflowSettings(
  value: unknown,
): PaymentWorkflowSettings {
  return value == null
    ? defaultPaymentWorkflowSettings()
    : paymentWorkflowSettingsSchema.parse(value);
}
export async function loadPaymentWorkflowSettings() {
  const response = await fetch("/api/v1/administration/settings", {
    cache: "no-store",
  });
  const body = (await response.json().catch(() => null)) as {
    data?: unknown;
    message?: string;
  } | null;
  if (!response.ok || !body?.data)
    throw new Error(
      body?.message ?? "Payment approval settings could not be loaded.",
    );
  return parsePaymentWorkflowSettings(body.data);
}
export async function saveInvoiceManagerApproval(
  enabled: boolean,
  expected: boolean,
  paymentType:
    | "INVOICE_PAYMENT"
    | "CASH_ADVANCE"
    | "PETTY_CASH" = "INVOICE_PAYMENT",
) {
  const response = await fetch("/api/v1/administration/settings", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      paymentType,
      managerApprovalEnabled: enabled,
      expectedManagerApprovalEnabled: expected,
    }),
  });
  const body = (await response.json().catch(() => null)) as {
    data?: unknown;
    message?: string;
  } | null;
  if (!response.ok || !body?.data)
    throw new Error(
      body?.message ?? "Payment approval setting could not be saved.",
    );
  return parsePaymentWorkflowSettings(body.data);
}
