import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Indonesians.id — Auto Social Post Generator",
  description:
    "Generate otomatis konten Instagram dan TikTok dari artikel Indonesians.id",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
