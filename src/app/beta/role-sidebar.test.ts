import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import type { BetaAccount } from '@/lib/auth/beta-accounts';

vi.mock('next/navigation', () => ({
  usePathname: () => '/beta/administration/overview',
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('next/link', () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) =>
    createElement('a', { href }, children),
}));
vi.mock('next/image', () => ({
  default: ({ alt }: { alt: string }) => createElement('img', { alt }),
}));

import RoleSidebar, { navigationForRole } from './role-sidebar';

function createPaymentLabels(role: 'staff' | 'director', projectManager = false) {
  return navigationForRole(role, projectManager)
    .find((group) => group.label === 'Create payments')
    ?.items.flatMap((item) => item.children?.map((child) => child.label) ?? []) ?? [];
}

describe('role sidebar payment links', () => {
  it('shows Payment Voucher but not Travel Allowance for ordinary Staff', () => {
    const labels = createPaymentLabels('staff');
    expect(labels).toContain('Payment Voucher');
    expect(labels).not.toContain('Travel Allowance');
  });

  it('shows Travel Allowance for project-scoped Managers', () => {
    expect(createPaymentLabels('staff', true)).toContain('Travel Allowance');
  });

  it('shows every payment type for Directors', () => {
    expect(createPaymentLabels('director')).toEqual([
      'Payment Voucher',
      'Invoice Payment',
      'Travel Allowance',
      'Cash Advance',
      'Petty Cash',
      'Claims',
    ]);
  });
});

describe('Finance Administrator workspace switcher', () => {
  it('renders one workspace switcher for a Finance Administrator', () => {
    const account: BetaAccount = {
      id: 'finance-admin', name: 'Finance Admin', email: 'finance@example.test',
      position: 'Finance Administrator', department: 'Finance',
      role: 'finance', isAdministrator: true,
    };
    const html = renderToStaticMarkup(createElement(RoleSidebar, { account }));
    expect(html.match(/aria-expanded="false"/g)).toHaveLength(1);
    expect(html).toContain('<strong>Admin</strong>');
  });
});
