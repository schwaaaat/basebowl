import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Keep the complete game playable by opening dist/index.html offline.
export default defineConfig({plugins:[viteSingleFile()]})
