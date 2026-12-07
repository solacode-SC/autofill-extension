/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx,html}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'IBM Plex Sans Arabic', 'system-ui', '-apple-system', 'sans-serif'],
        arabic: ['IBM Plex Sans Arabic', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        accent: {
          DEFAULT: 'var(--af-accent)',
          hover: 'var(--af-accent-hover)',
          soft: 'var(--af-accent-soft)',
        },
        surface: {
          DEFAULT: 'var(--af-bg)',
          card: 'var(--af-card)',
          muted: 'var(--af-muted)',
          border: 'var(--af-border)',
        },
        ink: {
          DEFAULT: 'var(--af-fg)',
          muted: 'var(--af-fg-muted)',
        },
      },
      borderRadius: {
        '2xl': '1rem',
      },
    },
  },
  plugins: [],
};
