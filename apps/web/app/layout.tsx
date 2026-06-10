import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SAP Agent Platform",
  description: "AI Web portal for SAP business agent automation"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
