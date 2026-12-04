import type { Metadata } from 'next';
import {
  Poppins,
  DM_Sans as DmSans,
  Fira_Code as FiraCode,
} from 'next/font/google';

import './globals.css';

const displayFont = Poppins({
  variable: '--font-display',
  subsets: ['latin'],
  weight: ['600', '700', '800'],
});

const bodyFont = DmSans({
  variable: '--font-body',
  subsets: ['latin'],
  weight: ['400', '500', '600'],
});

const monoFont = FiraCode({
  variable: '--font-mono',
  subsets: ['latin'],
  weight: ['400', '500'],
});

export const metadata: Metadata = {
  title: "Estuary",
  description: "Internal finance operations hub prototype for Arus.",
  icons: {
    icon: "/assets/icons/estuary-icon-navy.png",
    shortcut: "/assets/icons/estuary-icon-navy.png",
    apple: "/assets/icons/estuary-icon-navy.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang='en'
      className={`${displayFont.variable} ${bodyFont.variable} ${monoFont.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
