import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [
      react({
        babel: {
          plugins: [['babel-plugin-react-compiler']],
        },
      }),
    ],
    define: {
      'import.meta.env.VITE_AZURE_OCR_ENDPOINT': JSON.stringify(env.VITE_AZURE_OCR_ENDPOINT),
      'import.meta.env.VITE_AZURE_OCR_KEY': JSON.stringify(env.VITE_AZURE_OCR_KEY),
    }
  }
})
