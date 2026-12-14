/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: { 950: '#050507', 900: '#09090c', 850: '#0e0e12', 800: '#131318', 700: '#1b1b22', 600: '#26262f', 500: '#3a3a46' },
        brand: { 300: '#ff8a92', 400: '#ff4d5a', 500: '#e50914', 600: '#b20710', 700: '#7d0409' },
        gold: { 300: '#ffe39a', 400: '#f5c451', 500: '#e0a82e' },
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', 'system-ui', 'sans-serif'],
        sans: ['Manrope', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(229,9,20,.35), 0 10px 40px -10px rgba(229,9,20,.55)',
        card: '0 30px 60px -20px rgba(0,0,0,.8)',
      },
      keyframes: {
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        marquee: { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(-50%)' } },
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-8px)' } },
        aurora: { '0%,100%': { transform: 'translate(0,0) scale(1)' }, '50%': { transform: 'translate(4%, -6%) scale(1.15)' } },
        kenburns: { from: { transform: 'scale(1.02)' }, to: { transform: 'scale(1.12)' } },
        sheen: { '0%': { transform: 'translateX(-120%) skewX(-20deg)' }, '60%,100%': { transform: 'translateX(220%) skewX(-20deg)' } },
      },
      animation: {
        shimmer: 'shimmer 1.6s infinite',
        marquee: 'marquee 40s linear infinite',
        float: 'float 5s ease-in-out infinite',
        aurora: 'aurora 14s ease-in-out infinite',
        kenburns: 'kenburns 12s ease-out forwards',
        sheen: 'sheen 3.5s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
