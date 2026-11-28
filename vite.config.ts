import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

import { dadosPlugin } from "./server/dados-plugin.ts"

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), dadosPlugin(import.meta.dirname)],
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
})
