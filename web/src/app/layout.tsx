import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { THEME_SCRIPT } from "@/components/theme/theme";
import Toaster from "@/components/Toaster";
import { KEYWORDS, SITE_NAME } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

// Titres et descriptions en kreyòl avec les mots que les gens tapent aussi en
// français (« konbit », « Haïti », « diaspora ») ; détails dans lib/seo.ts.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: "Konbit 509 – Ann fè konbit ansanm an Ayiti | Konbit Haïti",
    template: "%s · Konbit 509",
  },
  description:
    "Konbit 509, aplikasyon kominote ayisyen an : lanse yon konbit, rasanble moun pou aji ansanm an Ayiti kou nan dyaspora a, jwenn sèvis ak pwodui nan mache a (marketplace Haïti). Gratis, an kreyòl ak an fransè.",
  keywords: KEYWORDS,
  openGraph: {
    siteName: SITE_NAME,
    locale: "ht_HT",
    alternateLocale: ["fr_FR", "fr_HT"],
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ht"
      className={`${poppins.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <AuthProvider>
          {children}
          <Toaster />
        </AuthProvider>
        {/* Mesure d'audience Vercel : pages vues anonymes, sans cookie. */}
        <Analytics />
      </body>
    </html>
  );
}
