import type { Config } from "tailwindcss";

const hsl = (v: string) => `hsl(var(${v}) / <alpha-value>)`;

export default {
  darkMode: ["class"],
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./views/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
    "./context/**/*.{js,jsx,ts,tsx}",
    "./hooks/**/*.{js,jsx,ts,tsx}",
    "./lib/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "1rem",
    },
    extend: {
      screens: {
        xs: "400px",
      },
      borderRadius: {
        "4xl": "2rem",
        "3xl": "1.5rem",
        "2xl": "1.125rem",
        xl: "0.875rem",
        lg: "0.75rem",
        md: "0.625rem",
        sm: "0.375rem",
      },
      colors: {
        background: hsl("--background"),
        foreground: hsl("--foreground"),
        border: hsl("--border"),
        input: hsl("--input"),
        ring: hsl("--ring"),
        card: {
          DEFAULT: hsl("--card"),
          foreground: hsl("--card-foreground"),
          border: hsl("--border"),
        },
        popover: {
          DEFAULT: hsl("--popover"),
          foreground: hsl("--popover-foreground"),
          border: hsl("--border"),
        },
        primary: {
          DEFAULT: hsl("--primary"),
          foreground: hsl("--primary-foreground"),
          soft: hsl("--primary-soft"),
        },
        secondary: {
          DEFAULT: hsl("--secondary"),
          foreground: hsl("--secondary-foreground"),
        },
        muted: {
          DEFAULT: hsl("--muted"),
          foreground: hsl("--muted-foreground"),
        },
        accent: {
          DEFAULT: hsl("--accent"),
          foreground: hsl("--accent-foreground"),
        },
        destructive: {
          DEFAULT: hsl("--destructive"),
          foreground: hsl("--destructive-foreground"),
        },
        success: {
          DEFAULT: hsl("--success"),
          foreground: hsl("--success-foreground"),
        },
        warning: {
          DEFAULT: hsl("--warning"),
          foreground: hsl("--warning-foreground"),
        },
        info: {
          DEFAULT: hsl("--info"),
          foreground: hsl("--info-foreground"),
        },
        violet: {
          DEFAULT: hsl("--violet"),
        },
        chart: {
          "1": hsl("--chart-1"),
          "2": hsl("--chart-2"),
          "3": hsl("--chart-3"),
          "4": hsl("--chart-4"),
          "5": hsl("--chart-5"),
        },
        sidebar: {
          DEFAULT: hsl("--sidebar"),
          foreground: hsl("--sidebar-foreground"),
          border: hsl("--sidebar-border"),
          ring: hsl("--ring"),
        },
        "sidebar-primary": {
          DEFAULT: hsl("--primary"),
          foreground: hsl("--primary-foreground"),
        },
        "sidebar-accent": {
          DEFAULT: hsl("--sidebar-accent"),
          foreground: hsl("--sidebar-accent-foreground"),
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        xs: "var(--shadow-xs)",
        sm: "var(--shadow-sm)",
        DEFAULT: "var(--shadow-sm)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-lg)",
        xl: "var(--shadow-xl)",
        glow: "0 8px 24px -6px hsl(var(--primary) / 0.45)",
      },
      spacing: {
        "safe-b": "env(safe-area-inset-bottom)",
        "safe-t": "env(safe-area-inset-top)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "collapsible-down": {
          from: { height: "0", opacity: "0" },
          to: { height: "var(--radix-collapsible-content-height)", opacity: "1" },
        },
        "collapsible-up": {
          from: { height: "var(--radix-collapsible-content-height)", opacity: "1" },
          to: { height: "0", opacity: "0" },
        },
        "fade-up": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "page-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
        bell: {
          "0%, 100%": { transform: "rotate(0)" },
          "25%": { transform: "rotate(14deg)" },
          "75%": { transform: "rotate(-14deg)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "collapsible-down": "collapsible-down 0.25s cubic-bezier(0.32, 0.72, 0, 1)",
        "collapsible-up": "collapsible-up 0.2s ease-in",
        "fade-up": "fade-up 0.4s cubic-bezier(0.32, 0.72, 0, 1) both",
        // opacity only + no fill: a lingering transform would trap position:fixed children
        "page-in": "page-in 0.35s ease-out",
        shimmer: "shimmer 1.6s infinite",
      },
      transitionTimingFunction: {
        spring: "cubic-bezier(0.32, 0.72, 0, 1)",
      },
    },
  },
  plugins: [require("tailwindcss-animate"), require("@tailwindcss/typography")],
} satisfies Config;
