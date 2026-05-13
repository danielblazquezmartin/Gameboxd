import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./componentes/**/*.{js,ts,jsx,tsx,mdx,css}",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
};
export default config;