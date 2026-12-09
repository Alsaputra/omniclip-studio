import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// GitHub Pages:
//  - repo `username.github.io`      -> OMNI_BASE='/'
//  - repo biasa (`omniclip-studio`) -> OMNI_BASE='/omniclip-studio/'
// Override tanpa edit file: set env OMNI_BASE sebelum `npm run build`.
const base = process.env.OMNI_BASE ?? "/omniclip-studio/";

export default defineConfig({
  base,
  plugins: [react(), tailwindcss()],
  build: {
    outDir: "dist",
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ["react", "react-dom", "react-router-dom"],
          data: ["@tanstack/react-query"],
          motion: ["motion"],
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
  },
});
