import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#16202A",
        paper: "#EEF1F0",
        line: "#D9DFDD",
        brand: "#0F4C5C",
        ok: "#1E8E5A",
        warn: "#C9820A",
        bad: "#C23B31",
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-body)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
