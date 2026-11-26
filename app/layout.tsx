import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Millbrook Furniture Outlet · Unit stock",
  description: "Stock system for a fictional furniture clearance outlet where every item is a one-off unit.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
