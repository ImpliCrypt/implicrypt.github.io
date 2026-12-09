import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { contributors } from './scripts/contributors'
import { thirdPartyLicenses } from './scripts/third-party-licenses'
import { repository } from './src/repository'

export default defineConfig({
  base: './',
  plugins: [react(), thirdPartyLicenses(), contributors({ repository })],
})
