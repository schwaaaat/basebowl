import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { readFileSync } from 'node:fs'

// Keep the complete game playable by opening dist/index.html offline.
export default defineConfig({
  // Runtime imports ship ESM. Serving them directly avoids a Windows lock
  // when Vite swaps the prebundle directory on the first page load.
  optimizeDeps:{noDiscovery:true,include:[]},
  plugins:[viteSingleFile(),{
    name:'bundled-notices',
    apply:'build',
    transformIndexHtml(html){
      const notices=['three','@dimforge/rapier3d-compat','@fontsource/barlow','@fontsource/barlow-condensed']
        .map(pkg=>pkg+'\n'+readFileSync('node_modules/'+pkg+'/LICENSE','utf8')).join('\n\n')
      return html.replace('</body>',()=>'<pre hidden>'+notices.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</pre></body>')
    }
  }]
})
