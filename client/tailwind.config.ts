import type { Config } from "tailwindcss";

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#fff7ed",
          100: "#ffedd5",
          300: "#fdba74",
          400: "#ff873f",
          500: "#fd752f",
          600: "#eb6423",
          700: "#c34d16"
        }
      },
      fontFamily: {
        sans: ["Site Roboto", "ui-sans-serif", "system-ui", "sans-serif"],
        brand: ["Hemi Head", "Arial Black", "Arial Narrow", "sans-serif"]
      },
      boxShadow: {
        soft: "0 18px 45px rgba(15, 23, 42, 0.08)",
        "soft-dark": "0 18px 45px rgba(0, 0, 0, 0.28)"
      }
    }
  },
  plugins: []
} satisfies Config;
