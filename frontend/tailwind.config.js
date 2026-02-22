/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: '#FF6B35', light: '#FF8C61', dark: '#E55A24' },
        secondary: { DEFAULT: '#004E89', light: '#1A6BAF', dark: '#003A66' },
        success: '#2ECC71',
        warning: '#F39C12',
        danger: '#E74C3C',
        surface: '#F8F9FA',
      },
    },
  },
  plugins: [],
}
