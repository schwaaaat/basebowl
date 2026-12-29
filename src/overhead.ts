import {BASES,center,type BoardState,type Frame,type Inning} from './contracts'

// Both lenses follow the live ball through the pickup, then let a missed spare
// roll away. Latch the closest pass so a rebound can't drag us off the bag.
export function followPlay(){
  let contact=Infinity,release=Infinity,nearest=Infinity,passed=false
  return {
    get contactTick(){return contact},
    update(f:Frame){
      if(!f.tick){
        contact=release=nearest=Infinity
        passed=false
      }
      for(const e of f.events){
        if(e.kind==='contact')contact=e.tick
        if(e.kind==='return')release=e.tick
      }
      if(f.base && f.tick>=release){
        const c=center(f.base)
        const d=Math.hypot(f.ball.x-c.x,f.ball.z-c.z)
        nearest=Math.min(nearest,d)
        if(d>nearest+1.1 || f.tick-release>155)passed=true
      }
    },
    // Extents along the screen's right and near axes in metres. Bring in
    // the runner on the final leg, including the park's inset bag and slide.
    race(f:Frame,yaw:number){
      const c=center(f.base!),sin=Math.sin(yaw),cos=Math.cos(yaw)
      let left=-2.25,right=2.25,far=-2.25,near=2.25
      function include(x:number,z:number,pad:number){
        const u=(x-c.x)*cos-(z-c.z)*sin,v=(x-c.x)*sin+(z-c.z)*cos
        left=Math.min(left,u-pad);right=Math.max(right,u+pad)
        far=Math.min(far,v-pad);near=Math.max(near,v+pad)
      }
      if(!passed && !f.play)include(f.ball.x,f.ball.z,f.tick<release?1.65:1)
      const dx=f.runner.x-c.x,dz=f.runner.z-c.z
      const gap=Math.hypot(dx,dz)
      const enter=Math.max(0,Math.min(1,(10-gap)/4))
      if(enter>0){
        const len=Math.hypot(c.x,c.z)
        const inset=1.98*Math.max(0,1-gap/(f.base===1?12:8))
        const t=enter*enter*(3-2*enter)
        include(c.x+(dx-c.x/len*inset)*t,c.z+(dz-c.z/len*inset)*t,f.dive?2.45:1.1)
      }
      const u=(left+right)/2,v=(far+near)/2
      return {x:c.x+u*cos+v*sin,z:c.z-u*sin+v*cos,width:right-left,depth:near-far}
    }
  }
}

// Canvas mode for browsers where WebGL2 cannot start.
export function overhead(canvas:HTMLCanvasElement){
  const g=canvas.getContext('2d')!
  let inning:Inning|null=null
  function resize(){
    const ratio=Math.min(2,devicePixelRatio)
    canvas.width=innerWidth*ratio;canvas.height=innerHeight*ratio
    g.setTransform(ratio,0,0,ratio,0,0)
  }
  resize()
  window.addEventListener('resize',resize)
  return {
    setInning(next:Inning){inning=next},
    setBoard(_board:BoardState){},
    update(_f:Frame){},
    draw(f:Frame,_dt:number){
    const w=innerWidth,h=innerHeight
    const scale=Math.min(w/34,h/56)
    g.fillStyle='#0d6958';g.fillRect(0,0,w,h)
    g.save()
    g.translate(w/2,h*.72)
    g.scale(scale,scale)
    const disk=(x:number,z:number,r:number,color:string)=>{
      g.fillStyle=color;g.beginPath();g.arc(x,z,r,0,Math.PI*2);g.fill()
    }
    g.strokeStyle='#ffffff09';g.lineWidth=2.5
    for(let x=-40;x<=40;x+=5){
      g.beginPath();g.moveTo(x-20,6);g.lineTo(x+20,-40);g.stroke()
    }
    g.strokeStyle='#fff8d6';g.lineWidth=.12
    g.beginPath();g.arc(0,0,37,-Math.PI*.77,-Math.PI*.23);g.stroke()
    g.fillStyle='#dba26c';g.fillRect(-1.2,-15,2.4,15)
    g.lineWidth=5;g.strokeStyle='#cc8856';g.beginPath();g.moveTo(0,0)
    for(const base of BASES){const c=center(base);g.lineTo(c.x,c.z)}
    g.closePath();g.stroke();g.lineWidth=.14;g.strokeStyle='#fff8d6';g.stroke()
    g.font='bold 1.2px sans-serif';g.textAlign='center';g.textBaseline='middle'
    for(const base of BASES){
      const c=center(base)
      disk(c.x,c.z,3,'#e7b47a')
      const occ=inning?.bases[base-1]
      if(occ!==undefined && occ!==null){
        const dead=inning!.deaths.includes(occ)
        const x=c.x+Math.sign(c.x||1)*3.4,z=c.z+1
        disk(x,z,1.15,'#101f32')
        disk(x,z,.93,dead?'#ff8066':'#89edb0')
        g.fillStyle='#101f32';g.fillText(String(occ),x,z)
      }
    }
    for(const p of f.pins){
      const {x,z}=p.pos
      disk(x,z,.43,p.down?'#945635':'#fff7e6')
      if(!p.down)disk(x,z,.21,'#ed4735')
    }
    const {x,z}=f.fielder
    disk(x,z,1.07,'#fff8d6')
    disk(x,z,.9,'#0c2841')
    g.fillStyle='#fff8d6'
    g.fillText(f.shift==='left'?'◀':f.shift==='right'?'▶':'F',x,z)
    g.save()
    g.translate(f.runner.x,f.runner.z)
    if(f.dive && f.base){
      const from=f.base===1?{x:0,z:0}:center(f.base===2?1:2)
      const to=center(f.base)
      g.rotate(Math.atan2(to.z-from.z,to.x-from.x))
      const good=f.dive.quality==='perfect'
      g.fillStyle=good?'#35e8ff80':'#ff947f80'
      g.fillRect(-3.2,-.58,3.2,1.16)
      g.fillStyle='#fff9e5'
      g.fillRect(-1.7,-.45,1.7,.9)
      for(const y of [-.65,.45])g.fillRect(-.65,y,1.75,.2)
    }
    disk(0,0,.93,'#101f32')
    disk(0,0,.74,'#ffdb41')
    g.restore()
    const ball=f.ball,air=Math.min(1,ball.y/10)
    disk(ball.x,ball.z,.78+air*.28,'#04162855')
    const by=ball.z-air*1.6
    disk(ball.x,by,.73+air*.28,'#fff9e5')
    disk(ball.x,by,.6+air*.28,'#161235')
    disk(ball.x-.15,by-.15,.16,'#c9b8fe')
    g.restore()
  }}
}
