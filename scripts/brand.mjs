import {Resvg} from '@resvg/resvg-js'
import {writeFileSync as write} from 'node:fs'
const dir='public/brand/'
const paper='#fff2cf', ink='#071b18', red='#ed432c'
const svg=(w,h,body)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'">'+body+'</svg>'
const path=(d,fill)=>'<path fill-rule="evenodd" fill="'+fill+'" d="'+d+'"/>'
function mark(mono=false,tiny=false){
 const stitches=['','translate(100) scale(-1 1)'].map(t=>'<g transform="'+t+'">'+
 (tiny?path('M10 21Q32 51 10 79L5 68Q17 50 5 32Z',red):
 '<path d="M12 21Q36 50 12 79 M10 31l10 -5 M14 40l11 -4 M16 50h12 M14 60l11 4 M10 69l10 5" fill="none" stroke="'+(mono?'black':red)+'" stroke-width="4"/>')+'</g>').join('')
 const holes='<path d="M29 37a8 9 0 1 0 16 0a8 9 0 1 0 -16 0 M55 37a8 9 0 1 0 16 0a8 9 0 1 0 -16 0 M39 64a11 13 0 1 0 22 0a11 13 0 1 0 -22 0" fill="'+(mono?'black':ink)+'"/>'
 const disk='<circle cx="50" cy="50" r="49" fill="'+(mono?'white':paper)+'"/>'
 return mono?'<mask id="cut">'+disk+stitches+holes+'</mask><g mask="url(#cut)">'+disk+'</g>':disk+stitches+holes
}
const glyphs={
 B:[69,'M0 0H56L68 12V40L59 49L69 59V87L56 100H0ZM24 19V40H44V19ZM24 59V81H44V59Z'],
 A:[74,'M0 100L16 0H57L74 100H48L46 82H27L25 100ZM29 62H44L37 16Z'],
 S:[65,'M0 12L12 0H54L65 11V32H41V20H24V38L55 44L65 54V88L53 100H12L0 88V66H24V80H41V61L10 55L0 45Z'],
 E:[60,'M0 0H60V21H25V39H54V59H25V79H60V100H0Z'],
 O:[100,''],
 W:[100,'M0 0H25L29 69L39 0H61L71 69L75 0H100L88 100H58L50 52L42 100H12Z'],
 L:[58,'M0 0H25V78H58V100H0Z']
}
function logo(mono){
 let x=0
 const letters=[...'BASEBOWL'].map(c=>{
 const [w,d]=glyphs[c], left=x
 x+=w+5
 return '<g transform="translate('+left+')">'+(c==='O'?mark(mono):path(d,mono?'white':paper))+'</g>'
 }).join('')
 return '<g transform="translate(20 4) skewX(-10)">'+letters+path('M0 112Q292 102 630 113Q275 115 0 134Z',mono?'white':red)+'</g>'
}
function png(data,width,name){
 const buf=new Resvg(data,{fitTo:{mode:'width',value:width}}).render().asPng()
 write(dir+name+'.png',buf)
 return buf
}
for(const mono of [false,true]){
 const suffix=mono?'-mono.svg':'.svg'
 write(dir+'ball'+suffix,svg(100,100,mark(mono)))
 write(dir+'basebowl'+suffix,svg(654,140,logo(mono)))
}
const small=svg(100,100,mark(false,true))
write(dir+'small.svg',small)
const sizes=[16,32,180,192,512]
const images=sizes.map(n=>png(n===16?small:svg(100,100,mark()),n,'ball-'+n))
const header=Buffer.alloc(38)
header[2]=1;header[4]=2
for(let i=0;i<2;i++){
 const k=6+i*16
 header[k]=header[k+1]=sizes[i];header[k+4]=1;header[k+6]=32
 header.writeUInt32LE(images[i].length,k+8)
 header.writeUInt32LE(38+(i?images[0].length:0),k+12)
}
write('public/favicon.ico',Buffer.concat([header,...images.slice(0,2)]))
png(svg(128,128,'<rect width="128" height="128" fill="'+ink+'"/><g transform="translate(14 14)">'+mark()+'</g>'),512,'maskable')
