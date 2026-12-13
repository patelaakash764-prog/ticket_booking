/** Design tokens: "box office" — ink navy, cool paper, signal yellow price stubs, one violet for action. */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#15172B',
        paper: '#EDEFF6',
        stub: '#FFD84D',
        violet: { DEFAULT: '#4B3FE0', dark: '#3A30B8', soft: '#E4E1FB' },
        ok: '#14855A',
        danger: '#D6364B',
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'system-ui', 'sans-serif'],
        sans: ['"DM Sans"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
