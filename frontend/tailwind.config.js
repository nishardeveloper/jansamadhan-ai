/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#16233E",
        marigold: "#D98E2B",
        paper: "#EEF1F6",
        surface: "#FFFFFF",
        banyan: "#2F7A4D",
        brick: "#B23B3B",
        slatewick: "#6B7280",
        status: {
          submitted: "#6B7280",
          assigned: "#D98E2B",
          progress: "#2A6F97",
          resolved: "#2F7A4D",
          rejected: "#B23B3B",
          reopened: "#8B5CF6",
        },
      },
      fontFamily: {
        display: ["Fraunces", "ui-serif", "Georgia", "serif"],
        body: ["IBM Plex Sans", "IBM Plex Sans Devanagari", "ui-sans-serif", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
}
