import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// base './' lets the built site run from any folder or static host (S3, CloudFront, Netlify, GitHub Pages).
export default defineConfig({ base: './', plugins: [react()] })
