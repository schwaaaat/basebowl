import {defineConfig} from 'vite'
import {buildVersion} from './build-version'

// Separate classic script keeps the file:// launch path working without module fetches.
export default defineConfig({
  define:{__BUILD_VERSION__:JSON.stringify(buildVersion())},
  publicDir:false,
  build:{
    emptyOutDir:false,
    lib:{entry:'src/main.ts',name:'Basebowl',formats:['iife'],fileName:()=> 'game.js'}
  }
})
