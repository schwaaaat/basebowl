import './channel.css'
import {episodes,type Episode} from './channel'
import {renderBowlingFrame} from './bowlingScreen'
import {playFoley} from './foley'
import {CLUES,agreeing,asSignal,signal,tuneIn} from './channelLock'
import {BUILD_VERSION} from './version'
import type {PadKey} from './screening'
import './wildlifeAudio'

const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
const body=document.body, embedded=window.parent!==window
const screen=el<HTMLCanvasElement>('screen'), monitor=el('monitor'), ctx=screen.getContext('2d')!
const seek=el<HTMLInputElement>('seek'), search=el<HTMLInputElement>('search'), filter=el<HTMLSelectElement>('filter')
const play=el<HTMLButtonElement>('play'), list=el('list')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
function read(key:string){try{return localStorage.getItem('dbl.'+key)}catch{return null}}
function save(key:string,value:string){try{localStorage.setItem('dbl.'+key,value)}catch{}}
const tell=(word:string)=>{if(embedded)window.parent.postMessage({channel07:word},'*')}
const seconds=(ms:number)=>Math.floor(ms/60000)+':'+String(Math.round(ms/1000)%60).padStart(2,'0')

// Leaving
function leave(){
  pause()
  if(embedded)tell('close')
  else location.href='./index.html'
}
el('back').onclick=leave
el('build').textContent=BUILD_VERSION

// Picture. Draw at the size it is shown, and back off if the device cannot keep up.
const W=360,H=270
let scale=1, quality=1
function paint(episode:Episode,t:number){
  ctx.setTransform(scale,0,0,scale,0,0)
  renderBowlingFrame(ctx,'short',t,W,H,{episode})
}
function resize(){
  const wide=monitor.clientWidth*Math.min(devicePixelRatio||1,3)
  const next=Math.max(.75,Math.min(3,wide/W)*quality)
  if(Math.abs(next-scale)<.02&&screen.width===Math.round(W*scale))return
  scale=next
  screen.width=Math.round(W*scale)
  screen.height=Math.round(H*scale)
  if(!running)still()
}
let pace=16,counted=0,before=0,settled=false
function tune(ms:number){
  pace+=.08*(ms-pace)
  if(settled||++counted<45)return
  counted=0
  if(before&&pace>before*.9){quality=Math.min(1,quality/.7);settled=true;resize()} // A smaller picture did not help.
  else if(pace>25&&quality>.5){before=pace;quality*=.7;resize()}
  else if(before)settled=true
}

// Sound
let mixer:AudioContext|undefined, volume:GainNode|undefined, stopSound:(()=>void)|undefined
let muted=read('mute')==='1'
function speaker(){
  if(!window.AudioContext)return
  if(!mixer){
    mixer=new AudioContext()
    volume=mixer.createGain()
    const level=Number(read('volume')??100)/100
    volume.gain.value=Number.isFinite(level)?Math.max(0,Math.min(1,level)):1
    volume.connect(mixer.destination)
  }
  if(mixer.state!=='running')void mixer.resume().catch(()=>{})
  return mixer
}
function listen(){
  stopSound?.()
  stopSound=undefined
  if(muted||!running)return
  const out=speaker()
  if(out)stopSound=playFoley(out,volume!,items[index].sound,time*items[index].duration/1000)
}
function blip(notes:number[]){
  if(muted)return
  const out=speaker()
  notes.forEach((f,i)=>{
    if(!out)return
    const at=out.currentTime+i*.11, tone=out.createOscillator(), gain=out.createGain()
    tone.type='triangle'
    tone.frequency.value=f
    gain.gain.setValueAtTime(.0001,at)
    gain.gain.exponentialRampToValueAtTime(.16,at+.012)
    gain.gain.exponentialRampToValueAtTime(.0001,at+.2)
    tone.connect(gain).connect(volume!)
    tone.start(at)
    tone.stop(at+.22)
  })
}

// Playback
const seen=new Set<string>()
try{for(const title of JSON.parse(read('channel07.seen')??'[]'))if(typeof title==='string')seen.add(title)}catch{}
let items:Episode[]=episodes, index=0, time=0, epoch=0, running=false, loop=false, shuffle=false, finished=false
let frame=0, last=0
const trail:Episode[]=[]
const cards=new Map<Episode,HTMLButtonElement>()
const OPENING=.16 // Past the tracking noise.
function progress(){
  const total=items[index].duration
  seek.value=String(Math.round(1000*time))
  seek.setAttribute('aria-valuetext',seconds(time*total)+' of '+seconds(total))
  el('time').textContent=seconds(time*total)+' / '+seconds(total)
}
function still(){
  if(body.dataset.locked!==undefined)snow()
  else if(items.length)paint(items[index],time||OPENING)
}
function label(){
  play.setAttribute('aria-label',running?'Pause':finished?'Replay':'Play')
  body.toggleAttribute('data-running',running)
}
function pause(){
  cancelAnimationFrame(frame)
  running=false
  stopSound?.()
  stopSound=undefined
  label()
  wake()
}
function step(now:number){
  if(!running)return
  time=Math.max(0,(now-epoch)/items[index].duration)
  if(last)tune(now-last)
  last=now
  if(time>=.8)watched(items[index])
  if(time>=1){
    const next=following()
    if(loop)start(index)
    else if(next>=0)start(next)
    else{pause();finished=true;time=.79;still();progress();label()}
    return
  }
  paint(items[index],time)
  progress()
  frame=requestAnimationFrame(step)
}
function following(){
  if(!shuffle)return index+1<items.length?index+1:-1
  if(items.length<2)return -1
  const fresh=items.filter((e,i)=>i!==index&&!seen.has(e.title)), pool=fresh.length?fresh:items.filter((_,i)=>i!==index)
  return items.indexOf(pool[Math.floor(Math.random()*pool.length)])
}
function start(i:number,at=0,run=true,remember=true){
  if(!items.length)return
  pause()
  finished=false
  const old=items[index]
  index=(i+items.length)%items.length
  const now=items[index]
  if(remember&&old&&old!==now){trail.push(old);if(trail.length>300)trail.shift()}
  time=at
  el('name').textContent=now.title
  el('slug').textContent=now.series+' · '+(index+1)+' of '+items.length
  list.querySelector('[aria-current]')?.removeAttribute('aria-current')
  const card=cards.get(now)
  card?.setAttribute('aria-current','true')
  if(card&&list.scrollHeight>list.clientHeight+4&&getComputedStyle(list).overflowY!=='visible'){
    const top=card.offsetTop-list.offsetTop
    if(top<list.scrollTop||top+card.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=Math.max(0,top-6)
  }
  progress()
  if(!run){still();return}
  running=true
  last=0
  label()
  listen()
  paint(now,time)
  epoch=performance.now()-time*now.duration
  frame=requestAnimationFrame(step)
}
function toggle(){
  if(running)pause()
  else if(finished)start(index)
  else start(index,time>=.9&&items[index].sound!=='chopper'?0:time,true,false)
}
const forward=()=>{const next=following();start(next<0?0:next)}
function backward(){
  if(shuffle){
    for(let old=trail.pop();old;old=trail.pop()){
      const i=items.indexOf(old)
      if(i>=0){start(i,0,true,false);return}
    }
  }
  start(index-1,0,true,false)
}
function watched(episode:Episode){
  if(seen.has(episode.title))return
  seen.add(episode.title)
  save('channel07.seen',JSON.stringify([...seen]))
  cards.get(episode)?.setAttribute('data-seen','')
  tally()
}
function tally(){
  const n=episodes.filter(e=>seen.has(e.title)).length
  el('tally').textContent=n===episodes.length?'All '+n+' seen. Go outside.':n+' of '+episodes.length+' seen'
}

// Library. Thumbnails are drawn as they scroll into view, one or two a frame.
const waiting=new Set<Episode>(), drawn=new Set<Episode>()
const THUMB=2/3, KEEP=60
let pumping=0
function pump(){
  pumping=0
  let budget=running?1:3
  for(const episode of waiting){
    if(!budget--)break
    waiting.delete(episode)
    const canvas=cards.get(episode)?.querySelector('canvas')
    if(!canvas)continue
    canvas.width=W*THUMB
    canvas.height=H*THUMB
    const c=canvas.getContext('2d')!
    c.scale(THUMB,THUMB)
    renderBowlingFrame(c,'short',.21,W,H,{episode})
    drawn.add(episode)
  }
  if(waiting.size)pumping=requestAnimationFrame(pump)
}
const inView=new Set<Element>()
const watcher=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
    const episode=owner.get(target)
    if(!episode)continue
    if(isIntersecting){inView.add(target);if(!drawn.has(episode))waiting.add(episode)}
    else{inView.delete(target);waiting.delete(episode)}
  }
  for(const episode of drawn){
    if(drawn.size<=KEEP)break
    const card=cards.get(episode)
    if(card&&inView.has(card))continue
    const canvas=card?.querySelector('canvas')
    if(canvas)canvas.width=canvas.height=0
    drawn.delete(episode)
  }
  if(waiting.size&&!pumping)pumping=requestAnimationFrame(pump)
},{rootMargin:'160px 0px'})
const owner=new WeakMap<Element,Episode>()
function shelve(){
  for(const episode of episodes){
    const card=document.createElement('button'), title=document.createElement('b'), info=document.createElement('small')
    card.type='button'
    title.textContent=episode.title
    info.textContent=episode.series+' · '+seconds(episode.duration)
    card.append(document.createElement('canvas'),title,info)
    if(seen.has(episode.title))card.dataset.seen=''
    card.onclick=()=>{
      const i=items.indexOf(episode)
      if(i===index&&(running||time>0))toggle()
      else start(i)
      if(getComputedStyle(el('set')).position==='static')scrollTo({top:0,behavior:reduced.matches?'auto':'smooth'})
    }
    cards.set(episode,card)
    owner.set(card,episode)
    watcher.observe(card)
    list.append(card)
  }
  for(const series of new Set(episodes.map(e=>e.series)))filter.add(new Option(series,series))
}
function find(){
  const current=items[index], words=search.value.trim().toLowerCase().split(/\s+/)
  const found=episodes.filter(e=>(!filter.value||e.series===filter.value)
    &&words.every(word=>(e.title+' '+e.series).toLowerCase().includes(word)))
  for(const [episode,card] of cards)card.hidden=!found.includes(episode)
  el('count').textContent=found.length?found.length+(found.length===1?' short':' shorts'):'Nothing by that name ever aired.'
  if(!found.length)return
  items=found
  const at=found.indexOf(current)
  if(at>=0){
    index=at
    el('slug').textContent=current.series+' · '+(at+1)+' of '+found.length
  }else{list.scrollTop=0;start(0,0,false,false)}
}
search.oninput=filter.onchange=find

// Controls
function press(id:string,on:boolean){el(id).setAttribute('aria-pressed',String(on))}
play.onclick=toggle
el('prev').onclick=backward
el('next').onclick=forward
el('shuffle').onclick=()=>{shuffle=!shuffle;press('shuffle',shuffle)}
el('loop').onclick=()=>{loop=!loop;press('loop',loop)}
function mute(){muted=!muted;press('sound',muted);listen()}
el('sound').onclick=mute
press('sound',muted)
let resume=false
seek.oninput=()=>{
  resume||=running
  if(running)pause()
  finished=false
  time=Number(seek.value)/1000
  paint(items[index],time)
  progress()
  wake()
}
seek.onchange=()=>{
  if(resume)start(index,Math.min(time,.99),true,false)
  resume=false
}

// Big screen. Phones without fullscreen still get the picture edge to edge.
type Wide=HTMLElement&{webkitRequestFullscreen?:()=>void}
type WideDoc=Document&{webkitFullscreenElement?:Element,webkitExitFullscreen?:()=>void}
const page=document as WideDoc, full=()=>document.fullscreenElement??page.webkitFullscreenElement
let dozing=0
function wake(){
  body.removeAttribute('data-idle')
  clearTimeout(dozing)
  if(running&&body.dataset.big!==undefined)dozing=window.setTimeout(()=>{
    if(running&&!el('deck').contains(document.querySelector(':focus-visible')))body.dataset.idle=''
  },2600)
}
function widen(on:boolean){
  if(on===(body.dataset.big!==undefined))return
  body.toggleAttribute('data-big',on)
  press('big',on)
  const root=document.documentElement as Wide
  try{
    if(on){
      if(root.requestFullscreen)root.requestFullscreen({navigationUI:'hide'}).catch(()=>{})
      else root.webkitRequestFullscreen?.()
    }else if(full()){
      if(document.exitFullscreen)document.exitFullscreen().catch(()=>{})
      else page.webkitExitFullscreen?.()
    }
  }catch{}
  resize()
  wake()
}
el('big').onclick=()=>widen(body.dataset.big===undefined)
for(const name of ['fullscreenchange','webkitfullscreenchange'])
  document.addEventListener(name,()=>{if(!full())widen(false)})
document.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')wake()})
document.addEventListener('focusin',wake)

// Tap the picture to play or pause. Swipe it to change the channel.
let from:{x:number,y:number,id:number}|undefined
monitor.onpointerdown=e=>{if(e.isPrimary&&!e.button)from={x:e.clientX,y:e.clientY,id:e.pointerId}}
monitor.onpointercancel=()=>{from=undefined}
window.addEventListener('pointerup',e=>{
  if(!from||e.pointerId!==from.id)return
  const dx=e.clientX-from.x, dy=e.clientY-from.y
  from=undefined
  if(body.dataset.locked!==undefined)return
  if(Math.abs(dx)>45&&Math.abs(dx)>1.5*Math.abs(dy)){if(dx<0)forward();else backward();return}
  if(Math.hypot(dx,dy)>12)return
  if(body.dataset.idle!==undefined)wake()
  else toggle()
})

document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return
  const at=e.target as HTMLElement
  if(e.key==='Escape'){
    if(body.dataset.big!==undefined)widen(false)
    else if(at===search&&search.value){search.value='';find()}
    else if(embedded)leave()
    e.preventDefault()
    return
  }
  if(body.dataset.locked!==undefined||at===search||at===filter)return
  wake()
  if(e.key===' '){
    if(at instanceof HTMLButtonElement)return
    e.preventDefault()
    toggle()
  }
  if(at===seek)return
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();if(e.key==='ArrowLeft')backward();else forward()}
  if(e.repeat)return
  if(e.key==='f'||e.key==='F')widen(body.dataset.big===undefined)
  if(e.key==='m'||e.key==='M')mute()
})

// The game polls the controller and passes the presses in.
function steer(way:'up'|'down'|'left'|'right'){
  const here=document.activeElement as HTMLElement|null
  const all=Array.from(document.querySelectorAll<HTMLElement>('button,input,select')).filter(x=>x.offsetWidth)
  if(!here||!all.includes(here)){(body.dataset.locked!==undefined?el('rack').querySelector('button'):play)?.focus();return}
  if(here===seek&&(way==='left'||way==='right')){
    seek.value=String(Number(seek.value)+(way==='left'?-60:60))
    seek.dispatchEvent(new Event('input'))
    seek.dispatchEvent(new Event('change'))
    return
  }
  const a=here.getBoundingClientRect(), ax=a.x+a.width/2, ay=a.y+a.height/2
  let best:HTMLElement|undefined, least=Infinity
  for(const x of all){
    const b=x.getBoundingClientRect(), dx=b.x+b.width/2-ax, dy=b.y+b.height/2-ay
    const along=way==='up'?-dy:way==='down'?dy:way==='left'?-dx:dx
    const across=Math.abs(way==='up'||way==='down'?dx:dy)
    if(x===here||along<6)continue
    const cost=along+2.2*across
    if(cost<least){least=cost;best=x}
  }
  best?.focus()
}
function pad(key:PadKey){
  wake()
  const here=document.activeElement as HTMLElement|null
  if(key==='b'){if(body.dataset.big!==undefined)widen(false);else leave()}
  else if(key==='a'){
    if(here===filter){filter.selectedIndex=(filter.selectedIndex+1)%filter.options.length;find()}
    else if(here instanceof HTMLButtonElement)here.click()
    else if(body.dataset.locked===undefined)toggle()
  }
  else if(key==='prev'||key==='next'){if(body.dataset.locked===undefined){if(key==='prev')backward();else forward()}}
  else steer(key)
}
window.addEventListener('message',e=>{
  if(embedded&&e.source===window.parent&&e.data?.channel07==='pad')pad(e.data.key)
})
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
window.addEventListener('pagehide',()=>{pause();void mixer?.close();mixer=undefined})

// The lock
let clue=0, misses=0, clearing=0, flurry=0
const standing=new Set<number>()
const grain=document.createElement('canvas')
grain.width=120
grain.height=90
const grit=grain.getContext('2d')!, specks=grit.createImageData(120,90)
/** The picture comes through a little more with every clue. */
function snow(now=performance.now()){
  const fade=clearing?Math.max(0,1-(now-clearing)/1100):1
  const strength=[1,.86,.68,.5][clue]*fade
  if(strength<1)paint(episodes[0],.18+.6*(now/9000%1))
  for(let i=0;i<specks.data.length;i+=4){
    specks.data[i]=specks.data[i+1]=specks.data[i+2]=30+Math.random()*150
    specks.data[i+3]=255
  }
  grit.putImageData(specks,0,0)
  ctx.setTransform(scale,0,0,scale,0,0)
  ctx.save()
  ctx.globalAlpha=strength
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(grain,0,0,W,H)
  ctx.restore()
}
function hiss(){
  if(body.dataset.locked===undefined)return
  const now=performance.now()
  snow(now)
  if(clearing&&now-clearing>1100){unlock(true);return}
  if(!reduced.matches||clearing)flurry=window.setTimeout(hiss,clearing?40:90)
}
function ask(){
  const {title,text}=CLUES[clue]
  el('clue-title').textContent=title
  el('clue').textContent=text
  el('lamps').setAttribute('aria-label','Signal '+clue+' of '+CLUES.length)
  Array.from(el('lamps').children).forEach((lamp,i)=>lamp.toggleAttribute('data-on',i<clue))
}
function lockUp(){
  const rack=el('rack')
  for(const n of [7,8,9,10,4,5,6,2,3,1]){
    const pin=document.createElement('button')
    pin.type='button'
    pin.dataset.pin=String(n)
    pin.setAttribute('aria-pressed','false')
    pin.setAttribute('aria-label','Pin '+n)
    pin.innerHTML='<svg viewBox="0 0 40 100" aria-hidden="true"><path d="M9 98C-11 65 15 55 13 33C13 24 3 1 20 1S27 24 27 33C25 55 51 65 31 98Z"/><path class="band" d="M12.5 25H27.5V29H12.5ZM13 32H27V36H13Z"/></svg><span aria-hidden="true">'+n+'</span>'
    pin.onclick=()=>{
      if(clearing)return
      if(!standing.delete(n))standing.add(n)
      pin.setAttribute('aria-pressed',String(standing.has(n)))
      blip([standing.has(n)?330:220])
    }
    rack.append(pin)
  }
  el('tune').onclick=()=>{
    if(clearing)return
    const right=agreeing(standing,CLUES[clue])
    if(right<10){
      misses++
      blip([165,147])
      el('word').textContent='Still snow. '+right+' of the 10 pins '+(right===1?'is':'are')+' right.'+(misses>=3?' '+CLUES[clue].hint:'')
      el('word').scrollIntoView({block:'nearest'})
      if(!reduced.matches)el('tv').animate([{transform:'none'},{transform:'translateX(-5px) rotate(-.4deg)'},{transform:'translateX(4px)'},{transform:'none'}],{duration:190})
      return
    }
    misses=0
    clue++
    blip([330,415,494].slice(0,1+clue))
    if(clue<CLUES.length){
      el('word').textContent='That is a picture, nearly. '+(CLUES.length-clue===1?'One to go.':'Two to go.')
      ask()
      if(reduced.matches)snow()
      return
    }
    Array.from(el('lamps').children).forEach(lamp=>lamp.toggleAttribute('data-on',true))
    el('word').textContent='Service restored. The league regrets this.'
    tuneIn('on')
    tell('on')
    clearing=performance.now()
    clearTimeout(flurry)
    hiss()
  }
  ask()
}
function unlock(run:boolean){
  clearTimeout(flurry)
  body.removeAttribute('data-locked')
  shelve()
  tally()
  find()
  resize()
  start(0,0,run,false)
  play.focus({preventScroll:true})
  scrollTo(0,0)
}

const state=asSignal(location.hash.slice(1))??signal()
new ResizeObserver(resize).observe(monitor)
resize()
// Impact is missing on most phones, so the bundled stand-in has to be ready before anything is drawn.
const fonts=document.fonts?.load('400 20px Impact').catch(()=>{})??Promise.resolve()
void Promise.race([fonts,new Promise(done=>setTimeout(done,1200))]).then(()=>{
  if(state==='on')unlock(false)
  else{lockUp();hiss()}
  tell('ready')
  if(state!=='on')el('rack').querySelector('button')?.focus({preventScroll:true})
})
