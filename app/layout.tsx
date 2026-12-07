import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AbhiAI",
  description: "A modular AI platform created by Abhishek.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}