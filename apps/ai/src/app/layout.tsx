import type { Metadata } from 'next';
import { brand } from '@neumae/brand';
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import './globals.css';

export const metadata: Metadata = {
  title: { default: `${brand.name} | AI`, template: `%s · ${brand.name} AI` },
  description: 'Open-source, open-development, open-weight frontier AI, developed together.',
  icons: { icon: brand.assets.symbol },
  // This application is a development preview, not a public launch.
  robots: { index: false, follow: false },
};
const themeBoot = `try{var t=localStorage.getItem('neumae-theme');document.documentElement.dataset.theme=t==='light'||t==='dark'?t:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBoot }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
