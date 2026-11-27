"use client";

import { THEME_STORAGE_KEY } from "@/lib/theme";

function effectiveTheme(): "light" | "dark" {
  const chosen = document.documentElement.dataset.theme;
  if (chosen === "light" || chosen === "dark") return chosen;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/**
 * The Light/Dark pill. With no stored choice the theme follows the system; pressing this
 * stores an explicit theme. Labels name the theme it switches to; CSS (`.when-light`,
 * `.when-dark`) shows the right one, so the server render never disagrees with the client.
 */
export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  function toggle() {
    const next = effectiveTheme() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage can be blocked; the theme still applies for this page.
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className="flex h-8 shrink-0 cursor-pointer items-center rounded-full border border-line px-2.5 text-meta font-medium text-ink2 hover:bg-sunken hover:text-ink"
    >
      <span
        aria-hidden
        className="size-3 rounded-full border-[1.5px] border-current bg-[linear-gradient(90deg,currentColor_50%,transparent_50%)]"
      />
      <span className="when-light">
        <span aria-hidden className={compact ? "ml-1.5 hidden wide:inline" : "ml-1.5"}>
          Dark
        </span>
        <span className="sr-only">Switch to dark theme</span>
      </span>
      <span className="when-dark">
        <span aria-hidden className={compact ? "ml-1.5 hidden wide:inline" : "ml-1.5"}>
          Light
        </span>
        <span className="sr-only">Switch to light theme</span>
      </span>
    </button>
  );
}
