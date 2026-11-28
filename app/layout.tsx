import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "UKAF CRM",
  description: "Deals, introducers and products for UKAF bridging finance",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body>{children}</body>
    </html>
  );
}
