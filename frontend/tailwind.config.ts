import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./visuales/**/*.{js,ts,jsx,tsx,css}", // Aquí detectará tu carpeta visuales
  ],
  theme: {
    extend: {},
  },
  plugins: [],
};
export default config;