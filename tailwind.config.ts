import type { Config } from "tailwindcss";

const BRAND = {
  50: "#F0FDFA", 100: "#CCFBF1", 200: "#99F6E4", 300: "#5EEAD4", 400: "#2DD4BF",
  500: "#14B8A6", 600: "#0D9488", 700: "#0F766E", 800: "#115E59", 900: "#134E4A", 950: "#042F2E",
};

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        crm: {
          brand: {
            50: "var(--crm-brand-50)",
            100: "var(--crm-brand-100)",
            200: "var(--crm-brand-200)",
            300: "var(--crm-brand-300)",
            400: "var(--crm-brand-400)",
            500: "var(--crm-brand-500)",
            600: "var(--crm-brand-600)",
            700: "var(--crm-brand-700)",
            800: "var(--crm-brand-800)",
            900: "var(--crm-brand-900)",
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
        purple: {
          DEFAULT: "var(--color-purple)",
          bg: "var(--color-purple-bg)",
          text: "var(--color-purple-text)",
        },
        // Legacy utility classes (bg-blue-600, text-indigo-700, bg-teal-600 …) are pinned to the brand teal
        // so older pages stay on-brand; status colours (sky, cyan, violet, orange, pink) keep real Tailwind values.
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
