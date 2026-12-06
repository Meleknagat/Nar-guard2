import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const display = Big_Shoulders({
  variable: "--font-display",
  subsets: ["latin"],
  axes: ["opsz"],
});

const serif = Instrument_Serif({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: "Nar-Guard V1 — Détection précoce des départs de feu en forêt",
  description:
    "Expérience 3D interactive du prototype IoT Nar-Guard : capteurs, radio LoRa 868 MHz, passerelle et Raspberry Pi. Modélisation 3D du matériel réel, de l’architecture, et simulation clairement identifiée.",
};

export const viewport: Viewport = {
  themeColor: "#050907",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} ${display.variable} ${serif.variable} antialiased`}
    >
      <body>{children}</body>
    </html>
  );
}
