import css from './style.css?inline'
document.head.appendChild(document.createElement('style')).textContent=css
import { CONTACT,HZ,type Frame,type Play,type Swing,type Result,type Shift,type Pin,type PitchDelivery,type BallWeight } from './contracts'
import { decideAiSwing } from './aiBatter'
import { decodeSwipe,type SwipeSample } from './swipe'
import { formatReelSummary,freshReel,recordHighlight } from './highlights'
import { CHALLENGES,challengeSeed,checkChallenge,createChallengeInning,loadCompletedChallenges,markChallengeComplete,type Challenge,type ChallengeProgress } from './challenges'
import { createSimulation,DIVE_MAX,DIVE_MIN,SIDE,WINDOW,initEngine } from './engine'
import { decide } from './defense'
import { apply,fresh,freshBox,recordPlay,resolve } from './rules'
import { createView } from './view'
import { createAudio } from './audio'
import { closeFinishCall,diveCall,inningSummary,obituary,ruling,splitCall,streakCall } from './copy'
import { dailySeed,loadCareer,recordInning,saveCareer } from './stats'
import { escapeHtml,formatCareerLedger,formatPlayChip,formatSwingTelemetry } from './hud'

const $ = <T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s)!
const game=$('#game'), dialog=$<HTMLDialogElement>('dialog'), swing=$<HTMLButtonElement>('#swing')
const sound=$('#sound'),audio=createAudio() as ReturnType<typeof createAudio>&{sync?:(frame:Frame)=>void,fanfare?:(kind:'turkey'|'record')=>void,pause?:(paused:boolean)=>void}
const verdict=$('#verdict'), live=$('#live'), meterEl=$('#meter'), powerBar=$('#power i'), lastMark=$('#last')
const boxEl=$('#box'), streakEl=$('#streak'), replayTag=$('#replay-tag'), replayBtn=$<HTMLButtonElement>('#replay')
const diveCue=$('#dive-cue'), diveZone=$('#dive-zone'), telemetryEl=$('#telemetry')
const dailyTag=$('#daily-tag'), dailyBtn=$<HTMLButtonElement>('#daily-btn'), almanacEl=$('#almanac')
const scout=$('#scout'),impact=$('#impact'),flash=$('#flash'),field=$('#field')
const pitchBtn=$<HTMLButtonElement>('#pitch-btn'), weights=$('#weights'), modes=$('#modes')
const highlight=$('#highlight'),mission=$('#mission'),bonus=$('#bonus'),clearStands=$('#clear-stands')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const reads={left:'Shifted left · 1st & 2nd open',right:'Shifted right · 2nd & 3rd open',center:'Deep center'}
const isSplit=(up:Pin[])=>up.length===2 && Math.hypot(up[0].pos.x-up[1].pos.x,up[0].pos.z-up[1].pos.z)>1.5

function cancelEffects(){
  for(const el of [impact,flash,field])for(const a of el.getAnimations())a.cancel()
  impact.textContent=''
}
function punch(text:string){
  for(const a of impact.getAnimations())a.cancel()
  impact.textContent=text
  impact.animate([
    {opacity:1,scale:reduced.matches?1:1.12},
    {opacity:1,scale:1,offset:.18},
    {opacity:1,offset:.72},
    {opacity:0}
  ],{duration:760,easing:'ease-out'})
}
function light(direction:number){
  if(reduced.matches)return
  flash.style.setProperty('--edge-x',direction<0?'0%':direction>0?'100%':'50%')
  flash.animate([{opacity:1},{opacity:0}],{duration:290,easing:'ease-out'})
}
const decisions={decide,resolve}
const names=['Home','First','Second','Third']
const headlines:Record<Result,string>={
  whiff:'Swing & miss',taken:'Called strike',foul:'Foul ball',miss:'Fair ball • Out',
  death:'Posthumous first',homer:'Home run!',clear:'All ten!',safe:'Safe!',out:'Bowled out'
}
const load=(k:string)=>{try{return Number(localStorage.getItem('dbl.'+k))||0}catch{return 0}}
function save(k:string,v:number){try{localStorage.setItem('dbl.'+k,String(v))}catch{}}
let career=loadCareer(), best=career.bestRuns, muted=!!load('mute')
function volume(){
  audio.mute(muted)
  sound.setAttribute('aria-pressed',String(muted))
  sound.setAttribute('aria-label',muted?'Enable sound':'Mute sound')
}
function toggleMute(){muted=!muted;audio.unlock();volume();save('mute',+muted)}
volume()
sound.onclick=e=>{toggleMute();if(e.detail)sound.blur()}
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
  const params=new URLSearchParams(location.search)
  const requested=params.get('seed')
  const replay=requested!==null && /^\d{1,9}$/.test(requested)
  let dailyMode=!replay && params.has('daily')
  let pitching=!dailyMode && (params.get('mode')??document.body.dataset.playMode)==='pitch'
  let challenge:Challenge|undefined,progress:ChallengeProgress='continue',attemptPitch=0,splitSeen=false
  let completed=loadCompletedChallenges(),reel=freshReel()
  const deadFans=new Set<number>()
  let diehardBonus=0,liveCoast=false,combo=0,lastReplayable=false
  let delivery:PitchDelivery={weight:12,speed:1,spin:0,aimX:0}
  let swipe:SwipeSample[]=[]
  let dailyInfo=dailySeed()
  const nextPitch=()=>1+Math.floor(Math.random()*999999999)
  let state=fresh(), beforeState=state, box=freshBox(), bestBeforeInning=best, recordChimed=false
  let seed=replay?Number(requested):dailyMode?dailyInfo.seed:nextPitch()
  if(!replay && !dailyMode && seed%5===0)seed++
  let sim=createSimulation(seed,decisions)
  let input:Swing={seed,holdTick:0,releaseTick:null}, lastInput:Swing|null=null
  let mode:'ready'|'pitch'|'flight'|'result'='ready', replaying=false
  let previous=performance.now(),remaining=0,freeze=0,returnTick=0
  let contactTick=0,contactQuality:number|undefined,exitSpeed:number|undefined
  let leaveAtThrow:number[]=[],coastRemaining=0,boardFlash=''
  let lastBoardTitle='',lastBoardDetail='',lastTelemetry='',lastMilestones:string[]=[]
  let needsRedraw=false,nextShift:Shift='center'
  const leave=$('#leave')
  for(let row=0;row<4;row++)for(let col=0;col<=row;col++){
    const pin=document.createElement('i')
    pin.style.left=(1.5-row/2+col)*14+'px'
    pin.style.top=(3-row)*13+'px'
    leave.append(pin)
  }
  let pointer:number|null=null,origin=0
  const shift=()=>challenge?challenge.shift:replay||dailyMode?undefined:nextShift
  const weightFor=(s:number):BallWeight|undefined=>s>1000?([8,12,16] as const)[s%3]:undefined
  const currentWeight=()=>pitching?delivery.weight:seed>1000?sim.frame.weight??weightFor(seed):undefined
  function syncJumbotron(headline?:string,detail?:string){
    view.setBoard?.({
      runs:state.runs,outs:state.outs,strikes:state.strikes,
      deaths:state.deaths.length,batter:state.batter,
      fanKills:deadFans.size,fanBonus:diehardBonus,weight:currentWeight(),
      ...(headline?{headline}:{}),...(detail?{detail}:{}),
    })
  }
  function updateDailyUi(){
    dailyTag.hidden=!dailyMode
    dailyBtn.textContent=dailyMode?'Switch to free play':'Play daily challenge ('+dailyInfo.date+')'
  }
  function board(){
    game.dataset.seed=String(seed)
    if(!pitching && !challenge && state.runs>best){best=state.runs;save('best',best)}
    bonus.hidden=!diehardBonus
    bonus.textContent='Diehard +'+diehardBonus
    $('#runs').textContent=String(state.runs)
    $('.score span').textContent=pitching?'AI runs':state.runs===1?'Run':'Runs'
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
    syncJumbotron()
  }
  function renderBox(){
    boxEl.hidden=!state.over || !!challenge
    const top=formatReelSummary(reel)
    highlight.hidden=boxEl.hidden || !top
    if(boxEl.hidden)return
    if(top){
      highlight.textContent=top.badge+' · '+top.title
      highlight.title=top.caption
    }
    const parts=[
      `<span>Hits <b>${box.hits}</b></span>`,
      `<span>Clears <b>${box.clears}</b></span>`,
      ...(box.homers?[`<span>Homers <b>${box.homers}</b></span>`]:[]),
      ...(box.turkeys?[`<span>Turkeys <b>${box.turkeys}</b></span>`]:[]),
      ...(box.sparesSurvived+box.sparesLost?[`<span>Spares <b>${box.sparesSurvived}–${box.sparesLost}</b></span>`]:[]),
      ...(box.divesSaved?[`<span>Clutch dives <b>${box.divesSaved}</b></span>`]:[]),
      ...(box.bestStreak>=2?[`<span>Best streak <b>${box.bestStreak}</b></span>`]:[]),
    ]
    const recordBadge=!pitching && state.runs>0 && state.runs>bestBeforeInning?'<div class="record-badge">New best</div>':''
    const dead=box.obituaries.length
      ? `<div class="memorial">Memorial: ${box.obituaries.map(o=>'#'+String(o.batter).padStart(2,'0')+(o.forcedRuns?' (+'+o.forcedRuns+')':'')).join(', ')}</div>`
      : ''
    const chips=box.history
      .filter(h=>!['whiff','taken','foul'].includes(h.result))
      .slice(-8)
      .map(h=>{const c=formatPlayChip(h);return `<span class="chip ${c.tone}">${escapeHtml(c.label)}</span>`})
      .join('')
    const chipsRow=chips?`<div class="chips">${chips}</div>`:''
    const mileRow=lastMilestones.length?`<div class="milestone">${escapeHtml(lastMilestones[0])}</div>`:''
    boxEl.innerHTML=`${recordBadge}<div class="stats">${parts.join('')}</div>${chipsRow}${dead}${mileRow}`
  }
  function change(next:typeof mode,label='',hint=''){
    mode=next
    if(next==='ready'||next==='pitch')cancelEffects()
    const idle=next==='ready'||next==='result'
    pitchBtn.hidden=pitching
    pitchBtn.disabled=!idle
    pitchBtn.textContent=progress!=='continue'?'Retry':state.over?'New inning':next==='result'?'Next pitch':'Pitch'
    weights.hidden=!pitching
    for(const el of weights.querySelectorAll('button'))el.disabled=!idle
    if(idle){
      label=state.over?'New inning + swing':'Hold at arrows'
      hint='Pitch first · Hold at the arrows · Release on a band'
    }
    if(pitching && !replaying){
      label=idle?'Bowl':'AI batting'
      hint=idle?(matchMedia('(pointer: coarse)').matches?'Swipe up to bowl · Bend for spin':'Swipe up to bowl · ← → aim · Q / E spin · 1 / 2 / 3 weight · Space bowls'):'Watch the batter'
    }
    scout.hidden=replaying || next==='flight' || (next==='result' && !pitching)
    if(!scout.hidden)scouting(sim.frame)
    game.dataset.mode=next
    game.classList.remove('danger')
    $('#swing span').textContent=label
    $('#hint').textContent=hint
    $('#bail').hidden=next!=='pitch' || replaying || pitching
    verdict.hidden=next!=='result'
    live.hidden=true
    diveCue.hidden=true
    diveCue.className=''
    replayTag.hidden=!replaying
    if(next!=='result'){boxEl.hidden=true;replayBtn.hidden=true;highlight.hidden=true;telemetryEl.textContent=''}
    if(next!=='pitch')meterEl.removeAttribute('data-zone')
  }
  function scouting(f:Frame){
    if(pitching){showDelivery(delivery);return}
    // Only advertise a lateral shift once the engine confirms its position.
    const positioning=reads[f.shift??'center']
    const pitch=f.inside?'inside':f.pitchZone
    const weight=currentWeight()
    const read=[pitch&&pitch+' pitch',weight&&weight+' lb'].filter(Boolean).join(' · ')
    if(scout.firstElementChild!.textContent!==positioning)scout.firstElementChild!.textContent=positioning
    if(scout.lastElementChild!.textContent!==read)scout.lastElementChild!.textContent=read
  }
  function needleX(tick:number){
    const t=tick+1-CONTACT
    return Math.min(99,t<-27?2+10*tick/(CONTACT-27):50+t*38/27)
  }
  const lift=SIDE/2
  document.querySelectorAll<HTMLElement>('.lift').forEach((el,i)=>{
    el.style.left=needleX(CONTACT-1+(i?lift:-lift))+'%'
  })
  function markRelease(tick:number|null){
    lastMark.hidden=tick===null
    const label=$('#previous')
    if(tick===null){label.textContent='';return}
    lastMark.style.left=needleX(tick-1)+'%'
    const offset=tick-CONTACT
    const lane=Math.max(-1,Math.min(1,Math.round(offset/SIDE)))
    const zone=Math.abs(offset)>WINDOW?(offset<0?'Early':'Late')
      :Math.abs(offset)===lift?'HR gap':['3rd','2nd','1st'][lane+1]
    label.textContent='Last '+tick+' · '+zone
  }
  function finish(play:Play){
    liveCoast=!replaying && play.result==='homer'
    combo=0
    if(play.result==='death' && !reduced.matches){
      field.animate([{filter:'grayscale(1)'},{filter:'grayscale(1)',offset:.52},{filter:'none'}],470)
    }
    if(play.result==='clear'||play.result==='homer'){
      punch(play.result==='clear'?'All ten!':'Home run!')
      light((input.releaseTick??CONTACT)-CONTACT)
    }
    if(replaying){
      replaying=false
      view.setInning?.(state)
      change('result')
      telemetryEl.textContent=lastTelemetry
      renderBox()
      replayBtn.hidden=!lastReplayable
      syncJumbotron(lastBoardTitle||undefined,lastBoardDetail||undefined)
      coastRemaining=0
      return
    }
    const prevTurkeys=box.turkeys
    beforeState=state
    state=apply(state,play)
    const dived=Boolean(sim.frame.dive)
    const diveSaved=dived && sim.frame.dive?.quality==='perfect' && play.result==='safe'
    box=recordPlay(box,beforeState,play,state,{bailed:Boolean(input.bailTick),dived,diveSaved})
    const f=sim.frame
    const up=f.pins.filter(p=>p.base===f.base && !p.down)
    reel=recordHighlight(reel,{input,seed,before:beforeState,after:state,play,dive:f.dive,
      arrivalTick:f.arrivalTick,leaveAtThrow,leaveAtRuling:up.map(p=>p.id),
      turkeysBefore:prevTurkeys,turkeysAfter:box.turkeys})
    if(challenge){
      progress=checkChallenge(challenge,{before:beforeState,after:state,play,dive:f.dive,shift:input.shift,
        splitSeen:splitSeen || (!!returnTick && isSplit(up))})
      if(progress==='won')completed=markChallengeComplete(challenge.id,completed)
      showMission()
    }
    lastInput={...input}
    lastMilestones=[]
    if(state.over && !challenge && !pitching){
      const rec=recordInning(career,state,box,dailyMode?{dailyDate:dailyInfo.date,dailySeed:dailyInfo.seed}:{})
      career=rec.next
      best=Math.max(best,career.bestRuns)
      lastMilestones=rec.milestones
      saveCareer(career)
    }
    board()
    if(!pitching && !challenge && !recordChimed && state.runs>bestBeforeInning && state.runs>0){
      recordChimed=true
      audio.fanfare?.('record')
    }
    if(box.turkeys>prevTurkeys){audio.fanfare?.('turkey');punch('Turkey!')}
    if(play.base)nextShift=play.base===1?'right':play.base===3?'left':'center'
    if(!pitching && input.releaseTick!==null)markRelease(input.releaseTick)
    const runs=state.runs-beforeState.runs
    const title=state.outs>beforeState.outs && beforeState.strikes===2 && ['whiff','taken','foul'].includes(play.result)
      ? 'Strikeout' : headlines[play.result]
    change('result')
    game.dataset.tone=state.outs>beforeState.outs?(pitching?'win':'out'):['safe','clear','homer'].includes(play.result)?(pitching?'out':'win'):'neutral'
    $('#headline').textContent=state.over?'Inning over • '+state.runs+(state.runs===1?' run':' runs'):title+(runs?' +'+runs:'')
    const outMargin=play.result==='out' && sim.frame.arrivalTick?(sim.frame.arrivalTick-play.tick)/HZ:Infinity
    let line=play.result==='death'?obituary(beforeState.batter,state.deaths.length,seed):ruling(play,seed)
    if(!state.over){
      if(sim.frame.dive)line=diveCall(sim.frame.dive.quality==='perfect',diveSaved,seed)
      else if(box.turkeys>prevTurkeys || (['clear','homer'].includes(play.result) && box.clearStreak>=3) || (['safe','clear','homer'].includes(play.result) && box.currentStreak>=3))
        line=streakCall(box.currentStreak,box.clearStreak,seed)
      else if(play.result==='out' && outMargin<=.15)line=closeFinishCall(false,outMargin,seed)
    }
    $('#ruling').textContent=state.over?title+' — '+inningSummary(state.runs,state.outs,state.deaths.length,seed):line
    const tel=formatSwingTelemetry({
      releaseTick:input.releaseTick,contactTick,lean:sim.frame.lean,quality:contactQuality,
      exitSpeed,play,arrivalTick:sim.frame.arrivalTick,dive:sim.frame.dive,
      returnTick:returnTick||undefined,leaveAtThrow:returnTick?leaveAtThrow.length:undefined,
      bailed:Boolean(input.bailTick),
    })
    const diveTag=sim.frame.dive?(sim.frame.dive.quality==='early'?'Early dive':play.result==='safe'?'Clutch dive':'Dive'):''
    $('#coaching').textContent=diveTag?tel.primary+' · '+diveTag:tel.primary
    if(challenge && progress!=='continue'){
      $('#headline').textContent=progress==='won'?'Challenge complete!':'Try again'
      $('#coaching').textContent=progress==='won'?challenge.title:challenge.hint
      game.dataset.tone=progress==='won'?'win':'out'
    }
    if(pitching)$('#coaching').textContent=title+' · '+(state.runs-beforeState.runs)+' runs allowed'
    lastTelemetry=input.pitch?deliveryRead(input.pitch):[input.powerTick!==undefined && Math.round(input.power!*100)+'% power',tel.detail].filter(Boolean).join(' · ')
    telemetryEl.textContent=lastTelemetry
    renderBox()
    lastReplayable=contactTick>0 || play.result==='death'
    replayBtn.hidden=!lastReplayable
    lastBoardTitle=(box.turkeys>prevTurkeys?'TURKEY!':title).toUpperCase()
    lastBoardDetail=tel.primary
    syncJumbotron(lastBoardTitle,lastBoardDetail)
    coastRemaining=0
  }
  function startReplay(top=false){
    const source=top?reel.top?.input:lastInput
    if(dialog.open || mode!=='result' || !source)return
    audio.unlock()
    replaying=true
    sim.dispose()
    input={...source}
    sim=createSimulation(input.seed,decisions,input)
    view.setPitchPreview(null)
    view.setInning?.(top?reel.top!.before:beforeState)
    change('pitch','Instant replay','Tap or press Space to skip')
    previous=performance.now();remaining=0;freeze=0;returnTick=0
    contactTick=0;leaveAtThrow=[];coastRemaining=0;boardFlash=''
    view.update(sim.frame)
    syncJumbotron('INSTANT REPLAY','SLOW MOTION')
  }
  replayBtn.onclick=e=>{e.stopPropagation();startReplay()}
  highlight.onclick=()=>startReplay(true)
  function dive(){
    if(mode!=='flight' || replaying)return false
    const f=sim.frame
    if(!f.base || !f.arrivalTick || f.play || f.tick<=contactTick+35 || input.diveTick!==undefined)return false
    if(f.arrivalTick-f.tick>90)return false
    if(returnTick && f.tick-returnTick>160)return false
    input.diveTick=f.tick+1
    return true
  }
  function showMission(){
    mission.hidden=!challenge
    if(challenge)mission.textContent=challenge.title+' · '+challenge.brief
  }
  function setRole(){
    const role=pitching?'pitch':challenge?'challenges':'bat'
    game.dataset.role=role
    modes.textContent=challenge?'Clutch':pitching?'Pitch':'Bat'
    view.setPlayMode(pitching?'pitch':'bat')
    view.setDeadFans(deadFans)
    showMission()
    showWeights()
  }
  function resetToNewInning(){
    replaying=false;liveCoast=false;pointer=null;swipe=[]
    progress='continue';attemptPitch=0;reel=freshReel();diehardBonus=0
    state=challenge?createChallengeInning(challenge):fresh()
    beforeState=state;box=freshBox();bestBeforeInning=best;recordChimed=false
    markRelease(null);nextShift='center';lastInput=null;lastMilestones=[];lastBoardTitle='';lastBoardDetail='';lastTelemetry=''
    rest=0
    if(challenge)seed=challengeSeed(challenge,0)
    else if(dailyMode){dailyInfo=dailySeed();seed=dailyInfo.seed}
    else if(replay){seed=Number(requested)}
    else{seed=nextPitch();if(seed%5===0)seed++}
    sim.dispose()
    sim=createSimulation(seed,decisions,{shift:shift()})
    input={seed,holdTick:0,releaseTick:null}
    setRole()
    view.setPitchPreview(null)
    view.update(sim.frame)
    updateDailyUi()
    board()
    change('ready')
  }
  function switchMode(role:string,choice?:Challenge){
    pitching=role==='pitch'
    dailyMode=role==='daily'
    challenge=choice
    dialog.close()
    resetToNewInning()
  }
  dailyBtn.onclick=()=>switchMode(dailyMode?'bat':'daily')
  const challenges=$('#challenges')
  function showChallenges(){
    challenges.hidden=false
    challenges.replaceChildren(...CHALLENGES.map((c,i)=>{
      const button=document.createElement('button')
      button.dataset.challenge=c.id
      button.innerHTML='<b>'+(completed.includes(c.id)?'✓ ':i+1+' · ')+escapeHtml(c.title)+'</b>'+escapeHtml(c.brief)
      button.onclick=()=>switchMode('challenges',c)
      return button
    }))
  }
  for(const button of document.querySelectorAll<HTMLButtonElement>('#mode-picker button')){
    button.onclick=()=>{
      const role=button.dataset.mode!
      if(role==='challenges'){showChallenges();return}
      if(role===game.dataset.role && !dailyMode){dialog.close();return}
      switchMode(role)
    }
  }
  clearStands.onclick=()=>{
    deadFans.clear()
    liveCoast=false
    view.setDeadFans(deadFans)
    clearStands.hidden=true
    syncJumbotron()
  }
  function openHelp(){
    if(mode==='pitch' && input.releaseTick===null)bail()
    if(challenge)showChallenges()
    else challenges.hidden=true
    for(const b of document.querySelectorAll<HTMLButtonElement>('#mode-picker button'))
      b.setAttribute('aria-pressed',String(b.dataset.mode===game.dataset.role))
    clearStands.hidden=!deadFans.size
    if(!dailyMode)dailyInfo=dailySeed()
    updateDailyUi()
    almanacEl.innerHTML=formatCareerLedger(career,dailyInfo)
    audio.pause?.(true)
    // A native Esc dismissal restores focus before the asynchronous close event.
    // Don't let the first Space after dismissal activate the opener again.
    $('#help').blur()
    modes.blur()
    dialog.showModal()
    dialog.scrollTop=0
  }
  $('#help').onclick=modes.onclick=openHelp
  dialog.addEventListener('close',()=>{
    $('#help').blur()
    modes.blur()
    audio.pause?.(document.hidden)
    needsRedraw=true
  })
  document.addEventListener('visibilitychange',()=>{
    audio.pause?.(document.hidden || dialog.open)
  })
  function begin(deliverOnly=false,bowl?:PitchDelivery){
    if(dialog.open)return false
    if(replaying){
      replaying=false
      view.setInning?.(state)
      contactTick=0
      change('result')
      return begin(deliverOnly,bowl)
    }
    if(pitching && !bowl)return false
    if(mode==='flight')return !pitching && dive()
    if(mode==='pitch'){
      if(input.holdTick!==Infinity||input.bailTick!==undefined)return false
      input.holdTick=sim.frame.tick
      input.powerTick=input.holdTick
      input.power=Math.max(.45,1-.55*Math.abs(input.powerTick-115)/30)
      const pct=Math.round(input.power*100)
      punch(pct===100?'Max crush!':'Arrow power '+pct+'%!')
      $('#swing span').textContent='Release to swing!'
      $('#hint').textContent='Early to third · Center to second · Late to first'
      return true
    }
    audio.unlock()
    if(mode==='result'){
      if(!deliverOnly && !bowl && rest<.24 && contactTick>0)return false
      if(state.over || progress!=='continue'){
        resetToNewInning()
      }else{
        sim.dispose()
        seed=challenge?challengeSeed(challenge,++attemptPitch):(replay||dailyMode)?seed+1:nextPitch()
        game.dataset.seed=String(seed)
        sim=createSimulation(seed,decisions,{shift:shift()})
      }
    }
    splitSeen=false;liveCoast=false
    view.setPitchPreview(null)
    input=bowl?decideAiSwing(bowl,seed,state):{seed,holdTick:deliverOnly?Infinity:0,releaseTick:null,weight:currentWeight()}
    input.shift=shift()
    input.deadFans=[...deadFans]
    change('pitch',deliverOnly?'Hold at arrows':'Release to swing!',deliverOnly?'Hold at the arrows to lock power':'Early to third · Center to second · Late to first')
    previous=performance.now();remaining=0;freeze=0;returnTick=0
    contactTick=0;contactQuality=undefined;exitSpeed=undefined
    leaveAtThrow=[];coastRemaining=0;boardFlash=''
    view.update(sim.frame)
    if(!pitching)meter(sim.frame)
    syncJumbotron()
    return true
  }
  function release(){
    if(replaying || pitching)return
    if(mode==='pitch' && input.bailTick===undefined && input.releaseTick===null){
      if(sim.frame.tick<22 && input.holdTick===0 && input.powerTick===undefined){
        input.holdTick=Infinity
        $('#swing span').textContent='Hold at arrows'
        $('#hint').textContent='Hold at the arrows to lock power'
        return
      }
      if(input.holdTick===Infinity)return
      input.releaseTick=sim.frame.tick+1
      $('#swing span').textContent='Swing!'
      $('#bail').hidden=true
    }
  }
  function bail(){
    if(replaying || pitching)return
    if(mode==='pitch' && input.releaseTick===null && input.bailTick===undefined){
      input.bailTick=Math.max(1,sim.frame.tick)
      $('#swing span').textContent='Taking pitch'
      $('#bail').hidden=true
      game.classList.remove('danger')
    }
  }
  function deliveryRead(p:PitchDelivery){
    const signed=(x:number)=>Math.abs(x)<.005?'0':(x<0?'R ':'L ')+Math.abs(x).toFixed(2)
    return 'Aim '+signed(p.aimX)+' · Spin '+signed(p.spin)+' · '+Math.round(100*p.speed)+'%'
  }
  function showDelivery(p:PitchDelivery){
    scout.firstElementChild!.textContent=p.weight+' lb'
    scout.lastElementChild!.textContent=deliveryRead(p)
  }
  function showWeights(){
    for(const button of weights.querySelectorAll('button'))
      button.setAttribute('aria-pressed',String(Number(button.dataset.weight)===delivery.weight))
  }
  const canBowl=()=>pitching && (mode==='ready'||mode==='result')
  function preview(p:PitchDelivery|null){
    view.setPitchPreview(p?{...p,active:true}:null)
    showDelivery(p??delivery)
    needsRedraw=true
  }
  function adjust(change:Partial<PitchDelivery>){
    if(!canBowl())return
    delivery={...delivery,...change}
    showWeights()
    preview(delivery)
    syncJumbotron()
  }
  for(const button of weights.querySelectorAll('button')){
    button.onclick=()=>{button.blur();adjust({weight:Number(button.dataset.weight) as BallWeight})}
  }
  function bowl(p:PitchDelivery){
    if(!canBowl() && !replaying)return
    delivery=p
    begin(false,p)
  }
  function sample(e:PointerEvent){
    swipe.push({x:e.clientX,y:e.clientY,t:e.timeStamp})
    return decodeSwipe(swipe,innerWidth,innerHeight,delivery.weight)
  }
  pitchBtn.onclick=()=>{
    pitchBtn.blur()
    if(!pitching && (mode==='ready'||mode==='result'))begin(true)
  }
  game.onpointerdown=e=>{
    const el=e.target as Element
    if(el.closest('#bail')){bail();return}
    if(el.closest('#verdict-actions,#pitch-btn,#weights'))return
    if(e.button || !e.isPrimary || el.closest('nav') || pointer!==null)return
    if(document.activeElement instanceof HTMLElement && document.activeElement.closest('nav'))document.activeElement.blur()
    e.preventDefault()
    if(pitching){
      if(replaying || el.closest('#swing')){bowl(delivery);return}
      if(!canBowl() || el.closest('#panel'))return
      swipe=[]
      sample(e)
      pointer=e.pointerId
      game.setPointerCapture(pointer)
      preview(delivery)
      return
    }
    if(begin()){pointer=e.pointerId;origin=e.clientY;game.setPointerCapture(pointer)}
  }
  game.onpointermove=e=>{
    if(e.pointerId!==pointer)return
    if(pitching)preview(sample(e))
    else if(origin-e.clientY>72)bail()
  }
  game.onpointerup=e=>{
    if(e.pointerId!==pointer)return
    pointer=null
    if(!pitching){release();return}
    const p=sample(e)
    swipe=[]
    preview(null)
    if(p)bowl(p)
  }
  function cancelInput(){
    pointer=null
    if(swipe.length){swipe=[];preview(null)}
    bail()
  }
  game.onpointercancel=cancelInput
  window.addEventListener('blur',cancelInput)
  window.onkeydown=e=>{
    if(dialog.open)return
    if(e.code==='KeyM' && !e.repeat){toggleMute();return}
    if(e.code==='KeyR' && !e.repeat && mode==='result'){startReplay();return}
    if(e.code==='Escape'){cancelInput();return}
    if(canBowl() && pointer===null){
      const key=e.code
      if(key==='ArrowLeft'||key==='ArrowRight'){
        e.preventDefault()
        adjust({aimX:Math.max(-.78,Math.min(.52,delivery.aimX+(key==='ArrowLeft'?.1:-.1)))})
      }
      if(key==='KeyQ'||key==='KeyE')adjust({spin:Math.max(-1,Math.min(1,delivery.spin+(key==='KeyQ'?.2:-.2)))})
      if(/^Digit[123]$/.test(key))adjust({weight:([8,12,16] as const)[Number(key[5])-1]})
    }
    if(e.code!=='Space'||e.repeat)return
    if(document.activeElement?.matches('nav button:focus-visible,#pitch-btn:focus-visible'))return
    e.preventDefault()
    if(pointer!==null)return
    if(pitching)bowl(delivery)
    else begin()
  }
  window.onkeyup=e=>{if(e.code==='Space' && pointer===null)release()}
  function meter(f:Frame){
    const t=f.tick+1-CONTACT
    scouting(f)
    $('#needle').style.left=needleX(f.tick)+'%'
    powerBar.style.width=Math.round(Math.max(0,Math.min(1,input.power??f.lean))*100)+'%'
    const zone=t>=-24&&t<=-12?'3':t>=-6&&t<=6?'2':t>=12&&t<=24?'1':''
    if(zone)meterEl.dataset.zone=zone
    else meterEl.removeAttribute('data-zone')
    if(!replaying && f.inside && f.tick>=44 && !input.bailTick && input.releaseTick===null){
      game.classList.add('danger')
      $('#swing span').textContent='Inside pitch!'
      $('#hint').textContent='Release early or bail • Swipe up / Esc'
    }
  }
  function advance(){
    // The original engine reads reach only from 144 ticks of lean. While it lacks
    // a native power lock, convert the locked strength on the release step alone.
    const tick=sim.frame.tick+1
    const legacyPower=input.powerTick!==undefined && input.power!==undefined
      && sim.frame.powerLocked===undefined && input.releaseTick===tick
    const f=sim.step(legacyPower?{...input,holdTick:tick-Math.round(144*input.power!)}:input)
    for(const e of f.events){
      audio.event(e)
      if(e.kind==='contact'){
        change('flight','','');contactTick=e.tick;contactQuality=e.quality
        const force=(e.quality??0)*(e.power??f.lean)
        freeze=.055+.018*Math.max(0,(force-.75)/.25)
        if(force>=.85){
          punch('Squared up!')
          light((input.releaseTick??CONTACT)-CONTACT)
        }
        if(f.ballVel)exitSpeed=Math.hypot(f.ballVel.x,f.ballVel.y,f.ballVel.z)
      }
      if(e.kind==='return'){
        returnTick=e.tick
        leaveAtThrow=f.pins.filter(p=>p.base===f.base && !p.down).map(p=>p.id)
      }
      if(e.kind==='dive'){
        if(e.quality)punch('Clutch dive!')
        syncJumbotron(e.quality?'CLUTCH DIVE!':'EARLY DIVE',names[f.base??1]+' base')
      }
    }
    audio.sync?.(f)
    view.update(f)
    if(challenge && !splitSeen && (returnTick || f.windup))splitSeen=isSplit(f.pins.filter(p=>p.base===f.base && !p.down))
    if(f.play)finish(f.play)
  }
  function feedback(f:Frame){
    if(!pitching && mode==='pitch' && input.releaseTick===null)meter(f)
    if(mode==='flight' && f.base){
      const up=f.pins.filter(p=>p.base===f.base && !p.down)
      for(const el of leave.children)el.className='down'
      for(const p of up)leave.children[p.id-1].className=''
      const split=isSplit(up)
      live.hidden=false
      const callText=split?up.map(p=>p.id).join('–')+' split':names[f.base]+' • '+up.length+' left'
      $('#call').textContent=callText
      $('#detail').textContent=returnTick?'Spare attempt':f.windup?(up.length<=3?splitCall(up.map(p=>p.id),seed):'Fielder lining up'):'Runner advancing'
      // The leave can change even after release. Call the visible pins once per leave.
      if((split || up.length===1) && returnTick && !f.dive && boardFlash!==callText){
        boardFlash=callText
        const leaveCall=split?callText:'Pin '+up[0].id
        punch(leaveCall+'!')
        syncJumbotron(leaveCall.toUpperCase(),'SPARE ATTEMPT')
      }
      const total=Math.max(1,(f.arrivalTick??f.tick+1)-contactTick)
      const fraction=(f.tick-contactTick)/total
      $('#race i').style.width=Math.min(100,100*fraction)+'%'
      const rem=(f.arrivalTick??f.tick)-f.tick
      const fastForward=Boolean(returnTick && f.tick-returnTick>160)
      const showZone=!pitching && !replaying && !f.dive && !fastForward && f.arrivalTick!==undefined && f.tick>contactTick+35
      diveZone.hidden=!showZone
      if(showZone){
        diveZone.style.width=(100*(DIVE_MAX-DIVE_MIN)/total)+'%'
        diveZone.style.right=(100*DIVE_MIN/total)+'%'
      }
      if(f.dive){
        diveCue.hidden=false
        diveCue.className=f.dive.quality==='perfect'?'good':'early'
        diveCue.textContent=f.dive.quality==='perfect'?'Clutch dive!':'Early dive!'
      }else if(showZone && rem<=DIVE_MAX && rem>=DIVE_MIN){
        diveCue.hidden=false
        diveCue.className='hot'
        diveCue.innerHTML='Dive now! <kbd>Space</kbd>'
      }else if(showZone && rem<=90 && rem>DIVE_MAX){
        diveCue.hidden=false
        diveCue.className=''
        diveCue.textContent='Get ready…'
      }else{
        diveCue.hidden=true
      }
    }
  }
  function playbackRate(t:number){
    if(mode==='pitch')return t<130?1.45:.42
    if(t-contactTick<13)return replaying?.45:.7
    if(replaying)return returnTick?.72:.95
    if(returnTick)return t-returnTick>165?4:1.1
    return 1.65
  }
  function coast(f:Frame){
    for(const e of f.events){
      if(e.kind!=='fanHit' || !liveCoast || e.seat===undefined || deadFans.has(e.seat))continue
      deadFans.add(e.seat)
      view.setDeadFans(deadFans)
      diehardBonus++
      combo++
      state={...state,runs:state.runs+1}
      board()
      const call=combo===1?'Diehard bonk +1!':'Pachinko ×'+combo+'!'
      const section=e.section===undefined?'':' Section '+e.section+'!'
      punch(combo===1?call:call+section)
      audio.event(e)
      lastBoardTitle=call.toUpperCase()
      lastBoardDetail='DIEHARD +'+diehardBonus+section
      syncJumbotron(lastBoardTitle,lastBoardDetail)
    }
  }
  let rest=0
  function render(now:number){
    const dt=Math.max(0,Math.min(.1,(now-previous)/1000))
    previous=now
    if(needsRedraw && !document.hidden){
      view.draw(sim.frame,0)
      needsRedraw=false
    }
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
      }else if(mode==='result' && rest<restLimit() && sim.coast){
        coastRemaining+=dt
        const stepCost=1/HZ
        let steps=0
        while(coastRemaining>=stepCost && steps<12){
          coastRemaining-=stepCost
          const frame=sim.coast()
          coast(frame)
          if(frame.events.length)view.update(frame)
          steps++
        }
        if(steps){
          if(!sim.frame.events.length)view.update(sim.frame)
          audio.sync?.(sim.frame)
        }
      }
      if(rest<restLimit() || swipe.length)view.draw(sim.frame,dt)
      if(mode==='result'||mode==='ready')rest+=dt
    }
    requestAnimationFrame(render)
  }
  function restLimit(){
    if(mode!=='result')return .65
    return sim.frame.play?.result==='homer'?5.4:sim.frame.play?.result==='death'?4:2.4
  }
  window.addEventListener('resize',()=>{rest=0;needsRedraw=true})
  updateDailyUi()
  setRole()
  view.update(sim.frame)
  board()
  change('ready')
  swing.disabled=false
  requestAnimationFrame(render)
}
start().catch(error=>{
  $('#swing span').textContent='Park unavailable'
  $('#hint').textContent='Reload to try again'
  console.error(error)
})
