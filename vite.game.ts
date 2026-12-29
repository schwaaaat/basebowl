import {defineConfig} from 'vite'

// Separate classic script keeps the file:// launch path working without module fetches.
export default defineConfig({
  publicDir:false,
  build:{
    emptyOutDir:false,
    lib:{entry:'src/main.ts',name:'Basebowl',formats:['iife'],fileName:()=> 'game.js'}
  }
})
