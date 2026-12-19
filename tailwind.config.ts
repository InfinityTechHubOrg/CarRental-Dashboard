import type { Config } from "tailwindcss";

const rgb = (v: string) => `rgb(var(${v}) / <alpha-value>)`;

const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: rgb("--background"),
        surface: rgb("--surface"),
        "surface-2": rgb("--surface-2"),
        foreground: rgb("--foreground"),
        muted: rgb("--muted"),
        subtle: rgb("--subtle"),
        line: rgb("--line"),
        gold: rgb("--gold"),
        teal: rgb("--teal"),
        crimson: rgb("--crimson"),
        amber: rgb("--amber"),
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        display: ["var(--font-sora)", "var(--font-inter)", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      letterSpacing: {
        tightest: "-0.04em",
      },
      borderRadius: {
        sm: "6px",
        DEFAULT: "8px",
        md: "10px",
        lg: "12px",
        xl: "14px",
        "2xl": "18px",
      },
      keyframes: {
        shimmer: {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(100%)" },
        },
        "pulse-ring": {
          "0%": { transform: "scale(0.6)", opacity: "0.7" },
          "100%": { transform: "scale(2.4)", opacity: "0" },
        },
        "glow-pulse": {
          "0%,100%": { opacity: "0.35" },
          "50%": { opacity: "0.8" },
        },
        "flash-row": {
          "0%": { backgroundColor: "rgb(var(--gold) / 0.22)" },
          "100%": { backgroundColor: "transparent" },
        },
        "flash-cell": {
          "0%": { color: "rgb(var(--gold))", textShadow: "0 0 12px rgb(var(--gold) / 0.6)" },
          "100%": {},
        },
      },
      animation: {
        shimmer: "shimmer 1.6s ease-in-out infinite",
        "pulse-ring": "pulse-ring 2s cubic-bezier(0.2,0.6,0.4,1) infinite",
        "glow-pulse": "glow-pulse 2.8s ease-in-out infinite",
        "flash-row": "flash-row 2.2s ease-out",
        "flash-cell": "flash-cell 1.2s ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
