import tailwindcssAnimate from 'tailwindcss-animate';

/** @type {import('tailwindcss').Config} */
const config = {
  darkMode: ["class"],
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: { "2xl": "1400px" },
    },
    extend: {
      // Font families mirror the CSS vars in globals.css (--font-display / --font-body).
      fontFamily: {
        display: ['var(--font-display)'],
        sans: ['var(--font-body)'],
        numeric: ['var(--font-numeric)'],
        serif: ['var(--font-serif)'],
      },
      colors: {
        border: "var(--border)",
        primary: "var(--primary)",
        accent: "var(--accent)",
        checked: "var(--checked)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [tailwindcssAnimate],
};

export default config;
