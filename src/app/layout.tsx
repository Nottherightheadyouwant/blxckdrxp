import type { Metadata, Viewport } from "next";
import {
  Barlow_Condensed,
  JetBrains_Mono,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0B0A09",
};

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-barlow-condensed",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Black Drop Tattoo Art — Ahmedabad & Mehsana",
    template: "%s | Black Drop Tattoo Art",
  },
  description:
    "Black Drop Tattoo Art studios in Chandkheda, Ahmedabad and Mehsana, Gujarat. Fine line, realism, portraits, neo-traditional, blackwork, script, cover-ups, and body piercing.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${barlowCondensed.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-ink-black text-ink-bone antialiased selection:bg-ink-yellow selection:text-ink-black">
        <div className="film-grain-overlay" aria-hidden="true" />
        {children}
      </body>
    </html>
  );
}
