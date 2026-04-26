/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#0a0a0a',
        surface: '#111111',
        card: '#1a1a1a',
        border: '#262626',
        accent: '#22c55e',
        danger: '#ef4444',
        warn: '#eab308',
        text: {
          primary: '#f5f5f5',
          secondary: '#737373'
        }
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif']
      },
      borderRadius: {
        card: '8px',
        btn: '4px'
      },
      transitionDuration: {
        DEFAULT: '150ms'
      },
      keyframes: {
        slideIn: {
          '0%': { transform: 'translateX(20px)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' }
        },
        slideDown: {
          '0%': { transform: 'translateY(-20px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' }
        },
        pulseDot: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.4' }
        }
      },
      animation: {
        slideIn: 'slideIn 200ms ease-out',
        slideDown: 'slideDown 200ms ease-out',
        pulseDot: 'pulseDot 1.5s ease-in-out infinite'
      }
    }
  },
  plugins: []
};
