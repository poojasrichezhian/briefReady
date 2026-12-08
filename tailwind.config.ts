import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0F1A2E",
        ink2: "#1A2742",
        paper: "#F6F4EF",
        accent: "#FF6B3D",
        brand: "#4C7DFF",
      },
      fontFamily: { display: ["var(--font-display)", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};
export default config;
