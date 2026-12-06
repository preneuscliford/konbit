import { ImageResponse } from "next/og";

// Image de partage par défaut (Facebook, WhatsApp, X, résultats Google) pour
// les pages qui n'ont pas leur propre photo.
export const alt = "Konbit 509 – Ann fè konbit ansanm an Ayiti";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          background: "linear-gradient(135deg, #00209f 0%, #0b1238 100%)",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div
            style={{
              width: 96,
              height: 96,
              borderRadius: 24,
              background: "white",
              color: "#00209f",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 64,
              fontWeight: 800,
            }}
          >
            K
          </div>
          <div style={{ fontSize: 44, fontWeight: 800 }}>Konbit 509</div>
          <div
            style={{
              marginLeft: 8,
              background: "#d21034",
              borderRadius: 999,
              padding: "6px 20px",
              fontSize: 28,
              fontWeight: 800,
            }}
          >
            509
          </div>
        </div>
        <div style={{ display: "flex", marginTop: 48, fontSize: 84, fontWeight: 800, lineHeight: 1.05 }}>
          <span>Ann fè</span>
          <span style={{ color: "#ffd166", margin: "0 22px" }}>konbit</span>
          <span>ansanm</span>
        </div>
        <div style={{ marginTop: 28, fontSize: 36, color: "rgba(255,255,255,0.8)" }}>
          Aplikasyon kominote ayisyen an · Ayiti ak dyaspora
        </div>
        <div style={{ marginTop: 12, fontSize: 30, color: "rgba(255,255,255,0.6)" }}>
          Konbit, biznis ayisyen, enfo jodi a · Gratis, an kreyòl ak an fransè
        </div>
      </div>
    ),
    size,
  );
}
