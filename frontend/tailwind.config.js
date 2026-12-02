/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: '#1d1d1f',
          soft: '#3a3a3c',
          muted: '#6e6e73',
          subtle: '#8e8e93'
        },
        apple: {
          blue: '#007AFF',
          blueHover: '#0066D6',
          green: '#34C759',
          greenInk: '#1d8338',
          orange: '#FF9500',
          orangeInk: '#b46300',
          red: '#FF3B30',
          purple: '#AF52DE'
        }
      },
      borderRadius: {
        glass: '24px',
        'glass-lg': '28px',
        'glass-md': '18px',
        'glass-sm': '13px'
      },
      boxShadow: {
        'glass-xs': '0 2px 10px rgba(15, 23, 42, 0.03)',
        'glass-sm': '0 8px 24px rgba(15, 23, 42, 0.05)',
        glass: '0 18px 46px rgba(15, 23, 42, 0.075)',
        'glass-lg': '0 30px 72px rgba(15, 23, 42, 0.13)'
      }
    }
  },
  plugins: []
};