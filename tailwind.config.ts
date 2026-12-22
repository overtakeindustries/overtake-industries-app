import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#090909",
        accent: {
          DEFAULT: "#4169E1",
          bright: "#8EAAFF",
          hover: "#3A5BD0",
          deep: "#1E3A8A",
        },
        danger: {
          DEFAULT: "#f87171",
          fill: "#dc2626",
        },
      },
      fontFamily: {
        sans: ["var(--font-assistant)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
