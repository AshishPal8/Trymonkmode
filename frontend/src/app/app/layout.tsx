import type { Metadata } from "next";
import { ACCENT_STORAGE_KEY } from "@/lib/themes";

export const metadata: Metadata = {
  title: "TryMonkMode",
  // The app is private: keep it out of search results.
  robots: { index: false, follow: false },
};

// Apply the saved accent colour before the first paint, so a Pro theme
// doesn't flash blue on load. Only known names are allowed through.
const accentScript = `try{var a=localStorage.getItem("${ACCENT_STORAGE_KEY}");if(/^(saffron|ember|lotus|amethyst|matcha|lagoon|bronze|midnight)$/.test(a||""))document.documentElement.setAttribute("data-accent",a)}catch(e){}`;

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: accentScript }} />
      {children}
    </>
  );
}
