import type { Metadata } from "next";
import { Hanken_Grotesk, JetBrains_Mono } from "next/font/google";
import { roleHintScript } from "@/lib/role-hint";
import { themeInitScript } from "@/lib/theme";
import "./globals.css";

const uiFont = Hanken_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ui",
});

const codeFont = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-code",
});

export const metadata: Metadata = {
  title: "Millbrook Furniture Outlet · Unit stock",
  description: "Stock system for a fictional furniture clearance outlet where every item is a one-off unit.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The head script sets data-theme and data-role before React hydrates, hence suppressHydrationWarning.
    <html lang="en-GB" className={`${uiFont.variable} ${codeFont.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript + roleHintScript }} />
      </head>
      <body className="flex min-h-full flex-col bg-bg text-ink">{children}</body>
    </html>
  );
}
