import type { Metadata } from 'next';
import './globals.css';
import { ERPProvider } from '@/context/ERPContext';
import { ToastProvider } from '@/context/ToastContext';
import { AppShell } from '@/components/layout/AppShell';
import { AppBridge } from '@/components/layout/AppBridge';
import { SelectSearch } from '@/components/ui/SelectSearch';
import { GlassThemeProvider } from '@/components/theme/GlassTheme';
import { THEME_BOOT_SCRIPT } from '@/lib/theme';


export const metadata: Metadata = {
  title: 'UMA Techno Fab ERP',
  description: 'Integrated MTO Manufacturing & Job Traceability ERP System',
  // ?v=2 makes browsers that cached "no icon" for this address fetch the icon again
  icons: {
    icon: [
      { url: '/favicon.ico?v=2', sizes: 'any' },
      { url: '/icon.png?v=2', type: 'image/png', sizes: '192x192' },
    ],
    shortcut: '/favicon.ico?v=2',
    apple: '/icon.png?v=2',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="h-full overflow-hidden crm-app font-sans">
          <GlassThemeProvider>
          <ERPProvider>
            <ToastProvider>
              <AppShell>{children}</AppShell>
              <SelectSearch />
              <AppBridge />
            </ToastProvider>
          </ERPProvider>
          </GlassThemeProvider>
      </body>
    </html>
  );
}
