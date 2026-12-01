import type { Metadata } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { PerfMonitor } from "@/components/dev/PerfMonitor";

// Inter 用於一般介面文字；Fraunces 只用在品牌字與標題，襯線字體比全站都用
// 無襯線更有個性，避免看起來像制式的 AI 模板介面。
const inter = Inter({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-inter",
});

const fraunces = Fraunces({
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-fraunces",
});

export const metadata: Metadata = {
  title: "TigerTalk",
  description: "A LibreChat-style chat client built for XAMPP (PHP + MySQL).",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-Hant" className={`${inter.variable} ${fraunces.variable}`}>
      <body style={{ fontFamily: "var(--font-inter), sans-serif" }}>
        <Providers>{children}</Providers>
        {process.env.NODE_ENV === "development" && <PerfMonitor />}
      </body>
    </html>
  );
}
