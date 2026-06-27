import './globals.css';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  title: 'TradingChart Pro',
  description: 'Professional trading chart with indicators and drawing tools',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark h-full">
      <body className={`${inter.variable} font-sans h-full overflow-hidden bg-[#131722]`}>
        {children}
      </body>
    </html>
  );
}
