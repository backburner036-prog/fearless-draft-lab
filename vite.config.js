import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// Week 5: relative base so the static build works both at a domain root
// and under the GitHub Pages project subpath (/fearless-draft-lab/),
// without changing `npm run dev` locally.
export default defineConfig({
  plugins: [react()],
  base: './',
})
