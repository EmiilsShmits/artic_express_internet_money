/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        canvas: '#F6F7F9',
        surface: '#FFFFFF',
        ink: '#0E131A',
        muted: '#535D6C',
        hairline: '#E2E6EC',
        accent: '#0F5EFE',
        accentHover: '#0A49CC',
        emeraldInk: '#0D8A5B',
        amberInk: '#B8620B',
        roseInk: '#C42B3E',
      },
    },
  },
  plugins: [],
};
