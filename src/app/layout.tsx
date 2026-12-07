import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
const inter = Inter({ subsets: ["latin", "cyrillic"], variable: "--font-inter" });
const mono = JetBrains_Mono({ subsets: ["latin", "cyrillic"], variable: "--font-mono" });
export const metadata: Metadata = {
  title: "Room OS · ISMD 4C",
  description: "Хичээл эхлэхээс өмнө 4C танхимын компьютер бүр бэлэн эсэхийг AI 10 секундэд шалгаад, эвдэрсэнийг нь өөрөө засна.",
};
export const viewport: Viewport = { themeColor: "#05070d", width: "device-width", initialScale: 1 };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="mn">
      <body className={`${inter.variable} ${mono.variable} font-sans min-h-screen`}>{children}</body>
    </html>
  );
}
