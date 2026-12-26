import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Paystone — Des cartes virtuelles pour chaque paiement",
    template: "%s · Paystone",
  },
  description:
    "Paystone émet des cartes bancaires virtuelles réutilisables ou à usage unique, avec plafonds sur mesure, gel instantané et suivi des paiements. Propulsé par Stripe Issuing.",
  applicationName: "Paystone",
  keywords: ["cartes virtuelles", "paiement en ligne", "Stripe Issuing", "carte à usage unique", "Paystone"],
  authors: [{ name: "Paystone" }],
  openGraph: {
    title: "Paystone — Des cartes virtuelles pour chaque paiement",
    description:
      "Cartes virtuelles réutilisables ou à usage unique, plafonds sur mesure et gel instantané. Propulsé par Stripe Issuing.",
    type: "website",
    locale: "fr_FR",
    siteName: "Paystone",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body className="min-h-screen bg-black font-sans text-white antialiased">
        {children}
        <Toaster
          position="bottom-right"
          theme="dark"
          closeButton
          toastOptions={{
            style: {
              background: "#0c0c0c",
              border: "1px solid rgba(255,255,255,0.12)",
              color: "#ffffff",
              borderRadius: "16px",
              fontFamily: "var(--font-sans)",
            },
          }}
        />
      </body>
    </html>
  );
}
