const color = (token) => `rgb(var(--${token}) / <alpha-value>)`;
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    screens: { sm: '640px', md: '768px', lg: '1024px', xl: '1280px', '2xl': '1536px' },
    extend: {
      fontFamily: { sans: ['Be Vietnam Pro', 'system-ui', 'Segoe UI', 'sans-serif'] },
      colors: {
        stu: { blue: color('stu-blue'), darkBlue: color('stu-blue-strong'), orange: color('stu-orange'), lightBlue: color('info-bg') },
        primary: { DEFAULT: color('stu-blue'), strong: color('stu-blue-strong') },
        accent: { DEFAULT: color('stu-orange'), strong: color('stu-orange-strong') },
        canvas: color('canvas'), surface: color('surface'), ink: color('ink'), muted: color('muted'),
        line: color('line'), control: color('control-line'), disabled: color('disabled-bg'),
        info: { DEFAULT: color('info'), bg: color('info-bg') },
        success: { DEFAULT: color('success'), bg: color('success-bg') },
        warning: { DEFAULT: color('warning'), bg: color('warning-bg') },
        danger: { DEFAULT: color('danger'), bg: color('danger-bg') },
      },
      spacing: { 1: 'var(--space-1)', 2: 'var(--space-2)', 3: 'var(--space-3)', 4: 'var(--space-4)', 6: 'var(--space-6)', 8: 'var(--space-8)', 12: 'var(--space-12)', 16: 'var(--space-16)', 11: '44px' },
      borderRadius: { control: 'var(--radius-control)', card: 'var(--radius-card)', dialog: 'var(--radius-dialog)' },
      boxShadow: { control: 'var(--shadow-control)', overlay: 'var(--shadow-overlay)' },
      transitionDuration: { feedback: 'var(--motion-feedback)', menu: 'var(--motion-menu)', dialog: 'var(--motion-dialog)' },
      zIndex: { sticky: '10', menu: '20', scrim: '40', dialog: '50', toast: '60' },
    },
  },
  plugins: [],
};
