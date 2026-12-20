export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#E8F6EE",
          100: "#D2EEDF",
          200: "#A8DEC2",
          300: "#74C9A0",
          400: "#46B382",
          500: "#1FA06A",
          600: "#188658",
          700: "#146C47",
          800: "#12553A",
          900: "#0F2B21",
        },
        ink: "#0F2B21",
        oat: "#F4F7F4",
        protein: "#4C6FFF",
        fat: "#F7B733",
        carbs: "#EE6A4D",
        canvas: "#F4F7F4",
      },
      boxShadow: {
        soft: "0 1px 2px rgba(15,43,33,0.04)",
        lift: "0 2px 0 rgba(15,43,33,0.04), 0 22px 44px -16px rgba(15,43,33,0.26)",
      },
      borderRadius: { xl2: "1rem", xl3: "1.75rem" },
      fontFamily: {
        sans: ['"Onest Variable"', "ui-sans-serif", "system-ui", "Segoe UI", "sans-serif"],
        display: ['"Onest Variable"', "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ['"Playfair Display Variable"', "Georgia", "serif"],
      },
    },
  },
  plugins: [],
};
