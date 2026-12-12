import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "E-Commerce Order Insights 3D",
  description:
    "3D Analytics Dashboard, Blind-Spot & Serial-Number Tracker, Warehouse Damage Claims, and AI Insights Assistant.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased selection:bg-blue-500/30 selection:text-white">{children}</body>
    </html>
  );
}
