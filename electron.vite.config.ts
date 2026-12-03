import { resolve } from 'path'
import { realpathSync } from 'fs'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { tanstackRouter } from '@tanstack/router-plugin/vite'

// From a lowercase `c:\` folder, Vite on Windows can pick up one file as both c:/ and C:/ and
// bundle it twice, splitting module state such as the avatar server and SettingsConfig.
process.chdir(realpathSync.native(process.cwd()))

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()]
  },
  preload: {
    plugins: [externalizeDepsPlugin()]
  },
  renderer: {
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src')
      }
    },
    plugins: [tanstackRouter(), react(), tailwindcss()]
  }
})
