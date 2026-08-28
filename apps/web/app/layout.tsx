import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SAP 智能业务平台",
  description: "面向企业业务流程的智能协同工作平台"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
