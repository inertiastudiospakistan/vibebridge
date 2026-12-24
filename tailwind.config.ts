import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#F6F5FB",
        panel: "#FFFFFF",
        surface: "#FFFFFF",
        raised: "#EFEBFF",
        hairline: "#E3DEF5",
        borderStrong: "#C9BFF2",
        ink: "#14122B",
        muted: "#5B5878",
        faint: "#8A87A6",
        brand: "#6D4AFF",
        brandHover: "#5A38E0",
        brandDeep: "#5A38E0",
        brandBlue: "#8B6CFF",
        accent: "#0FBF8F",
        accentInk: "#03251B",
        success: "#0FBF8F",
        danger: "#D92D20",
        dangerFill: "#E5484D",
        coral: "#FF6B6B",
        warning: "#FFB84D",
        warningInk: "#2A1A02",
        focus: "#6D4AFF",
        link: "#5A38E0"
      },
      backgroundImage: {
        "brand-gradient": "linear-gradient(135deg,#5A38E0,#8B6CFF)"
      },
      boxShadow: {
        soft: "0 12px 40px rgba(20,18,43,0.10)",
        card: "0 2px 10px rgba(20,18,43,0.06), 0 16px 44px rgba(20,18,43,0.10)",
        cta: "0 10px 26px rgba(109,74,255,0.38)"
      }
    }
  },
  plugins: []
};
export default config;
