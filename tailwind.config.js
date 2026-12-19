/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: {
          50: '#FFFDF9',
          100: '#FFF8EE',
          200: '#FDEED8',
          300: '#F6DFBE',
        },
        wood: {
          100: '#F3E5D0',
          200: '#E5CFAF',
          400: '#C59F72',
          600: '#8F6A42',
          800: '#5A4026',
        },
      },
      fontFamily: {
        sans: [
          '"PingFang SC"',
          '"Hiragino Sans GB"',
          '"Nunito"',
          '"Rounded Mplus 1c"',
          'system-ui',
          '-apple-system',
          'sans-serif',
        ],
      },
      boxShadow: {
        soft: '0 8px 30px rgba(143, 106, 66, 0.10)',
        card: '0 10px 26px -6px rgba(143, 106, 66, 0.14)',
        pill: '0 4px 14px rgba(143, 106, 66, 0.12)',
      },
    },
  },
  plugins: [],
};
