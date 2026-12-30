import css from './style.css?inline'
document.head.appendChild(document.createElement('style')).textContent=css
import { CONTACT,HZ,STADIUM_LIGHTS,type Base,type Frame,type Play,type Swing,type Result,type Shift,type Pin,type PitchDelivery,type BallWeight } from './contracts'
import { decideAiSwing } from './aiBatter'
import { COURSE, freshDuel, freshRush, multiplier, rounds, scoreShot, scoreTurn, targetName, winner } from './rush'
import { CAMPAIGN } from './campaign'
import { nextChallenge } from './challenges'
import { controller,feedbackMotor } from './pad'
import { strike,closeRace,finishCamera } from './impact'
import { ARROW_PLATEAU_TICKS, computeReleaseVisual } from './laneTiming'
import { dashWindow } from './engine'
import { decodeSwipe,type SwipeSample } from './swipe'
import { formatReelSummary,freshReel,recordHighlight } from './highlights'
import { CHALLENGES,challengeSeed,checkChallenge,createChallengeInning,loadCompletedChallenges,markChallengeComplete,type Challenge,type ChallengeProgress } from './challenges'
import { arrowTickFor,createSimulation,DIVE_MAX,DIVE_MIN,SIDE,WINDOW,initEngine,powerAtTick,weightForSeed } from './engine'
import { chooseShift,decide } from './defense'
import { apply,fresh,freshBox,recordPlay,resolve } from './rules'
import { createView } from './view'
import { createAudio } from './audio'
import raidTrack from './raid.mp3?inline'
import './wildlifeAudio'
import flightTrack from './flight.mp3?inline'
import { createBowlingScreen, sideBySide, type BowlingClip } from './bowlingScreen'
import { schedule, type Cue } from './channel'
import { BUILD_VERSION } from './version'
import { battingCall,cleanExitCall,closeFinishCall,corpseBounceCall,diveCall,dragCall,fielderDownCall,highlightCall,inningSummary,lightShatterCall,obituary,pachinkoCall,pitchModeCall,ruling,splitCall,streakCall,weightCall } from './copy'
import { dailySeed,loadCareer,recordInning,saveCareer } from './stats'
import { escapeHtml,formatCareerLedger,formatPlayChip,formatSwingTelemetry,formatWeightBadge } from './hud'

const $ = <T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s)!
const game=$('#game'), dialog=$<HTMLDialogElement>('dialog'), swing=$<HTMLButtonElement>('#swing')
const sound=$('#sound'),audio=createAudio({raid:raidTrack,flight:flightTrack})
const verdict=$('#verdict'), live=$('#live'), meterEl=$('#meter'), powerBar=$('#power i'), lastMark=$('#last')
const boxEl=$('#box'), streakEl=$('#streak'), replayTag=$('#replay-tag'), replayBtn=$<HTMLButtonElement>('#replay')
const diveCue=$('#dive-cue'), diveZone=$('#dive-zone'), telemetryEl=$('#telemetry')
const dailyTag=$('#daily-tag'), dailyBtn=$<HTMLButtonElement>('#daily-btn'), almanacEl=$('#almanac')
const scout=$('#scout'),impact=$('#impact'),flash=$('#flash'),field=$('#field')
const pitchBtn=$<HTMLButtonElement>('#pitch-btn'), weights=$('#weights'), modes=$('#modes')
const highlight=$('#highlight'),mission=$('#mission'),bonus=$('#bonus'),clearStands=$('#clear-stands')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const reads={left:'Shifted left · 1st & 2nd open',right:'Shifted right · 2nd & 3rd open',center:'Deep center'}
// The arrows are a place on the lane, so a faster ball reaches them sooner.
const arrowTick=(f:Frame)=>arrowTickFor(f.contactTick)
const lockPower=(f:Frame)=>powerAtTick(f.tick,f.contactTick)
const isSplit=(up:Pin[])=>up.length===2 && Math.hypot(up[0].pos.x-up[1].pos.x,up[0].pos.z-up[1].pos.z)>1.5

// Sits beside the far end of the lane, so the next instruction is already in view.
const cue=document.createElement('div')
cue.id='cue'
cue.hidden=true
cue.setAttribute('aria-hidden','true')
cue.append(document.createElement('b'),document.createElement('span'))
game.append(cue)
let cueTone='',cuePct=-1,cueText=''
/** Runs every frame, so it compares before it builds anything. */
function setCue(tone='',text='',pct=-1){
  if(tone===cueTone && text===cueText && pct===cuePct)return
  cueTone=tone;cueText=text;cuePct=pct
  cue.hidden=!tone
  cue.dataset.tone=tone
  cue.firstElementChild!.textContent=pct>=0?pct+'%':tone==='danger'?'Inside!':''
  cue.lastElementChild!.textContent=text
}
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
  death:'Killed by pitch',homer:'Home run!',clear:'All ten!',safe:'Safe!',out:'Bowled out'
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
  const motor=feedbackMotor()
  const review=finishCamera()
  const reviewTag=document.createElement('div')
  reviewTag.id='finish-review'
  reviewTag.hidden=true
  game.append(reviewTag)
  function endReview(){
    if(!reviewTag.hidden){
      view.setInning?.(state)
      view.update(sim.frame)
      needsRedraw=true
      reviewTag.hidden=true
    }
    review.reset()
  }
  const crt=createBowlingScreen(game,clip=>audio.fanfare(clip))
  let pendingClip:BowlingClip|Cue|undefined, splitLabel='', clipAge=0
  function dismissClip(){
    endReview()
    pendingClip=undefined
    splitLabel=''
    crt.dismiss()
  }
  function cueClip(dt:number){
    if(!pendingClip)return
    clipAge+=dt
    const frame=sim.frame
    const homer=frame.play?.result==='homer' && !frame.cleanExit
    // Yield the entire race to the field. On a bleacher homer wait through the final
    // bounce and the landing of the last spectator, even on a slow phone.
    if(clipAge<(homer?2.15:pendingClip==='lightOut'?2.15:pendingClip==='cleanExit'?1.85:pendingClip==='death'?1.45:1.05))return
    if(homer && clipAge<5){
      const elapsed=(frame.coastTick??frame.tick)-(frame.fanHits?.at(-1)?.tick??frame.tick)
      const v=frame.ballVel
      if(elapsed<HZ || (v && Math.hypot(v.x,v.y,v.z)>.85))return
    }
    const count=frame.fanHits?.length??0
    // Only count a visit once the play and any replay have finished.
    const cue=pendingClip
    pendingClip=undefined
    if(cue!=='twin' && cue!=='raid' && cue!=='flight' && cue!=='short' && cue!=='lightOut'){
      const key='tv.'+cue
      const visit=load(key)
      const episode=schedule(cue,visit)
      save(key,visit+1)
      if(episode)return crt.play('short',{episode,seed,count})
      if(cue==='suite')return
      if(cue==='miss'||cue==='whiff'||cue==='safe')return
    }
    crt.play(cue,{seed,count:cue==='lightOut'?outLights().size:count,subtitle:cue==='split'?splitLabel+' · DAD KEPT THE HOUSE'
      :cue==='lightOut'?(outLights().size>=4?'ALL 4 TOWERS DESTROYED · +8 BONUS':'FLOODLIGHT SHATTERED · +3 BONUS')
      :cue==='cleanExit'?'PARKING LOT TOTALED · AIM FOR LIGHTS'
      :cue==='fielderDown'?'NO SPARE ATTEMPT FORTHCOMING'
      :cue==='homer'?count ? count+' DOWN · '+(count===1?'SINGLE SEAT AVAILABLE':'GROUP RATE STILL APPLIES'):'THE NET WAS AN ADD-ON'
      :undefined})
  }
  const params=new URLSearchParams(location.search)
  const requested=params.get('seed')
  const replay=requested!==null && /^\d{1,9}$/.test(requested)
  let dailyMode=!replay && params.has('daily')
  const startMode=dailyMode?'daily':params.get('mode')??document.body.dataset.playMode
  let pitching=startMode==='pitch'
  let duel=startMode==='duel'?freshDuel():null
  let rush=duel?.players[0]??(startMode==='rush'?freshRush():null), rushBest=load('rushBest')
  let practice=startMode==='practice',drillSeed=1013,slow=true
  const arcade=()=>!!rush||practice
  const target=$('#target'),strip=$('#course')
  const drill=$('#drill')
  let challenge:Challenge|undefined,progress:ChallengeProgress='continue',attemptPitch=0,splitSeen=false
  let completed=loadCompletedChallenges(),reel=freshReel()
  const deadFans=new Set<number>()
  const arcadeSeats=new Set<number>()
  const fallenFans=()=>arcade()?arcadeSeats:deadFans
  const brokenLights=new Set<number>()
  const arcadeLights=new Set<number>()
  const outLights=()=>arcade()?arcadeLights:brokenLights
  let diehardBonus=0,liveCoast=false,combo=0,lastReplayable=false
  let inningFanKills=0,inningBestCombo=0,inningFanBonus=0,inningLightsBroken=0,inningPitchK=0,inningPitchOuts=0
  let delivery:PitchDelivery={weight:12,speed:1,spin:0,aimX:0}
  let swipe:SwipeSample[]=[]
  let dailyInfo=dailySeed()
  const nextPitch=()=>1+Math.floor(Math.random()*999999999)
  let state=fresh(), beforeState=state, box=freshBox(), bestBeforeInning=best, recordChimed=false
  if(rush)bestBeforeInning=rushBest
  let seed=replay?Number(requested):dailyMode?dailyInfo.seed:nextPitch()
  if(!replay && !dailyMode && seed%5===0)seed++
  if(rush)seed=COURSE[0].seed
  if(practice)seed=drillSeed
  let sim=createSimulation(seed,decisions)
  let input:Swing={seed,holdTick:0,releaseTick:null}, lastInput:Swing|null=null
  let mode:'ready'|'pitch'|'flight'|'result'='ready', replaying=false, replayCoasting=false, replayCoastElapsed=0
  let previous=performance.now(),remaining=0,freeze=0,returnTick=0
  let contactTick=0,contactQuality:number|undefined,exitSpeed:number|undefined
  let leaveAtThrow:number[]=[],coastRemaining=0,boardFlash=''
  let fielderKnocked=false,corpseHitBase:Base|undefined
  let smoothFlightRate=1
  const deadBases=():Base[]=>([1,2,3] as Base[]).filter(b=>{const id=state.bases[b-1];return id!==null && state.deaths.includes(id)})
  const buildMeta=document.querySelector<HTMLElement>('#build-meta')
  if(buildMeta)buildMeta.textContent=BUILD_VERSION
  let lastBoardTitle='',lastBoardDetail='',lastTelemetry='',lastMilestones:string[]=[]
  let needsRedraw=false,nextShift:Shift='center'
  const leave=$('#leave')
  for(let row=0;row<4;row++)for(let col=0;col<=row;col++){
    const pin=document.createElement('i')
    pin.style.left=(1.5-row/2+col)*14+'px'
    pin.style.top=(3-row)*13+'px'
    leave.append(pin)
  }
  let pointer:number|null=null,origin=0,originX=0
  /** The release on the 12 lb clock the coaching is written for. Other weights cross the plate sooner or later. */
  const releaseRead=()=>input.releaseTick===null?null:input.releaseTick+CONTACT-(sim.frame.contactTick??CONTACT)
  const shift=()=>challenge?challenge.shift:replay||dailyMode||arcade()?undefined:nextShift
  const currentWeight=():BallWeight|undefined=>pitching?delivery.weight:seed>1000?sim.frame.weight??weightForSeed(seed):undefined
  function syncJumbotron(headline?:string,detail?:string){
    view.setBoard?.({
      runs:rush?.points??state.runs,outs:state.outs,strikes:state.strikes,
      deaths:state.deaths.length,batter:state.batter,
      fanKills:deadFans.size,fanBonus:diehardBonus,lightsOut:outLights().size,weight:currentWeight(),
      ...(headline?{headline}:{}),...(detail?{detail}:{}),
    })
  }
  function updateDailyUi(){
    dailyTag.hidden=!dailyMode
    dailyBtn.textContent=dailyMode?'Switch to free play':'Play daily challenge ('+dailyInfo.date+')'
  }
  function board(){
    game.dataset.seed=String(seed)
    if(!pitching && !challenge && !arcade() && state.runs>best){best=state.runs;save('best',best)}
    bonus.hidden=!diehardBonus
    bonus.textContent='Diehard +'+diehardBonus
    $('#runs').textContent=String(duel?.players[0].points??rush?.points??(practice?box.hits:state.runs))
    $('.score span').textContent=duel?'P1':rush?'Pts':practice?'Hits':pitching?'AI runs':state.runs===1?'Run':'Runs'
    $('#record-label').textContent=duel?'P2':'Best'
    $('#best').textContent=String(duel?.players[1].points??(rush?rushBest:best))
    updateCourse()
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
  function updateCourse(){
    target.hidden=!arcade()
    strip.hidden=!rush
    if(practice)target.textContent='Practice · '+(slow?'Slow':'Live')+' · '+box.clears+' clears'
    if(!rush)return
    const shot=rush.shots.length,call=state.over?undefined:COURSE[shot]
    const prefix=duel?'P'+(duel.turn+1)+' · ':'Aim '
    target.textContent=call?prefix+targetName(call.target)+' ×'+multiplier(rush):duel?winner(duel):rush.calls+'/10 called'
    const scores=duel?Array.from({length:2*rounds},(_,i)=>duel!.players[i%2].shots[Math.floor(i/2)]):rush.shots
    const index=duel?2*shot+duel.turn:shot
    strip.replaceChildren(...COURSE.map((entry,i)=>{
      const cell=document.createElement('span')
      const base=duel?COURSE[Math.floor(i/2)].target:entry.target
      cell.textContent=i<index?String(scores[i]):base+'B'
      cell.className=i===index?'current':i>index?'future':scores[i]?'earned':'lost'
      return cell
    }))
    strip.setAttribute('aria-label',call?'Pitch '+(index+1)+' of 10. '+target.textContent:'Complete')
  }
  function renderBox(){
    boxEl.hidden=!state.over || !!challenge || !!duel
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
    const recordBadge=!pitching && (rush?rush.points:state.runs)>bestBeforeInning?'<div class="record-badge">New best</div>':''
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
    pitchBtn.hidden=pitching || next==='pitch'
    pitchBtn.disabled=!idle
    $('#pitch-btn span').textContent=progress==='won'?'Next goal':progress==='lost'?'Retry':state.over?(rush?'Run again':'New inning'):next==='result'?(practice?'Repeat':'Next pitch'):'Pitch'
    drill.hidden=!practice||!idle
    if(duel&&idle)$('#pitch-btn span').textContent=state.over?'Rematch':'P'+(duel.turn+1)+' · Pitch'
    weights.hidden=!pitching
    for(const el of weights.querySelectorAll('button'))el.disabled=!idle
    if(idle){
      delete game.dataset.batStep
      label=state.over&&!rush?'New inning':'Swing'
      hint=matchMedia('(pointer: coarse)').matches
        ?'Tap Pitch, hold at the 7 arrows, then release on a band'
        :'Press Enter for next pitch · Hold Space at the 7 arrows · Release on a band'
    }
    if(pitching && !replaying){
      delete game.dataset.batStep
      label=idle?'Bowl':'AI batting'
      hint=idle?(matchMedia('(pointer: coarse)').matches?'Swipe up to bowl · Bend for spin':'Swipe up to bowl · ← → aim · Q / E spin · 1 / 2 / 3 weight · Space bowls'):'Watch the batter'
    }
    scout.hidden=replaying || next==='flight' || (next==='result' && !pitching)
    if(!scout.hidden)scouting(sim.frame)
    game.dataset.mode=next
    game.classList.remove('danger')
    if(next!=='pitch')setCue()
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
    const read=[pitch&&pitch+' pitch',weight&&formatWeightBadge(weight)].filter(Boolean).join(' · ')
    if(scout.firstElementChild!.textContent!==positioning)scout.firstElementChild!.textContent=positioning
    if(scout.lastElementChild!.textContent!==read)scout.lastElementChild!.textContent=read
  }
  function needleX(tick:number,ct=CONTACT){
    const t=tick+1-ct
    return Math.min(99,t<-27?2+10*tick/Math.max(1,ct-27):50+t*38/27)
  }
  const lift=SIDE/2
  document.querySelectorAll<HTMLElement>('.lift').forEach((el,i)=>{
    el.style.left=needleX(CONTACT-1+(i?lift:-lift))+'%'
  })
  function markRelease(tick:number|null){
    const trace=$('#trace')
    trace.hidden=tick===null || state.over
    if(tick!==null){
      const delta=tick-CONTACT
      trace.style.setProperty('--release',Math.min(99,Math.max(1,50+delta*100/64))+'%')
      trace.setAttribute('aria-label','Release '+Math.abs(delta)+' ticks '+(delta<0?'before':'after')+' center')
    }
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
  function shouldCoastReplay(f:Frame){
    if(!f.play || !sim.coast)return false
    if(f.play.result==='homer' || f.play.result==='death')return true
    const v=f.ballVel
    return !!v && Math.hypot(v.x,v.y,v.z)>.85
  }
  function replayCoastDone(f:Frame,elapsed:number){
    if(!f.play)return true
    if(f.play.result==='homer'){
      if(f.cleanExit)return elapsed>=(f.lightHit?3.4:2.8)
      const v=f.ballVel, spd=v?Math.hypot(v.x,v.y,v.z):0
      const lastHit=f.fanHits?.at(-1)?.tick
      const sinceHit=lastHit!==undefined?((f.coastTick??f.tick)-lastHit)/HZ:Infinity
      // Wait until every struck spectator has fallen and the ball stops moving (up to the 5s coast cap).
      return elapsed>=5 || (elapsed>=1.2 && spd<=.75 && sinceHit>=.85)
    }
    if(f.play.result==='death')return elapsed>=2.6
    const v=f.ballVel, spd=v?Math.hypot(v.x,v.y,v.z):0
    return elapsed>=2.2 || (elapsed>=.45 && spd<=.75)
  }
  function finish(play:Play){
    liveCoast=!replaying && play.result==='homer'
    combo=0
    if(play.result==='death' && !reduced.matches && !replayCoastElapsed){
      field.animate([{filter:'grayscale(1)'},{filter:'grayscale(1)',offset:.52},{filter:'none'}],470)
    }
    if((play.result==='clear'||play.result==='homer') && !replayCoastElapsed){
      punch(play.result==='clear'?'All ten!':'Home run!')
      light((releaseRead()??CONTACT)-CONTACT)
    }
    if(replaying){
      const coasted=replayCoastElapsed>0
      replaying=false;replayCoasting=false;replayCoastElapsed=0
      view.setInning?.(state)
      view.setDeadFans(fallenFans())
      view.setBrokenLights(outLights())
      change('result')
      telemetryEl.textContent=lastTelemetry
      renderBox()
      replayBtn.hidden=!lastReplayable
      syncJumbotron(lastBoardTitle||undefined,lastBoardDetail||undefined)
      coastRemaining=0
      if(coasted)rest=restLimit()
      return
    }
    const prevTurkeys=box.turkeys
    beforeState=state
    const turn=duel?scoreTurn(duel,play):null
    const shot=turn??(rush?scoreShot(rush,play):null)
    if(shot){
      if(turn)duel=turn.duel
      rush=duel?duel.players[duel.turn]:shot.next
      if(!duel&&shot.done&&rush.points>rushBest){
        rushBest=rush.points
        save('rushBest',rushBest)
        audio.fanfare?.('record')
      }
    }
    state=apply(state,play)
    if(arcade())state={...state,over:!!shot?.done}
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
    if(pitching && state.outs>beforeState.outs){
      inningPitchOuts++
      if(beforeState.strikes===2 && ['whiff','taken','foul'].includes(play.result))inningPitchK++
    }
    if(state.over && !challenge && !arcade()){
      if(!pitching){
        const rec=recordInning(career,state,{...box,fanKills:inningFanKills,bestFanCombo:inningBestCombo,fanBonus:inningFanBonus,lightsBroken:inningLightsBroken},dailyMode?{dailyDate:dailyInfo.date,dailySeed:dailyInfo.seed}:{})
        career=rec.next
        best=Math.max(best,career.bestRuns)
        lastMilestones=rec.milestones
        saveCareer(career)
      }else if(inningPitchOuts || inningPitchK || inningFanKills || inningLightsBroken){
        career={...career,
          totalFanKills:career.totalFanKills+inningFanKills,
          bestFanCombo:Math.max(career.bestFanCombo,inningBestCombo),
          totalFanBonus:career.totalFanBonus+inningFanBonus,
          totalLightsBroken:career.totalLightsBroken+inningLightsBroken,
          pitchStrikeouts:career.pitchStrikeouts+inningPitchK,
          pitchOuts:career.pitchOuts+inningPitchOuts,
        }
        saveCareer(career)
      }
    }
    board()
    if(!pitching && !challenge && !arcade() && !recordChimed && state.runs>bestBeforeInning && state.runs>0){
      recordChimed=true
      audio.fanfare?.('record')
    }
    const deadMoved=play.result!=='death' && beforeState.bases.some((id,i)=>id!==null && beforeState.deaths.includes(id) && state.bases[i]!==id)
    const deadScorer=beforeState.bases.find(id=>id!==null && beforeState.deaths.includes(id) && !state.bases.includes(id))
    if(deadMoved)audio.fanfare?.('drag')
    if(box.turkeys>prevTurkeys){audio.fanfare?.('turkey');punch('Turkey!')}
    const prevShift=nextShift
    nextShift=chooseShift(box.history,state)
    if(!pitching && !challenge && !arcade() && !replay && !dailyMode && nextShift!==prevShift)audio.fanfare?.('shift')
    if(!pitching)markRelease(releaseRead())
    clipAge=0
    const leave=sim.frame.pins.filter(p=>p.base===sim.frame.base && !p.down).map(p=>p.id)
    pendingClip=play.result==='homer' && sim.frame.cleanExit?'cleanExit'
      :returnTick && leaveAtThrow.length===2 && leave.length===1 && leaveAtThrow.includes(leave[0])?'suite'
      :fielderKnocked && ['safe','clear','miss'].includes(play.result)?'fielderDown'
      :sideBySide(leaveAtThrow) || sideBySide(leave)?'twin'
      :box.turkeys>prevTurkeys?'turkey'
      :play.result==='out' && leaveAtThrow.length===1 && !leave.length?'raid'
      :play.result==='safe' && sim.frame.dive?.quality==='perfect'?'dive'
      :splitLabel?'split'
      :play.result==='clear' && seed%2===1?'flight'
      :play.result==='taken'?undefined:play.result
    const runs=state.runs-beforeState.runs
    const title=state.outs>beforeState.outs && beforeState.strikes===2 && ['whiff','taken','foul'].includes(play.result)
      ? 'Strikeout' : play.result==='homer' && sim.frame.cleanExit ? 'Out of the park!' : headlines[play.result]
    change('result')
    game.dataset.tone=play.result==='death'?'death':state.outs>beforeState.outs?(pitching?'win':'out'):['safe','clear','homer'].includes(play.result)?(pitching?'out':'win'):'neutral'
    $('#headline').textContent=state.over?'Inning over • '+state.runs+(state.runs===1?' run':' runs'):title+(runs?' +'+runs:'')
    const outMargin=play.result==='out' && sim.frame.arrivalTick?(sim.frame.arrivalTick-play.tick)/HZ:Infinity
    let line=pitching
      ? pitchModeCall(play.result,input.pitch?.weight??delivery.weight,input.pitch?.spin??0,seed)
      : play.result==='death'
        ? obituary(beforeState.batter,state.deaths.length,seed)
        : deadScorer!=null
          ? dragCall(deadScorer,'home',seed)
          : play.result==='homer' && sim.frame.cleanExit
            ? cleanExitCall(currentWeight(),seed)
            : fielderKnocked && ['safe','clear','miss','foul'].includes(play.result)
              ? fielderDownCall(seed)
              : corpseHitBase
                ? corpseBounceCall(corpseHitBase,seed)
                : swingRuling(play)
    if(!state.over && !pitching){
      if(sim.frame.dive)line=diveCall(sim.frame.dive.quality==='perfect',diveSaved,seed)
      else if(box.turkeys>prevTurkeys || (['clear','homer'].includes(play.result) && box.clearStreak>=3) || (['safe','clear','homer'].includes(play.result) && box.currentStreak>=3))
        line=streakCall(box.currentStreak,box.clearStreak,seed)
      else if(play.result==='out' && outMargin<=.15)line=closeFinishCall(false,outMargin,seed)
    }
    $('#ruling').textContent=state.over?title+' — '+inningSummary(state.runs,state.outs,state.deaths.length,seed):line
    const tel=formatSwingTelemetry({
      releaseTick:input.releaseTick,expectedContactTick:sim.frame.contactTick,
      powerTick:input.powerTick,contactTick,lean:sim.frame.lean,quality:contactQuality,
      exitSpeed,play,arrivalTick:sim.frame.arrivalTick,dive:sim.frame.dive,
      returnTick:returnTick||undefined,leaveAtThrow:returnTick?leaveAtThrow.length:undefined,
      bailed:Boolean(input.bailTick),
      powerLocked:input.powerTick!==undefined?input.power:undefined,
      weight:currentWeight(),
    })
    const diveTag=sim.frame.dive?(sim.frame.dive.quality==='early'?'Early dive':play.result==='safe'?'Clutch dive':'Dive'):''
    const chaosTag=fielderKnocked?'Fielder KO':corpseHitBase?'Corpse bounce':''
    const cleanTip=play.result==='homer' && sim.frame.cleanExit?'Clean exit · Snipe floodlights (+3) or dial 78–92% for Bleacher Pachinko':''
    $('#coaching').textContent=[cleanTip||tel.primary,f.dashTick&&'Sprint',diveTag,chaosTag].filter(Boolean).join(' · ')
    if(challenge && progress!=='continue'){
      $('#headline').textContent=progress==='won'?'Challenge complete!':'Try again'
      const next=nextChallenge(challenge.id,completed)
      $('#coaching').textContent=progress==='won'?(next?'Next · '+next.title:'All '+CHALLENGES.length+' complete!'):challenge.hint
      if(progress==='won'&&!next)$('#pitch-btn span').textContent='Goals'
      game.dataset.tone=progress==='won'?'win':'out'
    }
    if(pitching)$('#coaching').textContent=title+' · '+(state.runs-beforeState.runs)+' runs allowed'
    if(shot){
      $('#headline').textContent=shot.done?'Rack Rush · '+shot.next.points+' pts':title+' · +'+shot.points
      if(duel&&shot.done)$('#headline').textContent=winner(duel)+' · '+duel.players.map(p=>p.points).join('–')
      const ball=duel?'Round '+shot.next.shots.length+'/'+rounds:'Ball '+shot.next.shots.length+'/10'
      $('#ruling').textContent=shot.label+' · '+(shot.done?'Final ball +'+shot.points:ball)
    }
    lastTelemetry=input.pitch?deliveryRead(input.pitch)+' · '+formatWeightBadge(input.pitch.weight):tel.detail
    if(input.hook && contactTick && play.result!=='homer')lastTelemetry+=(input.hook<0?' · Hook left':' · Hook right')
    telemetryEl.textContent=lastTelemetry
    renderBox()
    lastReplayable=contactTick>0 || play.result==='death'
    replayBtn.hidden=!lastReplayable
    lastBoardTitle=(shot?shot.label+' +'+shot.points:box.turkeys>prevTurkeys?'TURKEY!':title).toUpperCase()
    lastBoardDetail=tel.primary
    syncJumbotron(lastBoardTitle,lastBoardDetail)
    coastRemaining=0
  }
  /** Comment on the swing when it was the story. Otherwise the plain ruling says more. */
  function swingRuling(play:Play){
    const power=input.power??sim.frame.lean,q=contactQuality
    const notable=play.result!=='taken' && input.releaseTick!==null
      && (power>=.96 || (q!==undefined && (q>=.85 || q<.45)) || (power<.7 && ['out','foul','miss','whiff'].includes(play.result)))
    return notable?battingCall(power,q,play.result,seed):ruling(play,seed)
  }
  function startReplay(top=false){
    const source=top?reel.top?.input:lastInput
    if(dialog.open || mode!=='result' || !source)return
    dismissClip()
    audio.unlock()
    if(top)audio.fanfare?.('highlight')
    replaying=true;replayCoasting=false;replayCoastElapsed=0
    sim.dispose()
    input={...source}
    view.setDeadFans(new Set(input.deadFans))
    view.setBrokenLights(new Set(input.brokenLights))
    sim=createSimulation(input.seed,decisions,input)
    view.setPitchPreview(null)
    view.setInning?.(top?reel.top!.before:beforeState)
    change('pitch','Instant replay','Tap or press Space to skip')
    previous=performance.now();remaining=0;freeze=0;returnTick=0
    contactTick=0;leaveAtThrow=[];coastRemaining=0;boardFlash=''
    view.update(sim.frame)
    syncJumbotron(top?'PLAY OF THE GAME':'INSTANT REPLAY',top && reel.top?highlightCall(reel.top.kind,seed):'SLOW MOTION')
  }
  replayBtn.onclick=e=>{e.stopPropagation();startReplay()}
  highlight.onclick=()=>startReplay(true)
  function dive(){
    if(mode!=='flight' || replaying)return false
    const f=sim.frame
    if(!f.base || !f.arrivalTick || f.play || f.tick<=contactTick+35 || input.diveTick!==undefined)return false
    if(dashWindow(f)==='go' && input.dashTick===undefined){
      input.dashTick=f.tick+1
      return true
    }
    if(f.arrivalTick-f.tick>90)return false
    input.diveTick=f.tick+1
    return true
  }
  function showMission(){
    mission.hidden=!challenge
    if(challenge)mission.textContent=challenge.title+' · '+challenge.brief
  }
  function setRole(){
    const role=duel?'duel':rush?'rush':practice?'practice':pitching?'pitch':challenge?'challenges':'bat'
    game.dataset.role=role
    modes.textContent=duel?'Duel':rush?'Rush':practice?'Drill':challenge?'Clutch':pitching?'Pitch':'Bat'
    view.setPlayMode(pitching?'pitch':'bat')
    view.setDeadFans(fallenFans())
    view.setBrokenLights(outLights())
    showMission()
    showWeights()
  }
  function resetToNewInning(){
    dismissClip()
    replaying=false;replayCoasting=false;replayCoastElapsed=0;liveCoast=false;pointer=null;swipe=[]
    arcadeSeats.clear()
    arcadeLights.clear()
    progress='continue';attemptPitch=0;reel=freshReel();diehardBonus=0
    inningFanKills=0;inningBestCombo=0;inningFanBonus=0;inningLightsBroken=0;inningPitchK=0;inningPitchOuts=0
    state=challenge?createChallengeInning(challenge):fresh()
    beforeState=state;box=freshBox();bestBeforeInning=best;recordChimed=false
    markRelease(null);nextShift='center';lastInput=null;lastMilestones=[];lastBoardTitle='';lastBoardDetail='';lastTelemetry=''
    rest=0
    if(duel)duel=freshDuel()
    if(rush){rush=duel?.players[0]??freshRush();seed=COURSE[0].seed;bestBeforeInning=rushBest}
    else if(practice)seed=drillSeed
    else if(challenge)seed=challengeSeed(challenge,0)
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
    duel=role==='duel'?freshDuel():null
    rush=duel?.players[0]??(role==='rush'?freshRush():null)
    practice=role==='practice'
    pitching=role==='pitch'
    dailyMode=role==='daily'
    challenge=choice
    dialog.close()
    resetToNewInning()
  }
  $('#tempo').onclick=()=>{
    $('#tempo').blur()
    slow=!slow
    $('#tempo').textContent=slow?'Go live':'Slow down'
    updateCourse()
  }
  $('#vary').onclick=()=>{
    $('#vary').blur()
    const sequence=[1013,1002,1007,1005]
    drillSeed=sequence[(sequence.indexOf(drillSeed)+1)%sequence.length]
    resetToNewInning()
  }
  dailyBtn.onclick=()=>switchMode(dailyMode?'bat':'daily')
  const challenges=$('#challenges')
  function showChallenges(){
    challenges.hidden=false
    const section=(title:string)=>{
      const h=document.createElement('h3')
      h.textContent=title
      challenges.append(h)
    }
    challenges.replaceChildren()
    const part=CHALLENGES.length-CAMPAIGN.length
    section('Clutch challenges · '+completed.length+' / '+CHALLENGES.length+' complete')
    CHALLENGES.forEach((c,i)=>{
      if(i===part)section('The Long Ninth')
      const button=document.createElement('button')
      button.dataset.challenge=c.id
      button.classList.toggle('cleared',completed.includes(c.id))
      button.innerHTML='<b>'+(completed.includes(c.id)?'✓ ':i+1+' · ')+escapeHtml(c.title)+'</b>'+escapeHtml(c.brief)
      button.onclick=()=>switchMode('challenges',c)
      challenges.append(button)
    })
  }
  for(const button of document.querySelectorAll<HTMLButtonElement>('#mode-picker button')){
    button.onclick=()=>{
      const role=button.dataset.mode!
      if(role==='challenges'){
        showChallenges()
        const choice=nextChallenge(undefined,completed)
        challenges.querySelector<HTMLButtonElement>(choice?'[data-challenge="'+choice.id+'"]':'button')?.focus()
        return
      }
      if(role===game.dataset.role && !dailyMode){dialog.close();return}
      switchMode(role)
    }
  }
  clearStands.onclick=()=>{
    deadFans.clear()
    arcadeSeats.clear()
    brokenLights.clear()
    arcadeLights.clear()
    liveCoast=false
    view.setDeadFans(deadFans)
    view.setBrokenLights(brokenLights)
    clearStands.hidden=true
    syncJumbotron()
  }
  function openHelp(){
    motor.stop()
    dismissClip()
    if(mode==='pitch' && input.releaseTick===null)bail()
    if(challenge)showChallenges()
    else challenges.hidden=true
    for(const b of document.querySelectorAll<HTMLButtonElement>('#mode-picker button'))
      b.setAttribute('aria-pressed',String(b.dataset.mode===game.dataset.role))
    clearStands.hidden=!fallenFans().size && !outLights().size
    clearStands.textContent=outLights().size && fallenFans().size?'Repair lights & clear stands':outLights().size?'Repair stadium lights':'Clear stands'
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
    if(document.hidden)motor.stop()
    audio.pause?.(document.hidden || dialog.open)
  })
  function begin(deliverOnly=false,bowl?:PitchDelivery){
    if(dialog.open)return false
    dismissClip()
    if(replaying){
      replaying=false;replayCoasting=false;replayCoastElapsed=0
      view.setInning?.(state)
      view.setDeadFans(fallenFans())
      view.setBrokenLights(outLights())
      contactTick=0
      change('result')
      return begin(deliverOnly,bowl)
    }
    if(pitching && !bowl)return false
    if(mode==='flight')return !pitching && dive()
    if(mode==='pitch'){
      if(input.holdTick!==Infinity||input.bailTick!==undefined)return false
      const ct=sim.frame.contactTick??CONTACT
      if(sim.frame.tick>=ct-35){
        // Player tapped directly on a plate band without locking at the arrows: forgive with a 65% quick swing.
        input.holdTick=sim.frame.tick
        input.powerTick=sim.frame.tick
        input.power=.65
        input.releaseTick=sim.frame.tick+1
        game.dataset.batStep='aim'
        punch('65% Quick swing!')
        $('#swing span').textContent='Swing!'
        $('#bail').hidden=true
        return true
      }
      input.holdTick=sim.frame.tick
      input.powerTick=input.holdTick
      input.power=lockPower(sim.frame)
      game.dataset.batStep='aim'
      $('#swing span').textContent='Step 2 · Release to swing!'
      $('#hint').textContent='Release on 3B · ◆ HR · 2B · ◆ HR · 1B'
      return true
    }
    audio.unlock()
    if(mode==='result'){
      if(!bowl && rest<.24 && contactTick>0)return false
      if(challenge && progress==='won'){
        const next=nextChallenge(challenge.id,completed)
        if(!next){openHelp();return false}
        challenge=next
        resetToNewInning()
        return false
      }
      if(state.over || progress!=='continue'){
        resetToNewInning()
      }else{
        sim.dispose()
        if(arcade()){
          state=fresh()
          if(duel)box=freshBox()
          board()
        }
        seed=rush?COURSE[rush.shots.length].seed:practice?drillSeed:challenge?challengeSeed(challenge,++attemptPitch):(replay||dailyMode)?seed+1:nextPitch()
        game.dataset.seed=String(seed)
        sim=createSimulation(seed,decisions,{shift:shift()})
      }
    }
    splitSeen=false;liveCoast=false
    view.setPitchPreview(null)
    input=bowl?decideAiSwing(bowl,seed,state):{seed,holdTick:deliverOnly?Infinity:0,releaseTick:null,weight:currentWeight()}
    input.shift=shift()
    input.deadFans=[...fallenFans()]
    input.brokenLights=[...outLights()]
    if(seed>1000 && !challenge && !arcade()){
      const db=deadBases()
      if(db.length)input.deadBases=db
    }
    view.setDeadFans(fallenFans())
    view.setBrokenLights(outLights())
    game.dataset.batStep=deliverOnly?'arrows':'aim'
    change('pitch',deliverOnly?'Step 1 · Hold at arrows':'Release to swing!',deliverOnly?'Press & hold as the ball crosses the 7 arrows':'Release on 3B · ◆ HR · 2B · ◆ HR · 1B')
    previous=performance.now();remaining=0;freeze=0;returnTick=0
    contactTick=0;contactQuality=undefined;exitSpeed=undefined
    leaveAtThrow=[];coastRemaining=0;boardFlash=''
    fielderKnocked=false;corpseHitBase=undefined;smoothFlightRate=1
    view.update(sim.frame)
    if(!pitching)meter(sim.frame)
    syncJumbotron()
    return true
  }
  function shape(side:Swing['hook']){
    if(mode!=='pitch' || pitching || replaying || input.holdTick===Infinity || input.releaseTick!==null || input.bailTick!==undefined)return
    input.hook=side
    $('#swing span').textContent=side?(side<0?'↶ Hook left':'Hook right ↷'):'Release to swing!'
  }
  function release(){
    if(replaying || pitching)return
    if(mode==='pitch' && input.bailTick===undefined && input.releaseTick===null){
      if(sim.frame.tick<22 && input.holdTick===0 && input.powerTick===undefined){
        input.holdTick=Infinity
        game.dataset.batStep='arrows'
        $('#swing span').textContent='Step 1 · Hold at arrows'
        $('#hint').textContent='Press & hold as the ball crosses the 7 arrows'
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
      audio.fanfare?.('bail')
      setCue()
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
    if(change.weight)$('#hint').textContent=weightCall(delivery.weight,seed)
    syncJumbotron()
  }
  for(const button of weights.querySelectorAll('button')){
    button.onclick=()=>{button.blur();adjust({weight:Number(button.dataset.weight) as BallWeight})}
  }
  function bowl(p:PitchDelivery){
    if(!canBowl() && !replaying)return
    audio.unlock()
    audio.fanfare?.('swipe')
    delivery=p
    begin(false,p)
  }
  function sample(e:PointerEvent){
    swipe.push({x:e.clientX,y:e.clientY,t:e.timeStamp})
    return decodeSwipe(swipe,innerWidth,innerHeight,delivery.weight)
  }
  function nudgePitch(){
    if(reduced.matches)return
    pitchBtn.animate([{transform:'scale(1)'},{transform:'scale(1.06)'},{transform:'scale(1)'}],{duration:190,easing:'ease-out'})
  }
  pitchBtn.onclick=()=>{
    pitchBtn.blur()
    if(!pitching && (mode==='ready'||mode==='result'))begin(true)
  }
  game.onpointerdown=e=>{
    const el=e.target as Element
    if(el.closest('#bail')){bail();return}
    if(el.closest('#verdict-actions,#pitch-btn,#weights,#drill'))return
    if(review.active && !reviewTag.hidden && !el.closest('nav')){endReview();return}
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
    if((duel||el.closest('#swing')) && (mode==='ready'||mode==='result') && !replaying){nudgePitch();return}
    if(begin()){pointer=e.pointerId;origin=e.clientY;originX=e.clientX;game.setPointerCapture(pointer)}
  }
  game.onpointermove=e=>{
    if(e.pointerId!==pointer)return
    if(pitching)preview(sample(e))
    else if(origin-e.clientY>72)bail()
    else if(Math.abs(e.clientX-originX)>32)shape(e.clientX<originX?-1:1)
    else if(Math.abs(e.clientX-originX)<15 && input.hook)shape(undefined)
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
    if(!e.repeat||['ArrowLeft','ArrowRight','KeyQ','KeyE'].includes(e.code))keyAction(e.code,()=>e.preventDefault())
  }
  function keyAction(code:string,prevent=()=>{}){
    if(dialog.open)return
    if(review.active && (code==='Space'||code==='Escape')){prevent();endReview();return}
    if(!pitching && mode==='pitch' && (code==='ArrowLeft'||code==='ArrowRight'||code==='ArrowDown')){
      prevent()
      shape(code==='ArrowLeft'?-1:code==='ArrowRight'?1:undefined)
      return
    }
    if(code==='KeyM'){toggleMute();return}
    if(code==='KeyR' && mode==='result'){startReplay();return}
    if(code==='Escape'){cancelInput();return}
    if(canBowl() && pointer===null){
      const key=code
      if(key==='ArrowLeft'||key==='ArrowRight'){
        prevent()
        adjust({aimX:Math.max(-.78,Math.min(.52,delivery.aimX+(key==='ArrowLeft'?.1:-.1)))})
      }
      if(key==='KeyQ'||key==='KeyE')adjust({spin:Math.max(-1,Math.min(1,delivery.spin+(key==='KeyQ'?.2:-.2)))})
      if(/^Digit[123]$/.test(key))adjust({weight:([8,12,16] as const)[Number(key[5])-1]})
    }
    if(code==='Enter'||code==='KeyN'){
      if(document.activeElement?.matches('nav button:focus-visible,#drill button:focus-visible,#verdict-actions button:focus-visible'))return
      if(!pitching && (mode==='ready'||mode==='result'||replaying)){
        prevent()
        if(pointer===null)begin(true)
      }
      return
    }
    if(code!=='Space')return
    if(document.activeElement?.matches('nav button:focus-visible,#pitch-btn:focus-visible,#drill button:focus-visible,#verdict-actions button:focus-visible'))return
    prevent()
    if(pointer!==null)return
    if(pitching){bowl(delivery);return}
    if(replaying){
      replaying=false;replayCoasting=false;replayCoastElapsed=0
      view.setInning?.(state)
      view.setDeadFans(fallenFans())
      view.setBrokenLights(outLights())
      contactTick=0
      change('result')
      telemetryEl.textContent=lastTelemetry
      renderBox()
      replayBtn.hidden=!lastReplayable
      syncJumbotron(lastBoardTitle||undefined,lastBoardDetail||undefined)
      return
    }
    if(mode==='ready'||mode==='result'){nudgePitch();return}
    begin()
  }
  window.onkeyup=e=>{if(e.code==='Space' && pointer===null)release()}
  const samplePad=controller()
  let padSwing=false
  function playPad(){
    const pad=samplePad()
    if(!pad)return
    const {pressed}=pad
    if(pad.disconnected){
      motor.stop()
      if(padSwing)bail()
      padSwing=false
      return
    }
    if(pad.released&&padSwing){
      padSwing=false
      if(!dialog.open)release()
    }
    if(dialog.open){
      if(pressed(1)||pressed(9)){dialog.close();return}
      const items=Array.from(dialog.querySelectorAll('button')).filter(b=>!b.disabled&&b.offsetWidth)
      const i=items.findIndex(b=>b===document.activeElement)
      const delta=pressed(12)||pressed(14)?-1:pressed(13)||pressed(15)?1:0
      if(delta)items[(i+delta+items.length)%items.length]?.focus()
      if(pressed(0))items[i]?.click()
      return
    }
    if(pressed(9)){openHelp();return}
    if(pressed(0)||pressed(2))motor.arm()
    if(pointer!==null)return
    if(document.activeElement instanceof HTMLButtonElement)document.activeElement.blur()
    if(!pitching && mode==='pitch' && (pressed(14)||pressed(15)||pressed(13))){
      shape(pressed(14)?-1:pressed(15)?1:undefined)
    }
    if(pressed(0)){
      padSwing=mode==='pitch'&&!pitching&&!replaying
      keyAction('Space')
    }else if(pressed(1))keyAction(replaying?'Space':'Escape')
    else if(pressed(2))keyAction('Enter')
    else if(pressed(3))keyAction('KeyR')
    else if(practice&&(mode==='ready'||mode==='result')){
      if(pressed(4))$('#tempo').click()
      if(pressed(5))$('#vary').click()
    }else if(canBowl()){
      if(pressed(4)||pressed(5))keyAction(pressed(4)?'KeyQ':'KeyE')
      if(pressed(14)||pressed(15))keyAction(pressed(14)?'ArrowLeft':'ArrowRight')
      if(pressed(12)||pressed(13)){
        const options:BallWeight[]=[8,12,16]
        adjust({weight:options[(options.indexOf(delivery.weight)+(pressed(12)?1:2))%3]})
      }
    }
  }
  function batCue(f:Frame){
    if(replaying || pitching || mode!=='pitch' || input.releaseTick!==null || input.bailTick!==undefined){setCue();return}
    const locked=input.powerTick!==undefined
    const pct=Math.round((input.power??0)*100)
    if(f.inside && f.tick>=44){
      if(challenge?.id==='team-player')setCue('danger','Hold on!')
      else if(challenge?.id==='first-alive')setCue('danger','Tap on 1B!')
      else if(challenge?.id==='last-standing'||(challenge?.id==='inside-survivor'&&state.strikes===2))setCue('danger','Swing early!')
      else setCue('danger','Bail!')
    }
    else if(locked){
      const aim=computeReleaseVisual(f.tick,f.contactTick)
      const label=aim.isHomerGap?'◆ HR':aim.targetBase+'B'
      setCue(pct>=95?'crush':'aim',aim.inWindow?label+' · Release!':aim.releaseOffset<0?'Release on band!':'Late',pct)
    }
    else if(input.holdTick!==Infinity)setCue('aim','Release on band!')
    else{
      const late=f.tick-arrowTick(f)
      if(late>=14)setCue('aim','Tap on a band!')
      else setCue(Math.abs(late)<=ARROW_PLATEAU_TICKS?'now':'arrows','Hold at arrows')
    }
  }
  function meter(f:Frame){
    const ct=f.contactTick??CONTACT
    scouting(f)
    $('#needle').style.left=needleX(f.tick,ct)+'%'
    powerBar.style.width=Math.round(Math.max(0,Math.min(1,input.power??f.lean))*100)+'%'
    const zone=computeReleaseVisual(f.tick,ct).targetBase
    if(zone)meterEl.dataset.zone=String(zone)
    else meterEl.removeAttribute('data-zone')
    if(!replaying && f.inside && f.tick>=44 && !input.bailTick && input.releaseTick===null){
      game.classList.add('danger')
      $('#swing span').textContent='Inside pitch!'
      $('#hint').textContent=challenge?.id==='team-player'?'Hold through impact':challenge?.id==='first-alive'?'Skip the lock · Tap late':state.strikes===2?'Last strike · Release before the ball hits you':'Release early or bail • Swipe up / Esc'
    }
  }
  function advance(){
    const f=sim.step(input)
    if(!replaying && !reduced.matches && returnTick)review.record(f)
    if(f.dashTick===f.tick){
      audio.fanfare?.('swipe')
      punch('Sprint!')
    }
    for(const e of f.events){
      audio.event(e)
      if(!replaying && !reduced.matches){
        if(e.kind==='pitch')motor.pulse(.08,.04,220)
        if(e.kind==='powerLock')motor.pulse(.04,.18,36)
        if(e.kind==='rack')motor.pulse(.52,.77,78,true)
        if(e.kind==='pin')motor.pulse(.12,.48,32)
        if(e.kind==='dive')motor.pulse(.27,.17,138)
      }
      if(e.kind==='contact'){
        change('flight','','');contactTick=e.tick;contactQuality=e.quality
        smoothFlightRate=replaying?.45:.7
        const {clean,hold,force}=strike(e)
        freeze=reduced.matches?.035:e.cleanExit?Math.min(.115,hold*1.25):hold
        if(!replaying && !reduced.matches)motor.pulse(Math.min(1,force*(e.cleanExit?1.2:1)),.28+clean*.65,55+force*102,true)
        if(e.cleanExit){
          punch('Out of the park!')
          light((releaseRead()??CONTACT)-CONTACT)
        }else if(clean>=.85){
          punch('Squared up!')
          light((releaseRead()??CONTACT)-CONTACT)
        }
        if(f.ballVel)exitSpeed=Math.hypot(f.ballVel.x,f.ballVel.y,f.ballVel.z)
      }
      if(e.kind==='fielderHit'){
        fielderKnocked=true
        if(!replaying && !reduced.matches)motor.pulse(.88,.6,135,true)
        punch('Fielder down!')
        syncJumbotron('FIELDER DOWN!','NO SPARE ATTEMPT')
      }
      if(e.kind==='corpseHit'){
        corpseHitBase=e.base
        if(!replaying && !reduced.matches)motor.pulse(.44,.32,70)
        punch('Corpse ricochet!')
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
    if(f.play){
      if(replaying && shouldCoastReplay(f)){
        replayCoasting=true;replayCoastElapsed=0;coastRemaining=0
        if(f.play.result==='clear'||f.play.result==='homer'){
          punch(f.play.result==='clear'?'All ten!':f.cleanExit?'Out of the park!':'Home run!')
        }
      }else finish(f.play)
    }
  }
  function feedback(f:Frame){
    if(mode==='pitch')batCue(f)
    if(!pitching && mode==='pitch' && input.releaseTick===null)meter(f)
    if(mode==='flight' && f.base){
      const up=f.pins.filter(p=>p.base===f.base && !p.down)
      for(const el of leave.children)el.className='down'
      for(const p of up)leave.children[p.id-1].className=''
      const split=isSplit(up)
      live.hidden=false
      const callText=split?up.map(p=>p.id).join('–')+' split':names[f.base]+' • '+up.length+' left'
      $('#call').textContent=sideBySide(up.map(p=>p.id))?up.map(p=>p.id).join('–')+' • 2 left':callText
      $('#detail').textContent=returnTick?'Spare attempt':f.windup?(up.length<=3?splitCall(up.map(p=>p.id),seed):'Fielder lining up'):'Runner advancing'
      // The leave can change even after release. Call the visible pins once per leave.
      if((split || up.length===1) && returnTick && !f.dive && boardFlash!==callText){
        boardFlash=callText
        const leaveCall=split?callText:'Pin '+up[0].id
        punch(leaveCall+'!')
        if(split && !replaying)splitLabel=callText.toUpperCase()
        syncJumbotron(leaveCall.toUpperCase(),'SPARE ATTEMPT')
      }
      const total=Math.max(1,(f.arrivalTick??f.tick+1)-contactTick)
      // Keep the marker continuous when a sprint shortens the predicted race.
      const original=(f.originalArrivalTick??f.arrivalTick??f.tick+1)-contactTick
      const firstLeg=f.dashTick?(f.dashTick-contactTick)/original:0
      const fraction=firstLeg+(1-firstLeg)*(f.tick-(f.dashTick??contactTick))/Math.max(1,(f.arrivalTick??f.tick+1)-(f.dashTick??contactTick))
      $('#race i').style.width=Math.min(100,100*fraction)+'%'
      const rem=(f.arrivalTick??f.tick)-f.tick
      const showZone=!pitching && !replaying && !f.dive && f.arrivalTick!==undefined && f.tick>contactTick+35
      diveZone.hidden=!showZone
      if(showZone){
        const effective=f.dashTick?((f.arrivalTick??f.tick)-f.dashTick)/(1-firstLeg):total
        diveZone.style.width=(100*(DIVE_MAX-DIVE_MIN)/effective)+'%'
        diveZone.style.right=(100*DIVE_MIN/effective)+'%'
      }
      const dash=showZone&&dashWindow(f)
      if(dash){
        diveCue.hidden=false
        diveCue.className=dash==='go'?'hot':''
        diveCue.innerHTML=dash==='go'?'Tap to sprint! <kbd>Space</kbd>':'Ready to sprint…'
      }else if(f.dive){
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
    if(mode==='pitch'){
      if(input.holdTick===Infinity || input.powerTick!==undefined){
        const rate=t<70?.95:t<135?.55:.46
        return practice&&slow&&t>=70?rate*.6:rate
      }
      return t<130?1.45:.42
    }
    if(t-contactTick<13)return replaying?.45:.7
    if(returnTick && !reduced.matches && closeRace(sim.frame)){
      const left=sim.frame.arrivalTick!-t
      return left<19?.43:.69
    }
    if(replaying)return returnTick?.72:.95
    // Keep the clock steady during both the sprint window and the sprint burst
    // so tapping Sprint visibly accelerates the runner without speeding up the fielder.
    if(!pitching && (dashWindow(sim.frame) || (sim.frame.dashTick!==undefined && t-sim.frame.dashTick<=150)))return 1
    // Don't fast-forward through the only actionable part of a long race.
    if(!pitching && sim.frame.arrivalTick && !sim.frame.dive && sim.frame.arrivalTick-t<=90)return .86
    if(returnTick)return t-returnTick>165?4:1.1
    return 1.65
  }
  function coast(f:Frame){
    for(const e of f.events){
      if(e.kind==='lightHit' && e.light!==undefined){
        audio.event(e)
        if(liveCoast && !reduced.matches)motor.pulse(.95,.72,180,true)
        if(!liveCoast || outLights().has(e.light))continue
        outLights().add(e.light)
        const towerName=STADIUM_LIGHTS[e.light]?.name??'Outfield'
        const totalOut=outLights().size
        const blackout=totalOut>=4
        pendingClip='lightOut'
        if(arcade()){
          punch(blackout?'TOTAL BLACKOUT!':'LIGHTS OUT!')
          light(e.pos?.x??0)
          continue
        }
        const award=blackout?8:3
        diehardBonus+=award
        inningFanBonus+=award
        inningLightsBroken++
        state={...state,runs:state.runs+award}
        board()
        const call=blackout?'TOTAL BLACKOUT! +8!':'LIGHTS OUT! +3!'
        punch(call)
        light(e.pos?.x??0)
        if(!state.over){
          $('#headline').textContent=blackout?'Total blackout! +'+award:'Lights out! +'+award
          $('#ruling').textContent=lightShatterCall(towerName,totalOut,seed+e.light)
          $('#coaching').textContent=blackout
            ?'All 4 outfield floodlights destroyed · +8 Blackout bonus'
            :towerName+' floodlight shattered · +3 bonus · '+String(4-totalOut)+' left standing'
        }
        if(f.play){
          const tel=formatSwingTelemetry({
            releaseTick:input.releaseTick,expectedContactTick:f.contactTick,
            powerTick:input.powerTick,contactTick,lean:f.lean,quality:contactQuality,
            exitSpeed,play:f.play,powerLocked:input.powerTick!==undefined?input.power:undefined,
            weight:currentWeight(),lightHitName:towerName,
          })
          lastTelemetry=tel.detail
          telemetryEl.textContent=lastTelemetry
        }
        lastBoardTitle=blackout?'BLACKOUT! +8':'LIGHTS OUT! +3'
        lastBoardDetail=towerName.toUpperCase()+' TOWER DARK'
        syncJumbotron(lastBoardTitle,lastBoardDetail)
        continue
      }
      if(e.kind!=='fanHit' || e.seat===undefined)continue
      // The replay and arcade modes share the spectacle, never the run bonus.
      audio.event(e)
      if(liveCoast && !reduced.matches)motor.pulse(.62,.33,90,true)
      if(!liveCoast || fallenFans().has(e.seat))continue
      fallenFans().add(e.seat)
      if(arcade())continue
      diehardBonus++
      inningFanKills++
      inningFanBonus++
      combo++
      inningBestCombo=Math.max(inningBestCombo,combo)
      state={...state,runs:state.runs+1}
      board()
      const call=combo===1?'Diehard bonk +1!':'Pachinko ×'+combo+'!'
      const section=e.section===undefined?'':' Section '+e.section+'!'
      punch(combo===1?call:call+section)
      if(!state.over)$('#ruling').textContent=pachinkoCall(combo,e.section??104,deadFans.size,seed+combo)
      if(f.play){
        const tel=formatSwingTelemetry({
          releaseTick:input.releaseTick,expectedContactTick:f.contactTick,
          powerTick:input.powerTick,contactTick,lean:f.lean,quality:contactQuality,
          exitSpeed,play:f.play,powerLocked:input.powerTick!==undefined?input.power:undefined,
          weight:currentWeight(),fanHits:combo,
        })
        lastTelemetry=input.pitch?deliveryRead(input.pitch)+' · '+formatWeightBadge(input.pitch.weight)+' · +'+combo+' bonus':tel.detail
        telemetryEl.textContent=lastTelemetry
      }
      lastBoardTitle=call.toUpperCase()
      lastBoardDetail='DIEHARD +'+diehardBonus+section
      syncJumbotron(lastBoardTitle,lastBoardDetail)
    }
  }
  let rest=0,lastW=0,lastH=0
  function render(now:number){
    if(!document.hidden)playPad()
    const dt=Math.max(0,Math.min(.1,(now-previous)/1000))
    previous=now
    if(field.clientWidth!==lastW || field.clientHeight!==lastH){
      lastW=field.clientWidth;lastH=field.clientHeight;needsRedraw=true
    }
    if(needsRedraw && !document.hidden){
      view.draw(sim.frame,0)
      needsRedraw=false
    }
    if(!dialog.open && !document.hidden){
      if(mode==='pitch'||mode==='flight'){
        rest=0
        if(replaying && replayCoasting && sim.coast){
          replayCoastElapsed+=dt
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
          if(replayCoastDone(sim.frame,replayCoastElapsed)){
            replayCoasting=false
            finish(sim.frame.play!)
          }
        }else{
          remaining+=dt
          while(!sim.frame.play){
            const t=sim.frame.tick
            const targetRate=playbackRate(t)
            // Keep pitch timing tick-exact; glide flight playback-rate transitions smoothly.
            const speed=mode==='flight'?(smoothFlightRate+=(targetRate-smoothFlightRate)*Math.min(1,.18),smoothFlightRate):targetRate
            const cost=1/(HZ*speed)+freeze
            if(remaining<cost)break
            remaining-=cost
            freeze=0
            advance()
            if(replayCoasting)break
          }
          feedback(sim.frame)
        }
      }else if(mode==='result' && review.active){
        const shot=review.sample(dt)
        if(shot){
          if(reviewTag.hidden){
            view.setInning?.(beforeState)
            reviewTag.textContent='Photo finish   /   '+review.caption
            reviewTag.hidden=false
          }
          view.update(shot)
          view.draw(shot,dt,true)
          return requestAnimationFrame(render)
        }
        if(!review.active)endReview()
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
      if(mode==='result' && !review.active)cueClip(dt)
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
