type Ink = string | CanvasGradient
export const sat = (n:number) => Math.min(1, Math.max(0,n))
export function ease(n:number) {
  const u = sat(n)
  return u*u*(3-2*u)
}
export const mix = (a:number,b:number,t:number) => a+(b-a)*t
export const dark = '#081129'
export const white = '#fffae2'
export const gold = '#ffce42'
export const mint = '#beff91'
export const black = '#031a19'

export function broadcastArt(c:CanvasRenderingContext2D) {
  function transform(x:number,y:number,s=1,a=0) {
    c.save()
    c.translate(x,y)
    c.rotate(a)
    c.scale(s,s)
  }
  function box(x:number,y:number,w:number,h:number,fill:Ink) {
    c.fillStyle=fill
    c.fillRect(x,y,w,h)
  }
  function paint(fill:Ink|null,stroke?:Ink,width=2) {
    if(fill) { c.fillStyle=fill; c.fill() }
    if(stroke) { c.lineWidth=width; c.strokeStyle=stroke; c.stroke() }
  }
  function oval(x:number,y:number,rx:number,ry:number,fill:Ink|null,stroke?:Ink,width=2) {
    c.beginPath()
    // Endpoints of a shrinking ellipse can undershoot zero by an ulp.
    c.ellipse(x,y,Math.max(0,rx),Math.max(0,ry),0,0,Math.PI*2)
    paint(fill,stroke,width)
  }
  function path(d:string, fill:Ink|null,stroke?:Ink,width=2) {
    const p = new Path2D(d)
    if(fill) { c.fillStyle=fill; c.fill(p) }
    if(stroke) { c.lineWidth=width; c.strokeStyle=stroke; c.stroke(p) }
  }
  function line(x:number,y:number,u:number,v:number,ink:Ink,width=1) {
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(u,v)
    paint(null,ink,width)
  }
  function blend(g:CanvasGradient,colors:string[]) {
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col))
    return g
  }
  const vertical = (a:number,b:number,...inks:string[]) => blend(c.createLinearGradient(0,a,0,b),inks)
  const radial = (x:number,y:number,r:number,...inks:string[]) => blend(c.createRadialGradient(x,y,0,x,y,r),inks)
  function label(s:string,x:number,y:number,size:number,col:string,max=340,font='Impact, sans-serif',stroke?:string) {
    c.font=(font.startsWith('Impact')?'normal ':'900 ')+size+'px '+font
    c.textAlign='center'
    c.textBaseline='middle'
    if(stroke) { c.strokeStyle=stroke; c.lineWidth=size*.135; c.strokeText(s,x,y,max) }
    c.fillStyle=col
    c.fillText(s,x,y,max)
  }
  const mono = 'Consolas, monospace'

  return { transform,box,oval,line,path,vertical,radial,label,mono,paint,blend }
}
