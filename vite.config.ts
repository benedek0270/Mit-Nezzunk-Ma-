import { defineConfig } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import netlify from '@netlify/vite-plugin-tanstack-start'

const config = defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [
    tailwindcss(),
    // The film catalogue is read from disk at runtime, so it has to ship with the function.
    netlify({ config: { includedFiles: ['data/*.br'] } }),
    tanstackStart(),
    viteReact(),
  ],
})

export default config
