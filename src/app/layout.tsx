import type { Metadata } from "next";
import { Fraunces, JetBrains_Mono, Newsreader } from "next/font/google";
import type { ReactNode } from "react";
import { Providers } from "@/components/providers";
import { TopBar } from "@/components/top-bar";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-fraunces",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
});

export const metadata: Metadata = {
  title: "the forum — saved posts",
  description: "Course forum with saved posts",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  // lang/dir are managed client-side by <Providers> when the locale changes;
  // suppressHydrationWarning covers the persisted-locale case.
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${fraunces.variable} ${newsreader.variable} ${jetbrains.variable}`}
      >
        <Providers>
          <TopBar />
          <main className="shell">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
