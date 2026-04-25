import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx,html}"],
  theme: {
    extend: {
      colors: {
        ink: "#05070A",
        midnight: "#0F1117",
        panel: "#1A1D27",
        panelElevated: "#22263A",
        line: "#30374D",
        snow: "#F1F3F9",
        cloud: "#A8B0C3",
        ember: "#FF7A00",
        gold: "#F4D35E",
        mint: "#48D9A0",
        alert: "#FF5D5D"
      },
      boxShadow: {
        glow: "0 0 40px rgba(255,255,255,0.08)"
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"]
      }
    }
  },
  plugins: []
} satisfies Config;
