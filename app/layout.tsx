import './globals.css';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'X-Vault Admin', description: 'Secure X-Vault administration' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
