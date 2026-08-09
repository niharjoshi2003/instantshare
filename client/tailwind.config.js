/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Base
        bg: '#050507',
        ink: '#050507',
        surface: '#0a0a14',
        card: '#0f0f1f',
        border: '#1a1a35',
        borderHi: '#2a2a55',

        // Neon palette
        cyan: {
          DEFAULT: '#00f0ff',
          dim: '#0099aa',
          deep: '#00b8c7'
        },
        magenta: {
          DEFAULT: '#ff2e93',
          dim: '#aa1a5e',
          deep: '#cc1f72'
        },
        lime: {
          DEFAULT: '#00ff88',
          dim: '#00aa55'
        },
        amber: {
          DEFAULT: '#ffd24a'
        },

        // Semantic (legacy compat: existing components use accent/danger/warn)
        accent: '#00f0ff',
        danger: '#ff2e93',
        warn: '#ffd24a',
        success: '#00ff88',

        text: {
          primary: '#e6e6f0',
          secondary: '#7a7a99',
          dim: '#4a4a66'
        }
      },
      fontFamily: {
        display: ['Space Grotesk', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: [
          'JetBrains Mono',
          'Geist Mono',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'monospace'
        ]
      },
      borderRadius: {
        card: '12px',
        btn: '6px'
      },
      boxShadow: {
        'glow-cyan': '0 0 20px rgba(0,240,255,0.35), 0 0 40px rgba(0,240,255,0.18)',
        'glow-cyan-soft': '0 0 14px rgba(0,240,255,0.22)',
        'glow-cyan-strong':
          '0 0 24px rgba(0,240,255,0.55), 0 0 60px rgba(0,240,255,0.28), inset 0 0 12px rgba(0,240,255,0.18)',
        'glow-magenta':
          '0 0 20px rgba(255,46,147,0.35), 0 0 40px rgba(255,46,147,0.18)',
        'glow-magenta-soft': '0 0 14px rgba(255,46,147,0.22)',
        'glow-magenta-strong':
          '0 0 24px rgba(255,46,147,0.55), 0 0 60px rgba(255,46,147,0.28), inset 0 0 12px rgba(255,46,147,0.18)',
        'glow-lime': '0 0 16px rgba(0,255,136,0.35)',
        'glow-amber': '0 0 16px rgba(255,210,74,0.35)',
        'glow-amber-soft': '0 0 14px rgba(255,210,74,0.22)',
        'neon-edge':
          'inset 0 0 0 1px rgba(0,240,255,0.25), 0 0 18px rgba(0,240,255,0.10)'
      },
      transitionDuration: {
        DEFAULT: '180ms'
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
        fadeUp: {
          '0%': { transform: 'translateY(12px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' }
        },
        pulseDot: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.4' }
        },
        scan: {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(100vh)' }
        },
        flicker: {
          '0%, 100%': { opacity: '1' },
          '41.99%': { opacity: '1' },
          '42%': { opacity: '0' },
          '43%': { opacity: '0' },
          '43.01%': { opacity: '1' },
          '47.99%': { opacity: '1' },
          '48%': { opacity: '0' },
          '49%': { opacity: '0' },
          '49.01%': { opacity: '1' }
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' }
        },
        meshShift: {
          '0%, 100%': { transform: 'translate(0%, 0%) scale(1)' },
          '33%': { transform: 'translate(8%, -6%) scale(1.05)' },
          '66%': { transform: 'translate(-6%, 8%) scale(0.97)' }
        },
        packet: {
          '0%': { offsetDistance: '0%', opacity: '0' },
          '10%': { opacity: '1' },
          '90%': { opacity: '1' },
          '100%': { offsetDistance: '100%', opacity: '0' }
        },
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' }
        },
        gridDrift: {
          '0%': { backgroundPosition: '0px 0px' },
          '100%': { backgroundPosition: '32px 32px' }
        },
        glowBreath: {
          '0%, 100%': { filter: 'drop-shadow(0 0 6px currentColor)' },
          '50%': { filter: 'drop-shadow(0 0 18px currentColor)' }
        },
        glitch: {
          '0%, 100%': { transform: 'translate(0)' },
          '20%': { transform: 'translate(-1px, 1px)' },
          '40%': { transform: 'translate(1px, -1px)' },
          '60%': { transform: 'translate(-1px, -1px)' },
          '80%': { transform: 'translate(1px, 1px)' }
        }
      },
      animation: {
        slideIn: 'slideIn 200ms ease-out',
        slideDown: 'slideDown 200ms ease-out',
        fadeUp: 'fadeUp 360ms cubic-bezier(0.22, 1, 0.36, 1) both',
        pulseDot: 'pulseDot 1.5s ease-in-out infinite',
        scan: 'scan 6s linear infinite',
        flicker: 'flicker 4s linear infinite',
        float: 'float 5s ease-in-out infinite',
        meshShift: 'meshShift 18s ease-in-out infinite',
        marquee: 'marquee 35s linear infinite',
        gridDrift: 'gridDrift 8s linear infinite',
        glowBreath: 'glowBreath 3.5s ease-in-out infinite',
        glitch: 'glitch 200ms ease-in-out infinite'
      },
      backgroundImage: {
        'cyan-magenta':
          'linear-gradient(135deg, #00f0ff 0%, #ff2e93 100%)',
        'magenta-cyan':
          'linear-gradient(135deg, #ff2e93 0%, #00f0ff 100%)',
        'mesh-hero':
          'radial-gradient(at 20% 20%, rgba(0,240,255,0.18) 0px, transparent 45%), radial-gradient(at 80% 30%, rgba(255,46,147,0.16) 0px, transparent 45%), radial-gradient(at 60% 80%, rgba(0,255,136,0.10) 0px, transparent 50%)'
      }
    }
  },
  plugins: []
};
