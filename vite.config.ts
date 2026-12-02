import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// react plus tailwind, host true so phones on the same wifi can open the dev server
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { host: true },
})
