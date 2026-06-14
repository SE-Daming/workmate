/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/renderer/**/*.{js,ts,jsx,tsx}",
    // Use more specific pattern to avoid matching node_modules
    "../../packages/ui/src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Custom colors based on UI style guide
        bg: {
          primary: "#FFFFFF",
          secondary: "#F7F8FA",
          tertiary: "#F0F5F9",
        },
        text: {
          primary: "#1A1A1A",
          secondary: "#6B7280",
          tertiary: "#9CA3AF",
        },
        border: {
          DEFAULT: "#E5E7EB",
          dark: "#D1D5DB",
        },
        success: "#10B981",
      },
      fontFamily: {
        sans: ["-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["JetBrains Mono", "Fira Code", "SF Mono", "Consolas", "monospace"],
      },
    },
  },
  plugins: [],
};
