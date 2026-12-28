import './style.css'
import { CONTACT,HZ,type Frame,type Play,type Swing,type Result } from './contracts'
import { createSimulation,initEngine,SIDE } from './engine'
import { decide } from './defense'
import { apply,fresh,freshBox,recordPlay,resolve } from './rules'
import { createView } from './view'
import { createAudio } from './audio'
import { inningSummary,obituary,ruling,splitCall } from './copy'

const $ = <T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s)!
const game=$('#game'), dialog=$<HTMLDialogElement>('dialog'), swing=$<HTMLButtonElement>('#swing')
const sound=$('#sound'),audio=createAudio() as ReturnType<typeof createAudio>&{sync?:(frame:Frame)=>void}
const verdict=$('#verdict'), live=$('#live'), meterEl=$('#meter'), powerBar=$('#power i'), lastMark=$('#last')
const boxEl=$('#box'), streakEl=$('#streak')
const decisions={decide,resolve}
const names=['Home','First','Second','Third']
const headlines:Record<Result,string>={
  whiff:'Swing & miss',taken:'Called strike',foul:'Foul ball',miss:'Fair ball • Out',
  death:'Posthumous first',homer:'Home run!',clear:'All ten!',safe:'Safe!',out:'Bowled out'
}
const load=(k:string)=>{try{return Number(localStorage.getItem('dbl.'+k))||0}catch{return 0}}
function save(k:string,v:number){try{localStorage.setItem('dbl.'+k,String(v))}catch{}}
let best=load('best'), muted=!!load('mute')
function volume(){
  audio.mute(muted)
  sound.setAttribute('aria-pressed',String(muted))
  sound.setAttribute('aria-label',muted?'Enable sound':'Mute sound')
}
function toggleMute(){muted=!muted;audio.unlock();volume();save('mute',+muted)}
volume()
sound.onclick=toggleMute
$('#help').onclick=()=>dialog.showModal()
$('#resume').onclick=()=>dialog.close()
if(!('closedBy' in HTMLDialogElement.prototype)){
  let pressedOutside=false
  const outside=(e:PointerEvent)=>{
    const r=dialog.getBoundingClientRect()
    return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom
  }
  dialog.addEventListener('pointerdown',e=>{pressedOutside=outside(e)})
  dialog.addEventListener('pointerup',e=>{if(pressedOutside&&outside(e))dialog.close()})
}

async function start(){
  await initEngine()
  const view=createView($('#field'))
  // A supplied seed gives a consecutive replay sequence like the headless lab.
  // In normal play only pitch selection varies, never the physical outcome.
  const requested=new URLSearchParams(location.search).get('seed')
  const replay=requested!==null && /^\d{1,9}$/.test(requested)
  const nextPitch=()=>1+Math.floor(Math.random()*999999999)
  let state=fresh(), box=freshBox(), bestBeforeInning=best, seed=replay?Number(requested):nextPitch()
  if(!replay && seed%5===0)seed++
  let sim=createSimulation(seed,decisions)
  let input:Swing={seed,holdTick:0,releaseTick:null}
  let mode:'ready'|'pitch'|'flight'|'result'='ready'
  let previous=performance.now(),remaining=0,freeze=0,returnTick=0
  let contactTick=0,leaveAtThrow=0,lastReleaseX:number|null=null,coastRemaining=0
  const leave=$('#leave')
  for(let row=0;row<4;row++)for(let col=0;col<=row;col++){
    const pin=document.createElement('i')
    pin.style.left=(1.5-row/2+col)*14+'px'
    pin.style.top=(3-row)*13+'px'
    leave.append(pin)
  }
  let pointer:number|null=null,origin=0
  function board(){
    game.dataset.seed=String(seed)
    if(state.runs>best){best=state.runs;save('best',best)}
    $('#runs').textContent=String(state.runs)
    $('.score span').textContent=state.runs===1?'Run':'Runs'
    $('#best').textContent=String(best)
    $('#batter').textContent='Batter #'+String(state.batter).padStart(2,'0')
    $('#lost').textContent=state.deaths.length+' / 9 dead'
    streakEl.hidden=box.currentStreak<2
    if(box.currentStreak>=2)streakEl.textContent='Streak '+box.currentStreak
    for(const key of ['strikes','outs'] as const){
      $('#'+key).innerHTML=[0,1,2].map(i=>'<u class="'+(i<state[key]?'lit':'')+'"></u>').join('')
      $('#'+key).setAttribute('aria-label',String(state[key]))
    }
    state.bases.forEach((b,i)=>{
      const dot=$('#bases').children[i]
      dot.className=b===null?'':state.deaths.includes(b)?'dead':'occupied'
      dot.setAttribute('aria-label',names[i+1]+(b===null?' empty':' runner '+b))
    })
    view.setInning?.(state)
  }
  function renderBox(){
    boxEl.hidden=!state.over
    if(!state.over)return
    const parts=[
      `<span>Hits <b>${box.hits}</b></span>`,
      `<span>Clears <b>${box.clears}</b></span>`,
      ...(box.homers?[`<span>Homers <b>${box.homers}</b></span>`]:[]),
      ...(box.sparesSurvived+box.sparesLost?[`<span>Spares <b>${box.sparesSurvived}–${box.sparesLost}</b></span>`]:[]),
      ...(box.bestStreak>=2?[`<span>Best streak <b>${box.bestStreak}</b></span>`]:[]),
    ]
    const recordBadge=state.runs>0 && state.runs>bestBeforeInning?'<div class="record-badge">New best</div>':''
    const dead=box.obituaries.length
      ? `<div class="memorial">Memorial: ${box.obituaries.map(o=>'#'+String(o.batter).padStart(2,'0')+(o.forcedRuns?' (+'+o.forcedRuns+')':'')).join(', ')}</div>`
      : ''
    boxEl.innerHTML=`${recordBadge}<div class="stats">${parts.join('')}</div>${dead}`
  }
  function change(next:typeof mode,label:string,hint:string){
    mode=next
    game.dataset.mode=next
    game.classList.remove('danger')
    $('#swing span').textContent=label
    $('#hint').textContent=hint
    $('#bail').hidden=next!=='pitch'
    verdict.hidden=next!=='result'
    live.hidden=true
    if(next!=='result')boxEl.hidden=true
    if(next!=='pitch')meterEl.removeAttribute('data-zone')
  }
  function needleX(tick:number){
    const t=tick+1-CONTACT
    return Math.min(99,t<-27?2+10*tick/(CONTACT-27):50+t*38/27)
  }
  function finish(play:Play){
    const before=state
    state=apply(state,play)
    box=recordPlay(box,before,play,state,Boolean(input.bailTick))
    board()
    if(input.releaseTick!==null)lastReleaseX=needleX(input.releaseTick-1)
    const delta=(input.releaseTick??CONTACT)-CONTACT
    const tag=play.base?' • '+names[play.base]:''
    const runs=state.runs-before.runs
    const title=state.outs>before.outs && before.strikes===2 && ['whiff','taken','foul'].includes(play.result)
      ? 'Strikeout' : headlines[play.result]
    change('result',state.over?'New inning':'Next pitch',state.over?'Hold to start again':'Hold to pitch · Release to swing')
    game.dataset.tone=state.outs>before.outs?'out':['safe','clear','homer'].includes(play.result)?'win':'neutral'
    $('#headline').textContent=state.over?'Inning over • '+state.runs+(state.runs===1?' run':' runs'):title+(runs?' +'+runs:'')
    const line=play.result==='death'?obituary(before.batter,state.deaths.length,seed):ruling(play,seed)
    $('#ruling').textContent=state.over?title+' — '+inningSummary(state.runs,state.outs,state.deaths.length,seed):line
    const timing=delta<-9?'Early':delta>9?'Late':'On time'
    let advice=timing+tag+' • '+play.down+' pins down'
    if(returnTick)advice=timing+tag+' • '+leaveAtThrow+' left at throw'
    if(play.result==='out' && sim.frame.arrivalTick){
      const margin=((sim.frame.arrivalTick-play.tick)/HZ).toFixed(2)
      advice=timing+tag+' • Out by '+margin+' s'
    }
    if(play.result==='safe' && play.down===10)advice='Dead heat • Tie goes to the runner'
    if(play.result==='homer')advice='Fence cleared • '+runs+' scored'
    if(play.result==='whiff'||play.result==='foul'||play.result==='miss'){
      const error=delta-Math.max(-1,Math.min(1,Math.round(delta/SIDE)))*SIDE
      advice=error<0?'Too early • Hold a little longer':'Too late • Release sooner'
      if(play.result!=='whiff' && sim.frame.lean<1)advice='Short reach • Hold from the start for control'
    }
    if(play.result==='death')advice='Inside pitch • Swing early or bail'
    if(play.result==='taken')advice=input.bailTick?'Bailed • Strike':'Release in a colored zone'
    $('#coaching').textContent=advice
    renderBox()
    coastRemaining=0
  }
  function begin(){
    if(dialog.open || mode==='flight')return false
    if(mode==='pitch'){
      if(input.holdTick!==Infinity||input.bailTick!==undefined)return false
      input.holdTick=sim.frame.tick
      $('#swing span').textContent='Release to swing'
      return true
    }
    audio.unlock()
    if(mode==='result'){
      if(state.over){state=fresh();box=freshBox();bestBeforeInning=best;lastReleaseX=null;board()}
      sim.dispose()
      seed=replay?seed+1:nextPitch()
      game.dataset.seed=String(seed)
      sim=createSimulation(seed,decisions)
    }
    input={seed,holdTick:0,releaseTick:null}
    change('pitch','Release to swing','Early to third · Center to second · Late to first')
    previous=performance.now();remaining=0;freeze=0;returnTick=0
    contactTick=0;leaveAtThrow=0;coastRemaining=0
    if(lastReleaseX!==null){lastMark.hidden=false;lastMark.style.left=lastReleaseX+'%'}
    else lastMark.hidden=true
    view.update(sim.frame)
    meter(sim.frame)
    return true
  }
  function release(){
    if(mode==='pitch' && input.bailTick===undefined && input.releaseTick===null){
      if(sim.frame.tick<22 && input.holdTick===0){
        input.holdTick=Infinity
        $('#swing span').textContent='Hold to lean'
        return
      }
      if(input.holdTick===Infinity)return
      input.releaseTick=sim.frame.tick+1
      $('#swing span').textContent='Swing!'
      $('#bail').hidden=true
    }
  }
  function bail(){
    if(mode==='pitch' && input.releaseTick===null){
      input.bailTick=Math.max(1,sim.frame.tick)
      $('#swing span').textContent='Taking pitch'
      $('#bail').hidden=true
      game.classList.remove('danger')
    }
  }
  game.onpointerdown=e=>{
    const el=e.target as Element
    if(el.closest('#bail')){bail();return}
    if(e.button || !e.isPrimary || el.closest('nav') || pointer!==null)return
    e.preventDefault()
    if(begin()){pointer=e.pointerId;origin=e.clientY;game.setPointerCapture(pointer)}
  }
  game.onpointermove=e=>{if(e.pointerId===pointer && origin-e.clientY>72)bail()}
  game.onpointerup=e=>{if(e.pointerId===pointer){pointer=null;release()}}
  game.onpointercancel=()=>{pointer=null;bail()}
  window.addEventListener('blur',()=>{pointer=null;bail()})
  window.onkeydown=e=>{
    if(dialog.open)return
    if(e.code==='KeyM' && !e.repeat){toggleMute();return}
    if(e.code==='Escape'){bail();return}
    if(e.code!=='Space'||e.repeat)return
    e.preventDefault()
    begin()
  }
  window.onkeyup=e=>{if(e.code==='Space' && pointer===null)release()}
  function meter(f:Frame){
    const t=f.tick+1-CONTACT
    $('#needle').style.left=needleX(f.tick)+'%'
    powerBar.style.width=Math.round(Math.max(0,Math.min(1,f.lean))*100)+'%'
    const zone=t>=-24&&t<=-12?'3':t>=-6&&t<=6?'2':t>=12&&t<=24?'1':''
    if(zone)meterEl.dataset.zone=zone
    else meterEl.removeAttribute('data-zone')
    if(f.inside && f.tick>=44 && !input.bailTick && input.releaseTick===null){
      game.classList.add('danger')
      $('#swing span').textContent='Inside pitch!'
      $('#hint').textContent='Release early or bail • Swipe up / Esc'
    }
  }
  function advance(){
    const f=sim.step(input)
    for(const e of f.events){
      audio.event(e)
      if(e.kind==='contact'){change('flight','','');freeze=.055;contactTick=e.tick}
      if(e.kind==='return'){
        returnTick=e.tick
        leaveAtThrow=f.pins.filter(p=>p.base===f.base && !p.down).length
      }
    }
    audio.sync?.(f)
    view.update(f)
    if(f.play)finish(f.play)
  }
  function feedback(f:Frame){
    if(mode==='pitch' && input.releaseTick===null)meter(f)
    if(mode==='flight' && f.base){
      const up=f.pins.filter(p=>p.base===f.base && !p.down)
      for(const el of leave.children)el.className='down'
      for(const p of up)leave.children[p.id-1].className=''
      const split=up.length===2 && Math.hypot(up[0].pos.x-up[1].pos.x,up[0].pos.z-up[1].pos.z)>1.5
      live.hidden=false
      $('#call').textContent=split?up.map(p=>p.id).join('–')+' split':names[f.base]+' • '+up.length+' left'
      $('#detail').textContent=returnTick?'Spare attempt':f.windup?(up.length<=3?splitCall(up.map(p=>p.id),seed):'Fielder lining up'):'Runner advancing'
      const fraction=(f.tick-contactTick)/Math.max(1,(f.arrivalTick??f.tick+1)-contactTick)
      $('#race i').style.width=Math.min(100,100*fraction)+'%'
    }
  }
  function playbackRate(t:number){
    if(mode==='pitch')return t<130?1.45:.42
    if(t-contactTick<13)return .7
    if(returnTick)return t-returnTick>165?4:1.1
    return 1.65
  }
  let rest=0
  function render(now:number){
    const dt=Math.max(0,Math.min(.1,(now-previous)/1000))
    previous=now
    if(!dialog.open && !document.hidden){
      if(mode==='pitch'||mode==='flight'){
        rest=0
        remaining+=dt
        while(!sim.frame.play){
          const t=sim.frame.tick
          const speed=playbackRate(t)
          const cost=1/(HZ*speed)+freeze
          if(remaining<cost)break
          remaining-=cost
          freeze=0
          advance()
        }
        feedback(sim.frame)
      }else if(mode==='result' && rest<2.4 && sim.coast){
        coastRemaining+=dt
        const stepCost=1/HZ
        let steps=0
        while(coastRemaining>=stepCost && steps<6){
          coastRemaining-=stepCost
          sim.coast()
          steps++
        }
        if(steps){
          view.update(sim.frame)
          audio.sync?.(sim.frame)
        }
      }
      const restLimit=mode==='result'?2.4:.65
      if(rest<restLimit)view.draw(sim.frame,dt)
      if(mode==='result'||mode==='ready')rest+=dt
    }
    requestAnimationFrame(render)
  }
  window.addEventListener('resize',()=>rest=0)
  view.update(sim.frame)
  board()
  change('ready','Hold to pitch','Release in a colored zone to swing')
  swing.disabled=false
  requestAnimationFrame(render)
}
start().catch(error=>{
  $('#swing span').textContent='Park unavailable'
  $('#hint').textContent='Reload to try again'
  console.error(error)
})
