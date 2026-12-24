import { ImageResponse } from "next/og";

// Share-safe OG image (WhatsApp-first): brand gradient, plain words, no
// people/photos. 1200x630 per OpenGraph spec.
export const runtime = "edge";
export const alt = "VibeBridge — talk to strangers online, no sign-up, moderated, 18+";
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
          padding: "72px",
          background: "linear-gradient(135deg, #080D18 0%, #0F1729 45%, #5546D9 130%)",
          color: "#F4F7FF",
          fontFamily: "sans-serif"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "22px",
              height: "22px",
              borderRadius: "999px",
              background: "#2EE6A8"
            }}
          />
          <div style={{ fontSize: "44px", fontWeight: 800, letterSpacing: "-1px" }}>VibeBridge</div>
        </div>
        <div style={{ marginTop: "36px", fontSize: "68px", fontWeight: 800, lineHeight: 1.08, maxWidth: "950px" }}>
          Talk to strangers online. Keep the good ones.
        </div>
        <div style={{ marginTop: "28px", fontSize: "32px", color: "#A9BADB", maxWidth: "900px", lineHeight: 1.35 }}>
          Free random chat with filters — no sign-up, text-first, moderated. Adults 18+ only.
        </div>
      </div>
    ),
    { ...size }
  );
}
