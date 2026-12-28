import type { Metadata } from 'next';
import './globals.css';
import './cinematic.css';
import { ThemeProvider } from '@/components/theme-provider';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Toaster } from '@/components/ui/toaster';
import { cn } from '@/lib/utils';
import { CinematicIntro } from '@/components/cinematic-intro';

const introPreflight = `(function () {
  var root = document.documentElement;
  try {
    var shouldPlay = window.location.pathname === "/" &&
      window.sessionStorage.getItem("nysh-intro-seen") !== "seen";
    if (shouldPlay) {
      window.sessionStorage.setItem("nysh-intro-seen", "playing");
      root.dataset.nyshIntro = "pending";
      return;
    }
    root.dataset.nyshIntro = "complete";
  } catch {
    root.dataset.nyshIntro = "unavailable";
  }
})();`;

export const metadata: Metadata = {
  title: 'NYSH',
  description: 'ನೇತಾಜಿ ಯುವ ಸೇನೆ, ಹೋಳೂರು',
  icons: {
    icon: '/logo11.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: introPreflight }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=PT+Sans:ital,wght@0,400;0,700;1,400;1,700&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400..900;1,400..900&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Kannada:wght@400;700&display=swap" rel="stylesheet" />
      </head>
      <body className={cn('font-body antialiased min-h-screen flex flex-col')}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <CinematicIntro />
          <Header />
          <main className="nysh-app-main flex-grow">{children}</main>
          <Footer />
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
