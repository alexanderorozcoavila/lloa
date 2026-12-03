/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  darkMode: 'class',
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        lloa: {
          navy: '#0F2942',
          teal: '#0D9488',
          canvas: '#F8FAFC',
        },
      },
    },
  },
  plugins: [],
};
