import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Caveat, Kalam } from "next/font/google";
import "./globals.css";
import { TooltipProvider } from "@/components/ui/tooltip";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const caveat = Caveat({
  variable: "--font-caveat",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const kalam = Kalam({
  variable: "--font-kalam",
  subsets: ["latin"],
  weight: ["300", "400", "700"],
});

// The page shrinks when the phone keyboard opens, instead of being pushed off screen.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  interactiveWidget: "resizes-content",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://trymonkmode.in"),
  title: "TryMonkMode | The Operating System for Deep Work & Daily Habits",
  description:
    "Master deep work, atomic habits, task sprint matrix, and financial clarity with TryMonkMode.",
  icons: {
    icon: "/icon.png",
    shortcut: "/icon.png",
    apple: "/icon.png",
  },
  openGraph: {
    title: "TryMonkMode — High-Velocity Productivity & Deep Work",
    description:
      "The all-in-one operating system for deep focus sprints, atomic habit streaks, priority matrix, and financial clarity.",
    url: "https://trymonkmode.in",
    siteName: "TryMonkMode",
    images: [
      {
        url: "/landingimg.png",
        width: 1200,
        height: 630,
        alt: "TryMonkMode — Operating System for Deep Work & Daily Habits",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "TryMonkMode — High-Velocity Productivity & Deep Work",
    description:
      "The all-in-one operating system for deep focus sprints, atomic habit streaks, priority matrix, and financial clarity.",
    images: ["/landingimg.png"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${caveat.variable} ${kalam.variable} h-full antialiased`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                const storedTheme = localStorage.getItem('trymonk_theme') || localStorage.getItem('aura_theme');
                if (storedTheme === 'dark' || (!storedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                  document.documentElement.classList.add('dark');
                  document.documentElement.style.colorScheme = 'dark';
                } else {
                  document.documentElement.classList.remove('dark');
                  document.documentElement.style.colorScheme = 'light';
                }
                // Prevent dragging of any images globally
                document.addEventListener('dragstart', function(e) {
                  var el = e.target;
                  if (el && (el.tagName === 'IMG' || el.tagName === 'PICTURE' || el.tagName === 'SVG' || (el.closest && el.closest('img')))) {
                    e.preventDefault();
                    return false;
                  }
                }, false);
              } catch (e) {}
            `,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground transition-colors duration-200">
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  );
}
