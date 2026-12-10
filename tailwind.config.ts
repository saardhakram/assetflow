import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-plus-jakarta)', 'sans-serif'],
      },
      colors: {
        border: '#E5ECE8',
        input: '#E5ECE8',
        ring: '#34C79A',
        background: '#F6F9F7',
        foreground: '#1C2B26',
        primary: {
          DEFAULT: '#087F5B',
          foreground: '#FFFFFF',
        },
        secondary: {
          DEFAULT: '#EEF1F0',
          foreground: '#1C2B26',
        },
        muted: {
          DEFAULT: '#F6F9F7',
          foreground: '#5F6F68',
        },
        accent: {
          DEFAULT: '#E3F6EE',
          foreground: '#087F5B',
        },
        destructive: {
          DEFAULT: '#B23A0E',
          foreground: '#FFFFFF',
        },
        card: {
          DEFAULT: '#FFFFFF',
          foreground: '#1C2B26',
        },
        popover: {
          DEFAULT: '#FFFFFF',
          foreground: '#1C2B26',
        },
        brand: {
          mint: '#34C79A',
          primary: '#087F5B',
        },
        tint: {
          mint: '#E3F6EE',
          sky: '#E0F1FF',
          butter: '#FFF6DC',
          peach: '#FFE9DE',
        },
      },
      borderRadius: {
        card: '18px',
        lg: '14px',
        md: '12px',
        sm: '8px',
      },
    },
  },
  plugins: [],
};

export default config;
