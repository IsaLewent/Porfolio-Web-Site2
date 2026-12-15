import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],

  server: {
    host: true,
    port: 5175,
    strictPort: true,
  },

  preview: {
    host: true,
    port: 4173,
  },

  esbuild: {
    jsxInject: `import React from 'react'`,
  },
  build: {
    target: "es2020",
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (
              id.includes("three") ||
              id.includes("@react-three") ||
              id.includes("three-stdlib")
            ) {
              return "three-vendor";
            }
            if (id.includes("gsap")) {
              return "gsap-vendor";
            }
            if (id.includes("react-dom") || id.includes("react/")) {
              return "react-vendor";
            }
          }
        },
      },
    },
  },
});