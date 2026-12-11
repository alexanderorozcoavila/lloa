/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  darkMode: 'class',
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        midnight: '#101428',
        volt: '#C8F031',
        papel: '#F6F4EE',
        niebla: '#8C93B3',
        lloa: {
          navy: '#101428',
          teal: '#101428',
          canvas: '#F6F4EE',
        },
      },
    },
  },
  plugins: [],
};
