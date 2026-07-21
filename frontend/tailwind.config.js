/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#20264C',
          light:   '#2F3970',
          accent:  '#4F5BAB',
          50:  '#EDEEF4',
          100: '#D1D4E2',
          200: '#A4ABC5',
          300: '#7782A8',
          400: '#4A5B8B',
          500: '#20264C',
          600: '#1A1F40',
          700: '#141833',
          800: '#0D1126',
          900: '#070919',
        },
        ink: {
          bg:       '#0E1117',
          surface:  '#161B22',
          surface2: '#1B222C',
          border:   '#30363D',
          text:     '#E6EDF3',
          muted:    '#8B949E',
        },
        signal: {
          ok:   '#3FB950',
          warn: '#F0883E',
          bad:  '#F85149',
          info: '#58A6FF',
        },
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', '"SF Mono"', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
};
