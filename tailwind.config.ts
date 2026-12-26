import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#FFF8EC",
        panel: "#FFFFFF",
        surface: "#FFFFFF",
        raised: "#EDE8FF",
        hairline: "#E4DCCB",
        borderStrong: "#8A8171",
        ink: "#1B1235",
        muted: "#57506E",
        faint: "#6E6785",
        brand: "#5A32F4",
        brandHover: "#4520C8",
        brandDeep: "#4520C8",
        brandBlue: "#5A32F4",
        accent: "#C8F04B",
        accentInk: "#1B1235",
        success: "#067647",
        danger: "#C81E1E",
        dangerFill: "#C81E1E",
        coral: "#FF6B5E",
        warning: "#FDBA2D",
        warningInk: "#1B1235",
        focus: "#5A32F4",
        link: "#4520C8"
      },
      backgroundImage: {
        "brand-gradient": "linear-gradient(135deg,#5A32F4,#4520C8)"
      },
      fontFamily: {
        sans: ["var(--font-figtree)", "Figtree", "system-ui", '"Segoe UI"', "Roboto", '"Noto Sans"', "sans-serif"],
        display: ["var(--font-bricolage)", '"Bricolage Grotesque"', "var(--font-figtree)", "system-ui", "sans-serif"]
      },
      boxShadow: {
        soft: "0 12px 40px rgba(27,18,53,0.10)",
        card: "0 2px 10px rgba(27,18,53,0.06), 0 16px 44px rgba(27,18,53,0.10)",
        cta: "0 10px 26px rgba(90,50,244,0.38)"
      }
    }
  },
  plugins: []
};
export default config;
