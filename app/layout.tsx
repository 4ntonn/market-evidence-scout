import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Market Evidence Scout — find mispriced prediction markets",
  description:
    "Scans live Polymarket odds and compares them against dated, sourced evidence to find markets whose price looks wrong — with a calibrated probability and the sources behind it.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
