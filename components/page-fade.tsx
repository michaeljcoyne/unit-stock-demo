import { ViewTransition, type ReactNode } from "react";

/**
 * A page's content, cross-faded in 150ms when the route changes (the `page-fade` rules in
 * app/globals.css). It wraps each page rather than the layout: a layout stays mounted across
 * navigations, so it never enters or exits. `default="none"` keeps updates inside the page, such as a
 * filter change or a skeleton giving way to the content, from animating.
 */
export function PageFade({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page-fade" exit="page-fade" default="none">
      {children}
    </ViewTransition>
  );
}
