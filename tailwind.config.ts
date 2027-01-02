import type { Config } from "tailwindcss";

// Every brand utility (bg-crm-brand-700, text-teal-700, bg-blue-600/20 ...) follows the chosen accent.
// Plain rgba() (not color-mix) so the colours also show in older browsers such as Chrome 109 on Windows 7.
const shade = (n: number | string) => `rgba(var(--crm-brand-${n}-rgb), <alpha-value>)`;
const BRAND = {
  50: shade(50), 100: shade(100), 200: shade(200), 300: shade(300), 400: shade(400),
  500: shade(500), 600: shade(600), 700: shade(700), 800: shade(800), 900: shade(900), 950: shade(900),
};

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    // toasts and the confirm dialog: without this their z-[99999] was never made and they sat behind the app bar
    "./src/context/**/*.{js,ts,jsx,tsx,mdx}",
    // shared status/badge colour helpers (e.g. leadStatus.ts)
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        crm: {
          brand: {
            50: shade(50),
            100: shade(100),
            200: shade(200),
            300: shade(300),
            400: shade(400),
            500: shade(500),
            600: shade(600),
            700: shade(700),
            800: shade(800),
            900: shade(900),
          },
          bg: {
            app: "var(--crm-bg-app)",
            sidebar: "var(--crm-bg-sidebar)",
          },
          surface: {
            card: "var(--crm-surface-card)",
            subtle: "var(--crm-surface-subtle)",
          },
          text: {
            primary: "var(--crm-text-primary)",
            secondary: "var(--crm-text-secondary)",
            tertiary: "var(--crm-text-tertiary)",
            inverse: "var(--crm-text-inverse)",
          },
          border: {
            default: "var(--crm-border-default)",
            strong: "var(--crm-border-strong)",
          },
          status: {
            info: "var(--crm-status-info)",
            "info-soft": "var(--crm-status-info-soft)",
            success: "var(--crm-status-success)",
            "success-soft": "var(--crm-status-success-soft)",
            warning: "var(--crm-status-warning)",
            "warning-soft": "var(--crm-status-warning-soft)",
            danger: "var(--crm-status-danger)",
            "danger-soft": "var(--crm-status-danger-soft)",
            inspection: "var(--crm-status-inspection)",
            "inspection-soft": "var(--crm-status-inspection-soft)",
          },
        },
        primary: {
          DEFAULT: "var(--color-primary)",
          hover: "var(--color-primary-hover)",
          light: "var(--color-primary-light)",
          contrast: "var(--color-primary-contrast)",
        },
        accent: {
          DEFAULT: "var(--color-accent)",
          bg: "var(--color-accent-bg)",
        },
        info: {
          DEFAULT: "var(--color-info)",
          bg: "var(--color-info-bg)",
          text: "var(--color-info-text)",
        },
        success: {
          DEFAULT: "var(--color-success)",
          bg: "var(--color-success-bg)",
          text: "var(--color-success-text)",
        },
        danger: {
          DEFAULT: "var(--color-danger)",
          bg: "var(--color-danger-bg)",
          text: "var(--color-danger-text)",
        },
        // no separate purple anywhere: purple / violet / indigo follow the selected theme colour
        purple: { ...BRAND, DEFAULT: "var(--crm-brand-700)", bg: "var(--crm-brand-50)", text: "var(--crm-brand-800)" },
        violet: BRAND,
        fuchsia: BRAND,
        // Legacy utility classes (bg-blue-600, text-indigo-700, bg-teal-600 …) are pinned to the brand teal
        // so older pages stay on-brand; status colours (sky, cyan, orange, pink) keep real Tailwind values.
        indigo: BRAND,
        blue: BRAND,
        teal: BRAND,
        border: "var(--color-border)",
        "bg-app": "var(--color-bg-app)",
        "bg-surface": "var(--color-bg-surface)",
        "bg-sidebar": "var(--color-bg-sidebar)",
        "text-primary": "var(--color-text-primary)",
        "text-secondary": "var(--color-text-secondary)",
        "text-muted": "var(--color-text-muted)",
      },
      borderRadius: {
        crmSm: "var(--crm-radius-sm)",
        crmMd: "var(--crm-radius-md)",
        crmLg: "var(--crm-radius-lg)",
        crmXl: "var(--crm-radius-xl)",
        crmPill: "var(--crm-radius-pill)",
      },
      boxShadow: {
        crmSubtle: "var(--crm-shadow-subtle)",
        crmCard: "var(--crm-shadow-card)",
      },
      fontFamily: {
        sans: ["Inter", "Segoe UI", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "Courier New", "monospace"],
      },
      backgroundImage: {
        "progress-gradient": "var(--gradient-progress)",
      },
    },
  },
  plugins: [],
};

export default config;
