import {BASES,center,type BoardState,type Frame,type Inning} from './contracts'

// Canvas mode for browsers where WebGL2 cannot start.
export function overhead(canvas:HTMLCanvasElement){
  const g=canvas.getContext('2d')!
  let inning:Inning|null=null
  function resize(){canvas.width=innerWidth;canvas.height=innerHeight}
  resize()
  window.addEventListener('resize',resize)
  return {
    setInning(next:Inning){inning=next},
    setBoard(_board:BoardState){},
    update(_f:Frame){},
    draw(f:Frame,_dt:number){
    const w=canvas.width,h=canvas.height
    const scale=Math.min(w/33,h/54)
    g.fillStyle='#0d6958';g.fillRect(0,0,w,h)
    g.save()
    g.translate(w/2,h*.48+12*scale)
    g.scale(scale,scale)
    const disk=(x:number,z:number,r:number,color:string)=>{
      g.fillStyle=color;g.beginPath();g.arc(x,z,r,0,Math.PI*2);g.fill()
    }
    g.lineWidth=5;g.strokeStyle='#cc8856';g.beginPath();g.moveTo(0,0)
    for(const base of BASES){const c=center(base);g.lineTo(c.x,c.z)}
    g.closePath();g.stroke();g.lineWidth=.14;g.strokeStyle='#fff8d6';g.stroke()
    for(const base of BASES){
      const c=center(base)
      disk(c.x,c.z,3,'#e7b47a')
      const occ=inning?.bases[base-1]
      if(occ!==undefined && occ!==null){
        const dead=inning!.deaths.includes(occ)
        disk(c.x*(1-2/Math.hypot(c.x,c.z)),c.z*(1-2/Math.hypot(c.x,c.z)),.65,dead?'#ff563b':'#89edb0')
      }
    }
    for(const p of f.pins){
      const {x,z}=p.pos
      disk(x,z,.43,p.down?'#945635':'#fff7e6')
      if(!p.down)disk(x,z,.21,'#ed4735')
    }
    disk(f.fielder.x,f.fielder.z,.65,'#0c2841')
    disk(f.runner.x,f.runner.z,.78,'#ffdb41')
    disk(f.ball.x,f.ball.z,.6,'#161235')
    disk(f.ball.x-.15,f.ball.z-.15,.16,'#c9b8fe')
    g.restore()
  }}
}
