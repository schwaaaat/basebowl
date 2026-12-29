import {defineConfig} from 'vite'
import {execSync} from 'node:child_process'

function buildVersion(){
  let sha='local'
  try{sha=execSync('git rev-parse --short HEAD',{encoding:'utf8'}).trim()||'local'}catch{}
  const now=new Date().toISOString().slice(0,16).replace('T',' ')+' UTC'
  return `build ${sha} · ${now}`
}

// Separate classic script keeps the file:// launch path working without module fetches.
export default defineConfig({
  define:{__BUILD_VERSION__:JSON.stringify(buildVersion())},
  publicDir:false,
  build:{
    emptyOutDir:false,
    lib:{entry:'src/main.ts',name:'Basebowl',formats:['iife'],fileName:()=> 'game.js'}
  }
})
