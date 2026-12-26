import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)"],
        mono: ["var(--font-mono)"],
      },
      colors: {
        // Nouvelle identité PAYSTONE : bleu nuit, or champagne, blanc ivoire, gris ardoise
        night: {
          DEFAULT: "#142438",
          deep: "#0d1927",
          soft: "#1b2f47",
          light: "#243c57",
        },
        gold: {
          DEFAULT: "#D9C18E",
          50: "#faf6ed",
          100: "#f2e9d5",
          200: "#e7d6b3",
          300: "#D9C18E",
          400: "#c9ad74",
          500: "#b8995d",
          600: "#9b7f49",
          700: "#7b6338",
          800: "#5c4929",
          900: "#3d301b",
        },
        ivory: "#F5F2EA",
        slate: {
          DEFAULT: "#657487",
          light: "#8b98a8",
          dark: "#4a5768",
        },
      },
      boxShadow: {
        gold: "0 18px 60px -18px rgba(217, 193, 142, 0.35)",
        "gold-sm": "0 10px 30px -12px rgba(217, 193, 142, 0.3)",
        panel: "0 30px 80px -40px rgba(5, 12, 22, 0.9)",
      },
      keyframes: {
        floaty: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-10px)" },
        },
        "pulse-soft": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.45" },
        },
        "glow-drift": {
          "0%, 100%": { transform: "translate3d(0,0,0) scale(1)" },
          "50%": { transform: "translate3d(0,-18px,0) scale(1.06)" },
        },
      },
      animation: {
        floaty: "floaty 6s ease-in-out infinite",
        "floaty-slow": "floaty 8s ease-in-out infinite",
        "pulse-soft": "pulse-soft 2.8s ease-in-out infinite",
        "glow-drift": "glow-drift 9s ease-in-out infinite",
      },
    },
  },
  plugins: [animate],
};

export default config;
