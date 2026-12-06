import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Skinstric",
  description: "Explore the Skinstric experience.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
