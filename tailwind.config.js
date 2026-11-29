/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        kirana: {
          darkGreen: '#0B5D3B',
          forest: '#0F764C',
          emerald: '#10B981',
          mint: '#D1FAE5',
          cream: '#FAF8F3',
          warmGray: '#F3F0E6',
          gold: '#D97706',
          amber: '#F59E0B',
          spice: '#DC2626',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
