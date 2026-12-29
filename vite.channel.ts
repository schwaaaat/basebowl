import {defineConfig} from 'vite'
import {viteSingleFile} from 'vite-plugin-singlefile'

// A standalone screening copy. No game engine, network fetches or server.
export default defineConfig({
  publicDir:false,
  plugins:[viteSingleFile()],
  build:{emptyOutDir:false,rollupOptions:{input:'channel.html'}}
})
