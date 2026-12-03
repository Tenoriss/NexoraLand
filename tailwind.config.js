/** @type {import('tailwindcss').Config} */
export default {
  content: ['./client/index.html', './client/src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        teal: {
          DEFAULT: '#00687A',
          dark: '#003641',
          deep: '#073B45',
          bright: '#00A7C4',
          mist: '#DDF4F6',
        },
        lime: {
          DEFAULT: '#C1F283',
          dark: '#426905',
        },
        sand: '#F4E8C8',
        ink: '#18343B',
      },
      fontFamily: {
        display: ['Englebert', 'cursive'],
        body: ['Capriola', 'system-ui', 'sans-serif'],
        mono: ['"Source Code Pro"', 'monospace'],
      },
      boxShadow: {
        soft: '0 16px 45px rgba(0, 54, 65, 0.12)',
        button: '0 5px 0 #003641',
        'button-lime': '0 5px 0 #426905',
      },
      borderRadius: {
        blob: '2rem 2rem 2.8rem 2rem',
      },
    },
  },
  plugins: [],
};