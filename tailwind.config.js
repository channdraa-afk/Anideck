/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        nunito: ['Nunito', 'sans-serif'],
      },
      colors: {
        cinema: '#141414',
        surface: '#1D1D1D',
        crimson: '#E50914',
        hairline: '#2A2A2A',
        paper: '#F2F2F2',
        ash: '#9E9E9E',
      },
    },
  },
  plugins: [],
};
