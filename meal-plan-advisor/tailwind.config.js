export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: { extend: {
    colors: { forest: { DEFAULT: '#1f4d3a', dark: '#163a2c' }, sage: { DEFAULT: '#a8bfa3', light: '#e4ede1' }, ivory: '#faf7f0', amber2: '#b7791f' },
    fontFamily: { sans: ['"Source Sans 3"', 'system-ui', 'sans-serif'], serif: ['"Source Serif 4"', 'Georgia', 'serif'] }
  } },
  plugins: []
}
