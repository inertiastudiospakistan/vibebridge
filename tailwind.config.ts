import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#080D18",
        panel: "#0F1729",
        surface: "#182640",
        raised: "#203354",
        hairline: "#2A3D63",
        borderStrong: "#4E6FA8",
        ink: "#F4F7FF",
        muted: "#A9BADB",
        faint: "#8498BE",
        brand: "#6D5DF6",
        brandDeep: "#5546D9",
        brandBlue: "#3B5BDB",
        accent: "#2EE6A8",
        accentInk: "#03251B",
        success: "#2EE6A8",
        danger: "#FF8A94",
        dangerFill: "#C92F42",
        warning: "#FFB84D",
        warningInk: "#2A1A02",
        focus: "#9D8FFF",
        link: "#5EEAD4"
      },
      backgroundImage: {
        "brand-gradient": "linear-gradient(135deg,#5546D9,#3B5BDB)"
      },
      boxShadow: {
        soft: "0 8px 30px rgba(0,0,0,0.35)"
      }
    }
  },
  plugins: []
};
export default config;
