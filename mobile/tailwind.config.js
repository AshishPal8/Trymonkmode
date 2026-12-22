/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
    "./src/app/**/*.{js,jsx,ts,tsx}",
    "./src/components/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        background: "#000000",
        foreground: "#ffffff",
        card: "#0b0b0e",
        "card-foreground": "#ffffff",
        primary: {
          DEFAULT: "#0052ff",
          foreground: "#ffffff",
          dark: "#0047e0",
        },
        secondary: {
          DEFAULT: "#121216",
          foreground: "#ffffff",
        },
        muted: {
          DEFAULT: "#141419",
          foreground: "#a1a1aa",
        },
        accent: {
          DEFAULT: "#181820",
          foreground: "#ffffff",
        },
        destructive: {
          DEFAULT: "#ff5c39",
          foreground: "#ffffff",
        },
        border: "rgba(255, 255, 255, 0.12)",
        input: "rgba(255, 255, 255, 0.14)",
        ring: "#0052ff",
        sidebar: "#060608",
      },
    },
  },
  plugins: [],
};
