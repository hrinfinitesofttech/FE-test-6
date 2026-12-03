import type { Metadata } from 'next';
import './globals.css';
import { ERPProvider } from '@/context/ERPContext';
import { ToastProvider } from '@/context/ToastContext';
import { ClientThemeProvider } from '@/components/theme/ClientThemeProvider';
import { AppShell } from '@/components/layout/AppShell';
import { GlassThemeProvider, THEME_BOOT_SCRIPT } from '@/components/theme/GlassTheme';


export const metadata: Metadata = {
  title: 'UMA Techno Fab ERP',
  description: 'Integrated MTO Manufacturing & Job Traceability ERP System',
  icons: {
    icon: '/favicon.ico',
    shortcut: '/favicon.ico',
    apple: '/icon.png',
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
        <ClientThemeProvider clientThemeId="umaPremium">
          <GlassThemeProvider>
          <ERPProvider>
            <ToastProvider>
              <AppShell>{children}</AppShell>
            </ToastProvider>
          </ERPProvider>
          </GlassThemeProvider>
        </ClientThemeProvider>
      </body>
    </html>
  );
}
