import {episodes} from './channel'
import {renderBowlingFrame} from './bowlingScreen'
import {playFoley} from './foley'
import './wildlifeAudio'

const el=(id:string)=>document.getElementById(id)!
const screen=el('screen') as HTMLCanvasElement
const ctx=screen.getContext('2d')!
ctx.scale(3,3)
const slider=el('seek') as HTMLInputElement, filter=el('filter') as HTMLSelectElement
const play=el('play'), list=el('list')
let items=episodes, index=0, time=0, epoch=0, running=false, muted=false, loop=false
let frame=0, mixer:AudioContext|undefined, stopSound:(()=>void)|undefined
const number=(i:number)=>String(i+1).padStart(2,'0')
const opts=()=>({episode:items[index]})
function draw(){
  renderBowlingFrame(ctx,'short',time,360,270,opts())
  slider.value=String(Math.round(1000*time))
  el('time').textContent=(time*items[index].duration/1000).toFixed(1)+' / '+(items[index].duration/1000)+'s'
}
function sound(){
  stopSound?.()
  stopSound=undefined
  if(!muted&&running&&window.AudioContext){
    mixer??=new AudioContext()
    if(mixer.state==='suspended')void mixer.resume()
    stopSound=playFoley(mixer,mixer.destination,items[index].sound,time*items[index].duration/1000)
  }
}
function step(now:number){
  if(!running)return
  time=Math.max(0,(now-epoch)/items[index].duration)
  if(time>=1){
    if(loop || index+1<items.length)start(loop?index:index+1)
    else {pause();time=.79;draw();play.textContent='Replay'}
    return
  }
  draw()
  frame=requestAnimationFrame(step)
}
function pause(){
  cancelAnimationFrame(frame)
  running=false
  play.textContent='Play'
  sound()
}
function start(i:number,at=0,run=true){
  pause()
  index=(i+items.length)%items.length
  time=at
  el('slug').textContent=number(index)+' / '+items.length+'   '+items[index].series
  const active=list.children[index] as HTMLElement
  list.querySelector('[aria-current]')?.removeAttribute('aria-current')
  active.setAttribute('aria-current','true')
  if(active.offsetTop<list.scrollTop||active.offsetTop+active.offsetHeight>list.scrollTop+list.clientHeight)
    list.scrollTop=Math.max(0,active.offsetTop-5)
  draw()
  if(!run)return
  running=true
  play.textContent='Pause'
  sound()
  epoch=performance.now()-time*items[index].duration
  frame=requestAnimationFrame(step)
}
function library(){
  pause()
  items=episodes.filter(e=>!filter.value||e.series===filter.value)
  list.replaceChildren()
  el('count').textContent=items.length+' shorts'
  list.style.position='relative'
  items.forEach((episode,i)=>{
    const button=document.createElement('button')
    button.setAttribute('aria-label','Play '+episode.series+' short '+(i+1))
    const canvas=document.createElement('canvas')
    canvas.width=360
    canvas.height=270
    renderBowlingFrame(canvas.getContext('2d')!,'short',.21,360,270,{episode})
    const badge=document.createElement('span')
    badge.className='tag'
    badge.textContent=number(i)
    button.append(canvas,badge)
    button.onclick=()=>start(i)
    list.append(button)
  })
  start(0,0,false)
  // Keep the opening still clean of tracking noise.
  renderBowlingFrame(ctx,'short',.16,360,270,opts())
}
function toggle(){
  if(running)pause()
  else if(play.textContent==='Replay')start(0)
  else start(index,time>=.915?0:time)
}
for(const series of new Set(episodes.map(e=>e.series)))filter.add(new Option(series,series))
filter.onchange=library
el('prev').onclick=()=>start(index-1)
el('next').onclick=()=>start(index+1)
play.onclick=screen.onclick=toggle
el('loop').onclick=()=>{
  loop=!loop
  el('loop').setAttribute('aria-pressed',String(loop))
  el('loop').textContent=loop?'Looping':'Loop one'
}
el('sound').onclick=()=>{
  muted=!muted
  el('sound').setAttribute('aria-pressed',String(muted))
  el('sound').textContent=muted?'Unmute':'Mute'
  sound()
}
let resume=false
slider.oninput=()=>{
  resume ||= running
  pause()
  time=Number(slider.value)/1000
  draw()
}
slider.onchange=()=>{
  if(resume)start(index,time)
  resume=false
}
document.addEventListener('keydown',event=>{
  if(event.target===slider||event.target===filter)return
  if(event.key==='ArrowLeft')start(index-1)
  if(event.key==='ArrowRight')start(index+1)
  if(event.key===' '&&!(event.target instanceof HTMLButtonElement)){event.preventDefault();toggle()}
})
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
window.addEventListener('pagehide',()=>{pause();void mixer?.close();mixer=undefined})
library()
