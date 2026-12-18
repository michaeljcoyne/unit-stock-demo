"use client";

import { RecoveryScreen } from "@/components/recovery-screen";
import { codeFont, uiFont } from "@/lib/fonts";
import { themeInitScript } from "@/lib/theme";
import "./globals.css";

/** A failure in the root layout itself, which replaces it, so this brings its own <html> and <body>. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en-GB" className={`${uiFont.variable} ${codeFont.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="flex min-h-full flex-col bg-bg text-ink">
        <RecoveryScreen retry={retry} />
      </body>
    </html>
  );
}
