import type { Metadata, Viewport } from "next";
import { Inter, Lato, Red_Hat_Text, Spline_Sans_Mono } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import "./globals.css";
import { ConvexClientProvider } from "@/components/convex-client-provider";
import { CookieConsentManager } from "@/components/legal/cookie-consent-manager";
import { PwaRegister } from "@/components/pwa-register";
import { FacieStoreProvider } from "@/lib/store";

const inter = Inter({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const redHatText = Red_Hat_Text({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-red-hat-text",
  display: "swap",
});

const lato = Lato({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-lato",
  display: "swap",
});

const splineSansMono = Spline_Sans_Mono({
  subsets: ["latin"],
  weight: ["500"],
  variable: "--font-spline-sans-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Facie — Plan the trip together",
  description:
    "AI-first, chat-native group travel planner with consensus voting, private floor-bound budgets, offline itineraries, and non-custodial expense splits.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Facie Travel",
  },
  icons: {
    icon: "/brand/facie_app_icon_512.png",
    apple: "/brand/facie_app_icon_512.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#F8F9FF",
  width: "device-width",
  initialScale: 1,
};

const TRAVELPAYOUTS_SCRIPT_SRC = "https://tpembars.com/NjEzMDcy.js?t=613072";
const TP_VERIFICATION_COMPLETE = process.env.NEXT_PUBLIC_TP_VERIFIED !== "false";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [locale, messages] = await Promise.all([getLocale(), getMessages()]);

  return (
    <html
      lang={locale}
      className={`${inter.variable} ${redHatText.variable} ${lato.variable} ${splineSansMono.variable} scroll-pb-32 sm:scroll-pb-20`}
    >
      <head>
        {!TP_VERIFICATION_COMPLETE && (
          <script
            async
            data-noptimize="1"
            data-cfasync="false"
            data-wpfc-render="false"
            data-cmp-ab="2"
            src={TRAVELPAYOUTS_SCRIPT_SRC}
          />
        )}
      </head>
      <body className="bg-surface text-on-surface font-sans antialiased min-h-screen flex flex-col selection:bg-primary-container selection:text-on-primary-container">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <PwaRegister />
          <ConvexClientProvider>
            <FacieStoreProvider>{children}</FacieStoreProvider>
          </ConvexClientProvider>
          <CookieConsentManager
            scriptSrc={TRAVELPAYOUTS_SCRIPT_SRC}
            verificationComplete={TP_VERIFICATION_COMPLETE}
          />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
