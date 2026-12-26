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
        // Palette de marque Paystone
        jet: "#000000",
        soft: "#ffffff",
        flame: {
          DEFAULT: "#fe5101",
          50: "#fff4ee",
          100: "#ffe4d5",
          200: "#ffc4a3",
          300: "#ff9c6b",
          400: "#ff7a3d",
          500: "#fe5101",
          600: "#e04600",
          700: "#b83700",
          800: "#8a2a00",
          900: "#5c1c00",
        },
        // Neutres dérivés du noir et du blanc (élévations, bordures)
        ink: {
          950: "#000000",
          900: "#050505",
          850: "#080808",
          800: "#0c0c0c",
          700: "#121212",
          600: "#1a1a1a",
          500: "#242424",
        },
      },
      boxShadow: {
        flame: "0 18px 60px -18px rgba(254, 81, 1, 0.65)",
        "flame-sm": "0 10px 30px -12px rgba(254, 81, 1, 0.55)",
        panel: "0 30px 80px -40px rgba(0, 0, 0, 0.9)",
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
