import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],

  // 👇 YENİ: ağdaki diğer cihazlardan (telefon) erişim için
  server: {
    host: true,      // 0.0.0.0 üzerinde dinler, yerel ağ IP'sini açar
    port: 5173,
    strictPort: true,
  },

  // 👇 YENİ (opsiyonel): `vite preview` ile build'i telefonda test etmek için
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