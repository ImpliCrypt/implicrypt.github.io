import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { thirdPartyLicenses } from './scripts/third-party-licenses'

export default defineConfig({
  base: './',
  plugins: [react(), thirdPartyLicenses()],
})
