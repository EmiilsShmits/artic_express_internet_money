import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";
import { BRAND } from "@/ux/brand";
import { SessionProvider } from "@/ux/session";
import { Header } from "@/components/Header";
import { DemoBar } from "@/components/DemoBar";

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  axes: ["SOFT", "opsz"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: `${BRAND.name} · ${BRAND.promise}`,
  description:
    "We look at your business and show you where you are losing customers, what to fix first, and who can fix it for you.",
};

export const viewport: Viewport = {
  themeColor: "#edf6ff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${inter.variable} h-full`}
    >
      <body className="flex min-h-full flex-col">
        <SessionProvider>
          <Header />
          <main className="flex flex-1 flex-col">{children}</main>
          {BRAND.showDemoBar && <DemoBar />}
        </SessionProvider>
      </body>
    </html>
  );
}
