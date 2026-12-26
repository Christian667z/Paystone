import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "PAYSTONE — Portefeuille et cartes virtuelles";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: "linear-gradient(135deg, #142438 0%, #0d1927 65%, #1b2f47 100%)",
          color: "#F5F2EA",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 16,
              background: "#D9C18E",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#142438",
              fontSize: 34,
              fontWeight: 800,
            }}
          >
            P
          </div>
          <div style={{ display: "flex", fontSize: 34, fontWeight: 700, letterSpacing: -1 }}>
            Paystone<span style={{ color: "#D9C18E" }}>.</span>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 68, fontWeight: 700, lineHeight: 1.08, letterSpacing: -2 }}>
            <div style={{ display: "flex" }}>Votre portefeuille,</div>
            <div style={{ display: "flex", color: "#D9C18E" }}>vos cartes virtuelles.</div>
          </div>
          <div style={{ display: "flex", fontSize: 26, color: "#F5F2EA", opacity: 0.65 }}>
            HTG / USD · Ledger à double entrée · Cartes à usage unique
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 18, color: "#D9C18E" }}>
          <div style={{ width: 64, height: 2, background: "#D9C18E" }} />
          PAYSTONE · Plateforme financière
        </div>
      </div>
    ),
    size,
  );
}
