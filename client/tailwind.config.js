export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#EAF8F1",
          100: "#D0F0E1",
          200: "#A3E1C4",
          300: "#6FCBA2",
          400: "#40B484",
          500: "#22A06B",
          600: "#1A8556",
          700: "#166B47",
          800: "#14553A",
          900: "#0F4230",
        },
        canvas: "#F7FAF8",
      },
      boxShadow: {
        soft: "0 1px 2px rgba(16,40,28,0.04), 0 6px 20px rgba(16,40,28,0.06)",
        lift: "0 2px 4px rgba(16,40,28,0.06), 0 14px 32px rgba(16,40,28,0.10)",
      },
      borderRadius: { xl2: "1.25rem" },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
    },
  },
  plugins: [],
};
