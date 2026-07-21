/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#16233B', soft: '#3A4A68' },   // bleu nuit "console d'audit"
        scan: { DEFAULT: '#0E9384', dark: '#0B7568' },  // vert-scan (accent unique)
        paper: '#F6F7F9',
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        body: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
