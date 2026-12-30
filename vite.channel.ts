import {defineConfig} from 'vite'
import {viteSingleFile} from 'vite-plugin-singlefile'
import {buildVersion} from './build-version'

// The Channel 07 screening room. One file, opened in a frame by the game or on its own.
export default defineConfig({
  define:{__BUILD_VERSION__:JSON.stringify(buildVersion())},
  publicDir:false,
  plugins:[viteSingleFile()],
  build:{emptyOutDir:false,rollupOptions:{input:'channel.html'}}
})
