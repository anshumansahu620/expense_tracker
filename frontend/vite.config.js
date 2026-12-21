import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

function resolveBackendTarget() {
  if (process.env.VITE_API_URL) {
    return process.env.VITE_API_URL
  }

  const __dirname = path.dirname(fileURLToPath(import.meta.url))
  const backendEnvPath = path.resolve(__dirname, '../backend/.env')

  try {
    const envContent = fs.readFileSync(backendEnvPath, 'utf8')
    const match = envContent.match(/^PORT\s*=\s*(\d+)/m)
    if (match) {
      return `http://localhost:${match[1]}`
    }
  } catch {
    // Fall back to default backend port if .env is unavailable
  }

  return 'http://localhost:5000'
}

const proxyConfig = {
  '/api': {
    target: resolveBackendTarget(),
    changeOrigin: true,
  },
}

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react()],
  server: {
    proxy: proxyConfig,
  },
  preview: {
    proxy: proxyConfig,
  },
})
