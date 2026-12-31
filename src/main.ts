import {groundsCrew} from './crew'
import css from './style.css?inline'
document.head.appendChild(document.createElement('style')).textContent=css
import { AIM_TICKS,RELAY_DRAW,RELAY_SPEED,CONTACT,HZ,LEVELS,PITCH_RATE,hittable,pitchRate,type Decisions,type Pickup,STADIUM_LIGHTS,type Level,type PitchPlan,type Arm,type Base,type Frame,type Play,type Swing,type Result,type Shift,type Pin,type PitchDelivery,type BallWeight } from './contracts'
import { decideAiSwing,familiarity } from './aiBatter'
import { COURSE, freshDuel, freshRush, multiplier, rounds, scoreShot, scoreTurn, targetName, winner } from './rush'
import { CAMPAIGN } from './campaign'
import { nextChallenge } from './challenges'
import { armFor,callPitch,clampLevel,forADeath,handOver,lookOf,mph,noGrudge,rageAt,relief,remember,scoutingReport,STUFF_NAME,VISITORS } from './bullpen'
import { afterPitch,batting,fielding,finishGame,lineScore,mercy,newMatch,nextHalf,openHalf,playerBats,readRecord,record as recordHalf,settle,spared,staffLevel,tension,total,type Change,type Length,type Match } from './match'
import { controller,feedbackMotor,stick } from './pad'
import { strike,closeRace,finishCamera } from './impact'
import { ARROW_PLATEAU_TICKS, computeReleaseVisual, effectiveOffset } from './laneTiming'
import { dashWindow } from './engine'
import { decodeSwipe,type SwipeSample } from './swipe'
import { formatReelSummary,freshReel,recordHighlight } from './highlights'
import { CHALLENGES,challengeSeed,checkChallenge,createChallengeInning,loadCompletedChallenges,markChallengeComplete,type Challenge,type ChallengeProgress } from './challenges'
import { arrowTickFor,createSimulation,primeThrow,dodgeWindow,DIVE_MAX,DIVE_MIN,SIDE,WINDOW,initEngine,powerAtTick,weightForSeed } from './engine'
import { chooseShift,decide } from './defense'
import { createSpeedHunt,createThrowCall } from './throwCall'
import { throwFrames } from './throwFrames'
import { apply,fresh,freshBox,recordPlay,resolve,WALK } from './rules'
import { createView } from './view'
import { createAudio } from './audio'
import raidTrack from './raid.mp3?inline'
import './wildlifeAudio'
import flightTrack from './flight.mp3?inline'
import { screeningRoom, signal } from './screening'
import { createBowlingScreen, sideBySide, type BowlingClip } from './bowlingScreen'
import { schedule, type Cue } from './channel'
import { BUILD_VERSION } from './version'
import { battingCall,beanKill,dodgeCall,paybackKill,paybackOwed,walkCall,extraInnings,gameOver,pitcherAngry,pitcherDownCall,pitchCall,pitcherIntro,pitcherObituary,pitchingChange,PITCHER_NAMES,popupCall,sideChange,mercyCall,walkoffCall,cleanExitCall,closeFinishCall,corpseBounceCall,diveCall,dragCall,fielderDownCall,highlightCall,inningSummary,lightShatterCall,obituary,pachinkoCall,pitchModeCall,ruling,splitCall,streakCall,weightCall } from './copy'
import { dailySeed,loadCareer,recordInning,saveCareer } from './stats'
import { escapeHtml,formatCareerLedger,formatPlayChip,formatSwingTelemetry,plainRead,plannedCall,formatWeightBadge } from './hud'

const $ = <T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s)!
const game=$('#game'), dialog=$<HTMLDialogElement>('dialog'), swing=$<HTMLButtonElement>('#swing')
const sound=$('#sound'),audio=createAudio({raid:raidTrack,flight:flightTrack})
const verdict=$('#verdict'), live=$('#live'), meterEl=$('#meter'), powerBar=$('#power i'), lastMark=$('#last')
const boxEl=$('#box'), streakEl=$('#streak'), replayTag=$('#replay-tag'), replayBtn=$<HTMLButtonElement>('#replay')
const diveCue=$('#dive-cue'), diveZone=$('#dive-zone'), telemetryEl=$('#telemetry')
const dailyTag=$('#daily-tag'), dailyBtn=$<HTMLButtonElement>('#daily-btn'), almanacEl=$('#almanac')
const grudgeEl=$('#grudge'),scout=$('#scout'),impact=$('#impact'),flash=$('#flash'),field=$('#field')
const pitchBtn=$<HTMLButtonElement>('#pitch-btn'), weights=$('#weights'), modes=$('#modes')
const highlight=$('#highlight'),mission=$('#mission'),bonus=$('#bonus'),clearStands=$('#clear-stands')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const reads={left:'Shifted left · 1st & 2nd open',right:'Shifted right · 2nd & 3rd open',center:'Deep center'}
// The arrows are a place on the lane, so a faster ball reaches them sooner.
const arrowTick=(f:Frame)=>f.arrowTick??arrowTickFor(f.contactTick)
const lockPower=(f:Frame,tick=f.tick)=>powerAtTick(tick,f.contactTick,f.arrowTick)
/** One tap on the plate with no lock. Dead center on a band is a full swing, the worst of it is four fifths. */
const TAP_FLOOR=.8
const tapPower=(offset:number)=>{
  const d=Math.min(...[0,SIDE/2,SIDE].map(band=>Math.abs(Math.abs(offset)-band)))
  return d<=1.5?1:Math.max(TAP_FLOOR,1-.07*(d-1.5))
}
/** The same release on a level house pitch, where the bands sit at -18, -9, 0, 9 and 18. */
const evenTick=(f:Frame,tick:number)=>{
  const ct=f.contactTick??CONTACT,{shift,scale}=f.plate??{shift:0,scale:1}
  return Math.round(ct+(tick-ct-shift)/scale)
}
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
const names=['Home','First','Second','Third']
const headlines:Record<Result,string>={
  whiff:'Swing & miss',taken:'Called strike',foul:'Foul ball',miss:'Fair ball • Out',
  death:'Killed by pitch',homer:'Home run!',clear:'All ten!',safe:'Safe!',out:'Bowled out'
}
const load=(k:string)=>{try{return Number(localStorage.getItem('dbl.'+k))||0}catch{return 0}}
function save(k:string,v:number){try{localStorage.setItem('dbl.'+k,String(v))}catch{}}
const setting=(k:string,fallback:number)=>{try{const v=localStorage.getItem('dbl.'+k);return v===null||!Number.isFinite(+v)?fallback:+v}catch{return fallback}}
/** The toughest pitcher the player will ever be shown. */
let cap=clampLevel(setting('pitcherCap',4))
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
  const set=game.querySelector<HTMLElement>('.dbl-crt')!, tuner=$('#channel07')
  const room=screeningRoom(open=>{
    if(open){motor.stop();dismissClip()}
    audio.pause?.(document.hidden || away())
    previous=performance.now()
    needsRedraw=true
    tuned()
  })
  /** The game holds still behind the menu and behind Channel 07. */
  const away=()=>dialog.open || room.isOpen()
  function tuned(){
    const now=signal()
    game.dataset.set=now==='off'?'dead':'live'
    tuner.hidden=now==='off'
    tuner.textContent=now==='on'?'Channel 07':'Channel 07 · No signal'
    $('#channel-note').hidden=now==='on'
  }
  tuner.onclick=()=>{dialog.close();room.open()}
  let bangs=0
  function bang(){
    if(away() || mode!=='result' || !crt.isActive() || signal()!=='off')return
    set.dataset.bangs=String(++bangs)
    audio.unlock()
    audio.fanfare?.('bang')
    if(!reduced.matches)set.firstElementChild?.animate([
      {transform:'none'},{transform:'translate(7px,3px) rotate(2.4deg)'},{transform:'translate(-5px,-2px) rotate(-1.5deg)'},{transform:'translate(2px,1px)'},{transform:'none'},
    ],{duration:260,easing:'ease-out'})
    if(bangs>=3)setTimeout(()=>{
      bangs=2
      if(mode==='result' && !away()){bangs=0;delete set.dataset.bangs;room.open()}
    },420)
  }
  let pendingClip:BowlingClip|Cue|undefined, splitLabel='', clipAge=0
  function dismissClip(){
    endReview()
    pendingClip=undefined
    splitLabel=''
    bangs=0
    delete set.dataset.bangs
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
    if(cue!=='twin' && cue!=='flight' && cue!=='short' && cue!=='lightOut'){
      const key='tv.'+cue
      const visit=load(key)
      const episode=schedule(cue,visit)
      save(key,visit+1)
      if(episode)return crt.play('short',{episode,seed,count})
      if(cue==='suite')return
      if(cue==='miss'||cue==='whiff'||cue==='safe')return
    }
    crt.play(cue,{seed,count:cue==='lightOut'?outLights().size:count,subtitle:cue==='split'?splitLabel+' · DAD KEPT THE HOUSE'
      :cue==='lightOut'?(outLights().size>=4?'ALL 4 TOWERS DESTROYED':'FLOODLIGHT SHATTERED')+' · +'+lightAward+' BONUS'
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
  const lengths:Length[]=[3,6,9]
  let gameLength=lengths.find(n=>n===setting('gameLength',3))??3,gameLevel=clampLevel(Math.min(cap,setting('gameLevel',1)))
  const freshMatch=()=>newMatch(1+Math.floor(Math.random()*999999),gameLevel,gameLength,cap,PITCHER_NAMES)
  let match:Match|null=startMode==='game'?freshMatch():null
  if(match)pitching=!playerBats(match)
  let gameRecord=readRecord((()=>{try{return localStorage.getItem('dbl.games')}catch{return null}})())
  // Free batting has its own bullpen. It gets better every time you wear one out.
  let firstLevel=clampLevel(setting('firstPitcher',1))
  const freshPen=()=>{const seed=1+Math.floor(Math.random()*999999);return {seed,index:0,arm:armFor(seed,0,staffLevel(firstLevel,0,cap),PITCHER_NAMES),grudge:noGrudge()}}
  /** What the visitors have seen from you this half, and how well they know the pitch on its way. */
  let thrown:PitchDelivery[]=[], seen=0, grudgeBefore=noGrudge()
  let lastPitched=lookOf(armFor(1,0,0,PITCHER_NAMES),0)
  let pen=freshPen(),plan:PitchPlan|undefined,rattled=false,atBat={batter:0,pitch:0},swap:Change|undefined,lastLook=lookOf(pen.arm,0)
  const arm=()=>match?fielding(match).arm:pen.arm
  const rage=()=>pitching?0:rageAt(arm(),match?fielding(match).grudge:pen.grudge,state.batter)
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
  const crew=groundsCrew()
  let relit:string|undefined, blackedOut=false, lightAward=3
  /** A tower came back on. The park shows it now and the big board says so with the next pitch. */
  function repaired(tower:number|undefined){
    if(tower===undefined)return
    relit=(STADIUM_LIGHTS[tower]?.name??'Outfield').toUpperCase()+' TOWER REPAIRED'
    view.setBrokenLights(outLights())
  }
  let diehardBonus=0,liveCoast=false,combo=0,lastReplayable=false
  let inningFanKills=0,inningBestCombo=0,inningFanBonus=0,inningLightsBroken=0,inningPitchK=0,inningPitchOuts=0
  let delivery:PitchDelivery={weight:12,speed:1,spin:0,aimX:0}
  let swipe:SwipeSample[]=[]
  let dailyInfo=dailySeed()
  const nextPitch=()=>1+Math.floor(Math.random()*999999999)
  let state=match?openHalf(match):fresh(), beforeState=state, box=freshBox(), bestBeforeInning=best, recordChimed=false
  if(rush)bestBeforeInning=rushBest
  let seed=replay?Number(requested):dailyMode?dailyInfo.seed:nextPitch()
  if(!replay && !dailyMode && seed%5===0)seed++
  if(rush)seed=COURSE[0].seed
  if(practice)seed=drillSeed
  /** Fixed puzzles keep the house ball. Everybody else has to face a pitcher. */
  const facing=()=>!pitching && !challenge && !replay && !dailyMode && !arcade()
  if(facing())plan=callPitch(arm(),seed,{strikes:0,rage:0,rattled:false,pitch:0})
  let picked:Pickup|undefined
  // The house planner tries many lines. None of them will be used on a player's pickup.
  const decisions:Decisions={resolve,decide(p){
    if(!pitching || p.seed<=1000 || (replaying && !input.relay))return decide(p)
    picked=p
    return {releaseTick:p.tick+AIM_TICKS+RELAY_DRAW,velocity:{x:0,y:0,z:0}}
  }}
  let throwReady=false
  let sim=createSimulation(seed,decisions,plan?{plan}:{})
  let input:Swing={seed,holdTick:0,releaseTick:null}, lastInput:Swing|null=null
  let mode:'ready'|'pitch'|'flight'|'result'='ready', replaying=false, replayCoasting=false, replayCoastElapsed=0
  let previous=performance.now(),remaining=0,freeze=0,returnTick=0
  let contactTick=0,contactQuality:number|undefined,exitSpeed:number|undefined
  let leaveAtThrow:number[]=[],coastRemaining=0,boardFlash=''
  let fielderKnocked=false,corpseHitBase:Base|undefined
  let smoothFlightRate=1
  /** How far the pitcher is through his windup. The ball is live once this reaches 1. */
  let windup=1
  const throwCall=createThrowCall($('#throw'),{
    ground:(x,y)=>view.ground(x,y),
    onCross:()=>motor.pulse(0,.22,12),
  })
  let pictures:ReturnType<typeof throwFrames>|undefined
  const hunt=createSpeedHunt(()=>sim.scout?.())
  let held=0
  function lookForThrow(){
    if(!pitching || replaying || seed<=1000 || !picked)return
    // Reserve the ball until the deadline, even if the house would have thrown already.
    input.relay={tick:picked.tick+AIM_TICKS+RELAY_DRAW,angle:0}
    // Do not cut to a rack that is flat before anybody could point at it.
    const field=sim.scout?.(),doomed=field?.doomed(RELAY_DRAW)
    field?.dispose()
    if(doomed)return
    audio.fanfare?.('shift')
    throwCall.open(picked,input.deadBases?.includes(picked.base))
    pictures=throwFrames(sim.frame)
    game.dataset.aim=''
    view.setAim(throwCall.shot)
    remaining=0;pointer=null;push=0
  }
  function aimThrow(seconds:number){
    throwCall.steer(push||stick())
    throwCall.update(seconds)
    const tick=picked!.tick+throwCall.ticks
    while(!sim.frame.play && sim.frame.tick<tick){
      advance()
      pictures!.push(sim.frame)
    }
    // The runner can beat the release, or the last pin fall on its own.
    // Leave the line alone and stay to see it.
    if(sim.frame.play){
      hunt.stop()
      throwCall.press();throwCall.commit(sim.frame.tick)
      return
    }
    const {angle,thrown}=throwCall.shot!
    if(!thrown){hunt.aim(angle,sim.frame.tick,seconds,4);return}
    throwCall.commit(sim.frame.tick)
    input.relay={tick:sim.frame.tick+RELAY_DRAW,angle,speed:hunt.release(angle,sim.frame.tick)}
    smoothFlightRate=1;remaining=held=0
    audio.fanfare?.('swipe')
    if(!reduced.matches)motor.pulse(.7,.3,70,true)
  }
  /** The arm swing is short. He may keep the ball at the top of it for a tenth of a second while the last speeds are tried. */
  function weighThrow(dt:number){
    if(throwCall.shot?.drawTick===undefined || returnTick)return
    const speed=hunt.work(stuck()?13:8)?.speed
    if(speed)input.relay!.speed=speed
    if(stuck())held+=dt
  }
  const stuck=()=>hunt.busy && !!throwCall.shot?.thrown && !returnTick && sim.frame.tick+1>=input.relay!.tick && held<.1
  /** Seconds the pins get the screen to themselves once the play is over. */
  let aimTail=0
  function endAim(){
    if(!throwCall.shot)return
    hunt.stop();pictures=undefined
    throwCall.close()
    view.setAim(null)
    view.update(sim.frame)
    delete game.dataset.aim
  }
  /** Stay for the hit, then give everything back at once. */
  function watchThrow(dt:number){
    if(!throwCall.shot?.thrown)return
    if(mode==='result'?review.active || (aimTail-=dt)<=0:returnTick && sim.frame.tick-returnTick>=84)endAim()
  }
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
  /** Where the swing met this pitch in effective ticks, unrounded: 0 is dead on second. */
  /** The tick the player was looking at when they swung. */
  const releasedAt=()=>input.releaseTick===null?null:input.releaseTick-(input.lag??0)
  const swingOffset=()=>effectiveOffset((releasedAt()??CONTACT)-(sim.frame.contactTick??CONTACT),sim.frame.plate)
  /** The card's small print. Real pitchers get words, the house ball keeps its numbers. */
  const smallPrint=(detail:string)=>!plan||pitching?detail:input.releaseTick===null?''
    :[plainRead(swingOffset(),input.power,plan?.grounded),...detail.split(' · ').filter(part=>/bonus|bonked|destroyed/.test(part))].join(' · ')
  const releaseRead=()=>input.releaseTick===null?null:evenTick(sim.frame,releasedAt()!)+CONTACT-(sim.frame.contactTick??CONTACT)
  const shift=()=>challenge?challenge.shift:replay||dailyMode||arcade()?undefined:nextShift
  function makeSim(){
    sim.dispose()
    if(atBat.batter!==state.batter)atBat={batter:state.batter,pitch:0}
    plan=facing()?callPitch(arm(),seed,{strikes:state.strikes,rage:rage(),rattled,pitch:atBat.pitch}):undefined
    sim=createSimulation(seed,decisions,{shift:shift(),...(plan&&{plan})})
  }
  function showPitcher(){
    lastLook=lookOf(arm(),rage(),match?fielding(match).colors:VISITORS)
    view.setPitcher?.(lastLook)
    const late=match?tension(match,state):facing()?Math.min(.55,.18*state.outs+(state.runs>0 && state.runs>=bestBeforeInning-1?.2:0)):0
    const stakes={tension:late,rage:rage()}
    view.setStakes?.(stakes);audio.setStakes?.(stakes)
    const angry=!pitching && (facing()||!!match) && stakes.rage>=.3
    grudgeEl.hidden=!angry
    if(angry)grudgeEl.textContent=arm().name+(stakes.rage<.5?' remembers you':forADeath(match?fielding(match).grudge:pen.grudge,state.batter)?' owes you one':' is throwing at you')
  }
  const currentWeight=():BallWeight|undefined=>pitching?delivery.weight:seed>1000?sim.frame.weight??weightForSeed(seed):undefined
  function syncJumbotron(headline?:string,detail?:string){
    view.setBoard?.({
      runs:rush?.points??state.runs,outs:state.outs,strikes:state.strikes,
      deaths:state.deaths.length,batter:state.batter,
      fanKills:deadFans.size,fanBonus:diehardBonus,lightsOut:outLights().size,weight:currentWeight(),
      ...(match?{line:lineScore(match)}:{}),
      ...(headline?{headline}:{}),...(detail?{detail}:{}),
    })
  }
  function updateDailyUi(){
    dailyTag.hidden=!dailyMode
    dailyBtn.textContent=dailyMode?'Switch to free play':'Play daily challenge ('+dailyInfo.date+')'
  }
  function board(){
    game.dataset.seed=String(seed)
    if(!pitching && !challenge && !arcade() && !match && state.runs>best){best=state.runs;save('best',best)}
    bonus.hidden=!diehardBonus
    bonus.textContent='Diehard +'+diehardBonus
    $('#runs').textContent=String(match?total(match.home):duel?.players[0].points??rush?.points??(practice?box.hits:state.runs))
    $('.score span').textContent=match?match.home.short:duel?'P1':rush?'Pts':practice?'Hits':pitching?'AI runs':state.runs===1?'Run':'Runs'
    $('#record-label').textContent=match?match.away.short:duel?'P2':'Best'
    $('#best').textContent=String(match?total(match.away):duel?.players[1].points??(rush?rushBest:best))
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
    showPitcher()
    syncJumbotron()
  }
  function updateCourse(){
    target.hidden=!arcade() && !match
    if(match){
      target.textContent=(match.half==='top'?'▲ ':'▼ ')+match.inning+(match.inning>match.innings?' · Extras':' of '+match.innings)
      target.setAttribute('aria-label',(match.half==='top'?'Top':'Bottom')+' of inning '+match.inning)
    }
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
    if(match && state.over){
      const top=formatReelSummary(reel)
      highlight.hidden=!top
      if(top){highlight.textContent=top.badge+' · '+top.title;highlight.title=top.caption}
      boxEl.innerHTML=lineHtml(match)
      return
    }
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
  function lineHtml(m:Match){
    const n=Math.max(m.innings,m.inning)
    const row=(t:Match['home'],half:'top'|'bottom')=>'<tr><th scope="row">'+escapeHtml(t.short)+'</th>'+Array.from({length:n},(_,i)=>
      '<td class="'+(!m.over&&i+1===m.inning&&m.half===half?'now':'')+'">'+(t.runs[i]??(m.over&&half==='bottom'&&i+1===m.inning?'×':'·'))+'</td>').join('')+
      '<td class="sum">'+total(t)+'</td><td>'+t.hits+'</td><td>'+t.dead.length+'</td></tr>'
    const lost=m.home.lost+m.away.lost
    return '<table class="line"><thead><tr><th></th>'+Array.from({length:n},(_,i)=>'<th>'+(i+1)+'</th>').join('')+
      '<th>R</th><th>H</th><th><abbr title="Dead">D</abbr></th></tr></thead><tbody>'+row(m.away,'top')+row(m.home,'bottom')+'</tbody></table>'+
      (lost?'<div class="memorial">Pitchers lost to comebackers: '+lost+'</div>':'')+
      (m.over?'<div class="milestone">Career '+gameRecord.wins+'–'+gameRecord.losses+(gameRecord.streak>1?' · '+gameRecord.streak+' straight':'')+'</div>':'')
  }
  /** The button after a half-inning says what happens next, not just "next". */
  function afterHalf(){
    if(!match)return 'New inning'
    if(match.over)return 'New game'
    return match.half==='top'?'Batter up':'Take the field'
  }
  function change(next:typeof mode,label='',hint=''){
    mode=next
    if(next==='result')aimTail=.5
    else endAim()
    if(next==='ready'){windup=1;view.setDelivery(null)}
    if(next==='ready'||next==='pitch')cancelEffects()
    const idle=next==='ready'||next==='result'
    pitchBtn.hidden=(pitching && !(match && state.over)) || next==='pitch'
    pitchBtn.disabled=!idle
    $('#pitch-btn span').textContent=progress==='won'?'Next goal':progress==='lost'?'Retry':state.over?(rush?'Run again':afterHalf()):next==='result'?(practice?'Repeat':'Next pitch'):'Pitch'
    drill.hidden=!practice||!idle
    if(duel&&idle)$('#pitch-btn span').textContent=state.over?'Rematch':'P'+(duel.turn+1)+' · Pitch'
    weights.hidden=!pitching
    for(const el of weights.querySelectorAll('button'))el.disabled=!idle
    if(idle){
      delete game.dataset.batStep
      label=state.over&&!rush?afterHalf():'Swing'
      hint=matchMedia('(pointer: coarse)').matches
        ?'Tap Pitch, hold at the 7 arrows, then release on a band'
        :'Press Enter for next pitch · Hold Space at the 7 arrows · Release on a band'
    }
    if(pitching && !replaying && !(match && state.over)){
      delete game.dataset.batStep
      const again=next==='result', touch=matchMedia('(pointer: coarse)').matches
      label=!idle?'AI batting':!again?'Bowl':state.over?'New inning':state.batter===beforeState.batter?'Next pitch':'Next batter'
      hint=again?(touch?'Tap to line up your next pitch':'Space lines up your next pitch'):idle?(touch?'Swipe up to bowl · Bend for spin':'Swipe up to bowl · ← → aim · Q / E spin · 1 / 2 / 3 weight · Space bowls'):'Watch the batter'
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
    // What the button would throw is always on the lane.
    if(next==='ready' && pitching)preview(delivery)
  }
  function scouting(f:Frame){
    if(pitching){showDelivery(delivery);return}
    if(f.plan){
      const who=arm()
      const top=reads[f.shift??'center'],low=who.name+' · '+LEVELS[who.level]+' · '+scoutingReport(who)
      if(scout.firstElementChild!.textContent!==top)scout.firstElementChild!.textContent=top
      if(scout.lastElementChild!.textContent!==low)scout.lastElementChild!.textContent=low
      return
    }
    // Only advertise a lateral shift once the engine confirms its position.
    const positioning=reads[f.shift??'center']
    const pitch=f.inside?'inside':f.pitchZone
    const weight=currentWeight()
    const read=[pitch&&pitch+' pitch',weight&&formatWeightBadge(weight)].filter(Boolean).join(' · ')
    if(scout.firstElementChild!.textContent!==positioning)scout.firstElementChild!.textContent=positioning
    if(scout.lastElementChild!.textContent!==read)scout.lastElementChild!.textContent=read
  }
  function needleX(tick:number,ct=CONTACT,plate?:Frame['plate']){
    const t=effectiveOffset(tick+1-ct,plate)
    const enter=ct+(plate?plate.shift-27*plate.scale:-27)
    return Math.min(99,t<-27?2+10*Math.max(0,tick)/Math.max(1,enter):50+t*38/27)
  }
  const lift=SIDE/2
  document.querySelectorAll<HTMLElement>('.lift').forEach((el,i)=>{
    el.style.left=needleX(CONTACT-1+(i?lift:-lift))+'%'
  })
  function markRelease(tick:number|null,pockets?:readonly number[]){
    const trace=$('#trace')
    trace.toggleAttribute('data-pockets',!!pockets)
    // Each painted band is 13 ticks wide. The bright part is what reaches the rack.
    trace.querySelectorAll<HTMLElement>('span').forEach((band,i)=>band.style.setProperty('--pocket',Math.min(100,(pockets?.[i]??6.5)*200/13)+'%'))
    trace.hidden=tick===null || state.over
    if(tick!==null){
      const delta=tick-CONTACT
      trace.style.setProperty('--release',Math.min(99,Math.max(1,50+delta*100/64))+'%')
      trace.setAttribute('aria-label','Release '+Math.round(Math.abs(delta))+' ticks '+(delta<0?'before':'after')+' center')
    }
    lastMark.hidden=tick===null
    const label=$('#previous')
    if(tick===null){label.textContent='';return}
    lastMark.style.left=needleX(tick-1)+'%'
    const offset=tick-CONTACT
    const lane=Math.max(-1,Math.min(1,Math.round(offset/SIDE)))
    const zone=Math.abs(offset)>WINDOW?(offset<0?'Early':'Late')
      :Math.abs(Math.abs(offset)-lift)<=(pockets?2:1)?(plan?.grounded?'Gap':'HR gap'):['3rd','2nd','1st'][lane+1]
    label.textContent='Last '+Math.round(tick)+' · '+zone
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
  function leaveReplay(){
    replaying=false;replayCoasting=false;replayCoastElapsed=0
    view.setInning?.(state)
    view.setDeadFans(fallenFans())
    view.setBrokenLights(outLights())
    showPitcher()
  }
  /** Leave a replay for the ruling it came from, with its card as it was. */
  function endReplay(){
    leaveReplay()
    contactTick=0
    change('result')
    telemetryEl.textContent=lastTelemetry
    renderBox()
    replayBtn.hidden=!lastReplayable
    syncJumbotron(lastBoardTitle||undefined,lastBoardDetail||undefined)
  }
  /** Fold runs into the game. True when that ends the game or the half. */
  function scoreGame(hits=0){
    if(!match || match.over)return false
    match=settle(recordHalf(match,state,hits),state)
    const stopped=mercy(match,state)
    if(!match.over && !stopped)return false
    state={...state,over:true}
    if(stopped)return true
    gameRecord=finishGame(gameRecord,match)
    try{localStorage.setItem('dbl.games',JSON.stringify(gameRecord))}catch{}
    audio.fanfare?.(match.reason==='walkoff'?'walkoff':match.won?'gamewon':'gamelost')
    return true
  }
  function gameHeadline(m:Match){
    const score=total(m.home)+'–'+total(m.away)
    return m.reason==='walkoff'?'Walk-off! '+score:m.won?'You win '+score:m.reason==='roster'?'Out of players '+score:'You lose '+score
  }
  function gameRuling(m:Match){
    return m.reason==='walkoff'?walkoffCall(state.runs-beforeState.runs,seed):gameOver(!!m.won,total(m.home),total(m.away),m.home.dead.length,seed)
  }
  /** What the pitcher made of that, and whether he is still the pitcher. */
  function judgePitcher(play:Play){
    grudgeBefore=match?fielding(match).grudge:pen.grudge
    swap=undefined
    const down=sim.frame.pitcherDown
    const facts={runs:state.runs-beforeState.runs,bean:!!plan?.bean,killed:!!down?.fatal}
    if(match){
      const next=afterPitch(match,beforeState.batter,play,facts,cap,PITCHER_NAMES)
      match=next.match;swap=next.change
    }else if(facing()){
      const grudge=remember(pen.grudge,beforeState.batter,{homer:play.result==='homer',runs:facts.runs,killed:play.result==='death',dodgedBean:facts.bean&&!!play.dodged,bean:facts.bean})
      const kind=relief(pen.arm,grudge,facts.killed)
      pen={...pen,grudge}
      if(kind){
        const index=pen.index+1,next=armFor(pen.seed,index,staffLevel(firstLevel,index,cap),PITCHER_NAMES)
        swap={kind,out:pen.arm,in:next}
        pen={...pen,index,arm:next,grudge:handOver(grudge)}
      }
    }
    rattled=!!play.dodged && !swap && state.batter===beforeState.batter
    atBat={batter:state.batter,pitch:state.batter===beforeState.batter && state.strikes+Number(!!play.dodged)>0?atBat.pitch+1:0}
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
      leaveReplay()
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
    judgePitcher(play)
    scoreGame(['safe','clear','homer'].includes(play.result)?1:0)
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
      if(!pitching && !match){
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
    if(!pitching && !challenge && !arcade() && !match && !recordChimed && state.runs>bestBeforeInning && state.runs>0){
      recordChimed=true
      audio.fanfare?.('record')
    }
    const deadMoved=play.result!=='death' && beforeState.bases.some((id,i)=>id!==null && beforeState.deaths.includes(id) && state.bases[i]!==id)
    const deadScorer=beforeState.bases.find(id=>id!==null && beforeState.deaths.includes(id) && !state.bases.includes(id))
    if(deadMoved)audio.fanfare?.('drag')
    if(box.turkeys>prevTurkeys){audio.fanfare?.('turkey');punch('Turkey!')}
    if(match && state.over && !match.over)audio.fanfare?.('sidechange')
    else if(swap)audio.fanfare?.('pitchingchange')
    const prevShift=nextShift
    nextShift=chooseShift(box.history,state)
    if(!pitching && !challenge && !arcade() && !replay && !dailyMode && nextShift!==prevShift)audio.fanfare?.('shift')
    if(!pitching)markRelease(input.releaseTick===null?null:CONTACT+swingOffset(),sim.frame.plate?.pockets)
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
    const walked=!!play.dodged && (beforeState.balls??0)+1>=WALK
    const title=state.outs>beforeState.outs && beforeState.strikes===2 && ['whiff','taken','foul'].includes(play.result)
      ? 'Strikeout' : walked ? 'Walked!' : play.dodged ? 'Ball. Dodged!' : play.caught ? 'Popped up' : play.result==='homer' && sim.frame.cleanExit ? 'Out of the park!' : headlines[play.result]
    change('result')
    game.dataset.tone=play.result==='death'?'death':state.outs>beforeState.outs?(pitching?'win':'out'):['safe','clear','homer'].includes(play.result)?(pitching?'out':'win'):'neutral'
    $('#headline').textContent=match?.over?gameHeadline(match):match&&state.over?(spared(match,state)?'Mercy rule':'Side retired'):state.over?'Inning over • '+state.runs+(state.runs===1?' run':' runs'):title+(runs?' +'+runs:'')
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
    const beaned=!pitching && play.result==='death' && plan?.bean
    if(beaned)line=(forADeath(grudgeBefore,beforeState.batter)?paybackKill:beanKill)(swap?.out.name??arm().name,beforeState.batter,seed)
    if(pitching && match && play.result==='death')line=paybackOwed(match.away.grudge.owed,seed)
    if(play.dodged)line=walked?walkCall(seed):dodgeCall(true,seed)
    if(play.caught)line=popupCall(seed)
    const hurt=sim.frame.pitcherDown
    if(hurt && !hurt.fatal)line=pitcherDownCall(swap?.out.name??arm().name,false,seed)
    if(plan && !play.dodged && (play.result==='whiff'||play.result==='taken'&&!input.bailTick))line=pitchCall(plan.stuff,plan.level,seed)
    if(swap?.kind==='killed')line=pitcherObituary(swap.out.name,swap.out.number,1+Math.floor(swap.out.number/3),seed)
    else if(swap && !beaned)line=pitchingChange(swap.out.name,swap.in.name,false,seed)
    else if(!pitching && play.result==='homer' && rage()>=.3)line=pitcherAngry(arm().name,beforeState.batter,(match?fielding(match).grudge:pen.grudge).homers[beforeState.batter]??1,seed)
    $('#ruling').textContent=match?.over?gameRuling(match):match&&spared(match,state)?mercyCall(state.runs,seed):match&&state.over?sideChange(nextHalf(match).half,nextHalf(match).inning,total(match.away),total(match.home),seed):state.over?title+' — '+inningSummary(state.runs,state.outs,state.deaths.length,seed):line
    const tel=formatSwingTelemetry({
      releaseTick:input.releaseTick===null?null:evenTick(sim.frame,releasedAt()!),expectedContactTick:sim.frame.contactTick,
      powerTick:evenLock(),contactTick,lean:sim.frame.lean,quality:contactQuality,
      exitSpeed,play,arrivalTick:sim.frame.arrivalTick,dive:sim.frame.dive,
      returnTick:returnTick||undefined,leaveAtThrow:returnTick?leaveAtThrow.length:undefined,
      bailed:Boolean(input.bailTick),
      powerLocked:input.powerTick!==undefined?input.power:undefined,
      weight:currentWeight(),
    })
    const lesson=plan&&!pitching&&(input.releaseTick!==null||play.result==='death')&&plannedCall({offset:swingOffset(),power:input.power,result:play.result,popup:sim.frame.popup,grounded:plan.grounded})||tel.primary
    const diveTag=sim.frame.dive?(sim.frame.dive.quality==='early'?'Early dive':play.result==='safe'?'Clutch dive':'Dive'):''
    const chaosTag=fielderKnocked?'Fielder KO':corpseHitBase?'Corpse bounce':''
    const cleanTip=play.result==='homer' && sim.frame.cleanExit?'Clean exit · Snipe floodlights (+3) or dial 78–92% for Bleacher Pachinko':''
    $('#coaching').textContent=[cleanTip||lesson,f.dashTick&&'Sprint',diveTag,chaosTag].filter(Boolean).join(' · ')
    if(challenge && progress!=='continue'){
      $('#headline').textContent=progress==='won'?'Challenge complete!':'Try again'
      const next=nextChallenge(challenge.id,completed)
      $('#coaching').textContent=progress==='won'?(next?'Next · '+next.title:'All '+CHALLENGES.length+' complete!'):challenge.hint
      if(progress==='won'&&!next)$('#pitch-btn span').textContent='Goals'
      game.dataset.tone=progress==='won'?'win':'out'
    }
    if(plan){
      const pitched=STUFF_NAME[plan.stuff]+' · '+mph(sim.frame.contactTick??CONTACT,plan)+' mph'
      if(!play.dodged)$('#coaching').textContent+=($('#coaching').textContent?' · ':'')+pitched
      else $('#coaching').textContent=walked?'Dodged twice · Take first base':rattled?'No strike · The next one is over the plate':'No strike'
      if(play.result==='taken' && !play.dodged && sim.frame.inside)$('#coaching').textContent='Bailed early · Strike · Wait for the last moment'
    }
    if(hurt)$('#coaching').textContent=hurt.fatal?'Comebacker · Pitcher killed':'Comebacker · Pitcher down'
    if(swap)$('#coaching').textContent+=' · Now pitching '+swap.in.name+', '+LEVELS[swap.in.level]
    if(pitching)$('#coaching').textContent=play.dodged && !walked?'No strike · One more and he walks':title+' · '+(state.runs-beforeState.runs)+(state.runs-beforeState.runs===1?' run':' runs')+' allowed'+(match&&seen>=.6&&contactTick?' · They have seen that pitch':'')
    if(shot){
      $('#headline').textContent=shot.done?'Rack Rush · '+shot.next.points+' pts':title+' · +'+shot.points
      if(duel&&shot.done)$('#headline').textContent=winner(duel)+' · '+duel.players.map(p=>p.points).join('–')
      const ball=duel?'Round '+shot.next.shots.length+'/'+rounds:'Ball '+shot.next.shots.length+'/10'
      $('#ruling').textContent=shot.label+' · '+(shot.done?'Final ball +'+shot.points:ball)
    }
    lastTelemetry=input.pitch?deliveryRead(input.pitch)+' · '+formatWeightBadge(input.pitch.weight):tel.detail
    if(input.hook && contactTick && play.result!=='homer')lastTelemetry+=(input.hook<0?' · Hook left':' · Hook right')
    lastTelemetry=smallPrint(lastTelemetry)
    telemetryEl.textContent=lastTelemetry
    renderBox()
    lastReplayable=contactTick>0 || play.result==='death'
    replayBtn.hidden=!lastReplayable
    lastBoardTitle=(shot?shot.label+' +'+shot.points:box.turkeys>prevTurkeys?'TURKEY!':title).toUpperCase()
    lastBoardDetail=lesson
    syncJumbotron(lastBoardTitle,lastBoardDetail)
    coastRemaining=0
  }
  /** The lock, moved to where a house ball would cross the arrows, so the coaching stays true. */
  function evenLock(){
    const f=sim.frame
    return input.powerTick===undefined?undefined:input.powerTick-(input.lag??0)-arrowTick(f)+arrowTickFor(f.contactTick)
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
    if(away() || mode!=='result' || !source)return
    dismissClip()
    audio.unlock()
    view.setPitcher?.(lastPitched)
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
    windup=1
    view.setDelivery(input.plan&&!input.pitch?1:null)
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
    if(pitching && !throwReady){primeThrow();throwReady=true}
    const role=match?'game':duel?'duel':rush?'rush':practice?'practice':pitching?'pitch':challenge?'challenges':'bat'
    game.dataset.role=role
    game.dataset.side=pitching?'pitch':'bat'
    modes.textContent=match?'Game':duel?'Duel':rush?'Rush':practice?'Drill':challenge?'Clutch':pitching?'Pitch':'Bat'
    view.setPlayMode(pitching?'pitch':'bat')
    view.setDeadFans(fallenFans())
    view.setBrokenLights(outLights())
    showMission()
    showWeights()
  }
  /** After three outs in a game: other side, or a new game. */
  function advanceHalf(){
    if(!match)return
    if(!match.over){
      match=nextHalf(match)
      if(match.inning>match.innings && match.half==='top')audio.fanfare?.('extras')
    }else match=freshMatch()
    pitching=!playerBats(match)
    resetToNewInning()
    if(match.inning>match.innings && match.half==='top')$('#hint').textContent=extraInnings(match.inning,seed)
    else if(!pitching)$('#hint').textContent=pitcherIntro(arm().name,arm().number,arm().level,seed)
  }
  function resetToNewInning(){
    dismissClip()
    replaying=false;replayCoasting=false;replayCoastElapsed=0;liveCoast=false;pointer=null;swipe=[]
    arcadeSeats.clear()
    arcadeLights.clear()
    relit=undefined;blackedOut=false
    repaired(crew.inning(outLights()))
    progress='continue';attemptPitch=0;reel=freshReel();diehardBonus=0
    inningFanKills=0;inningBestCombo=0;inningFanBonus=0;inningLightsBroken=0;inningPitchK=0;inningPitchOuts=0
    state=challenge?createChallengeInning(challenge):match?openHalf(match):fresh()
    // The visitors' scouts do not forget between innings.
    if(!match || match.inning===1 && match.half==='top')thrown=[]
    seen=0
    if(!match)pen=freshPen()
    rattled=false;swap=undefined;atBat={batter:0,pitch:0}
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
    makeSim()
    input={seed,holdTick:0,releaseTick:null}
    setRole()
    view.setPitchPreview(null)
    view.update(sim.frame)
    updateDailyUi()
    board()
    change('ready')
  }
  function switchMode(role:string,choice?:Challenge){
    match=role==='game'?freshMatch():null
    duel=role==='duel'?freshDuel():null
    rush=duel?.players[0]??(role==='rush'?freshRush():null)
    practice=role==='practice'
    pitching=role==='pitch' || (!!match && !playerBats(match))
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
  const challenges=$('#challenges'),gameSetup=$('#game-setup')
  const lengthPick=$<HTMLSelectElement>('#game-length'),levelPick=$<HTMLSelectElement>('#game-level'),capPick=$<HTMLSelectElement>('#pitcher-cap'),firstPick=$<HTMLSelectElement>('#first-pitcher')
  function showPicks(){
    if(gameLevel>cap)gameLevel=cap
    lengthPick.value=String(gameLength);capPick.value=String(cap)
    levelPick.replaceChildren(...LEVELS.slice(0,cap+1).map((name,i)=>new Option(name,String(i),false,i===gameLevel)))
    firstPick.replaceChildren(...LEVELS.slice(0,cap+1).map((name,i)=>new Option(name,String(i),false,i===Math.min(cap,firstLevel))))
    $('#game-record').textContent=gameRecord.wins+gameRecord.losses?'Career '+gameRecord.wins+'–'+gameRecord.losses+(gameRecord.beaten>=0?' · Best win: '+LEVELS[gameRecord.beaten]:''):'No games on the books.'
  }
  capPick.replaceChildren(...LEVELS.map((name,i)=>new Option(name,String(i))))
  lengthPick.onchange=()=>{gameLength=Number(lengthPick.value) as Length;save('gameLength',gameLength)}
  levelPick.onchange=()=>{gameLevel=clampLevel(Number(levelPick.value));save('gameLevel',gameLevel)}
  // Applies to the next pitcher through the gate. Nobody is pulled mid-pitch.
  capPick.onchange=()=>{
    cap=clampLevel(Number(capPick.value));save('pitcherCap',cap)
    showPicks()
    if(!match && pen.arm.level>cap)bringIn(armFor(pen.seed,pen.index,cap,PITCHER_NAMES))
  }
  function bringIn(next:Arm){
    pen={...pen,arm:next}
    if(mode==='ready' && facing()){makeSim();view.update(sim.frame);scouting(sim.frame)}
    board()
  }
  // Whoever you ask for walks out now, not after you have worn out the bullpen.
  firstPick.onchange=()=>{
    firstLevel=clampLevel(Number(firstPick.value));save('firstPitcher',firstLevel)
    if(!match){
      pen={...pen,index:0,grudge:noGrudge()}
      bringIn(armFor(pen.seed,0,staffLevel(firstLevel,0,cap),PITCHER_NAMES))
    }
  }
  $('#play-ball').onclick=()=>switchMode('game')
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
      if(role==='game'){
        challenges.hidden=true
        gameSetup.hidden=false
        $('#play-ball').focus()
        return
      }
      gameSetup.hidden=true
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
  const toTitle=$('#to-title')
  function askTitle(sure=false){
    toTitle.classList.toggle('sure',sure)
    toTitle.textContent=sure?'Leave this game? Press again':'Title screen'
  }
  toTitle.onclick=()=>{
    // A Full Game is the only thing that cannot be picked up again.
    const playing=!!match && !match.over && (match.half==='bottom' || match.inning>1 || box.pitches>0 || mode!=='ready')
    if(playing && !toTitle.classList.contains('sure')){askTitle(true);return}
    motor.stop();audio.pause?.(true)
    save('seen',1)
    // Without the query, which would come straight back here.
    location.replace(location.href.split(/[?#]/)[0]!)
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
    if(room.isOpen())return
    motor.stop()
    dismissClip()
    tuned()
    if(mode==='pitch' && input.releaseTick===null)bail()
    if(challenge)showChallenges()
    else challenges.hidden=true
    gameSetup.hidden=!match
    askTitle()
    showPicks()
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
    audio.pause?.(document.hidden || away())
    needsRedraw=true
  })
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)motor.stop()
    // Nobody is aiming while the page is away. Without this the throw clock would count all of it.
    else previous=performance.now()
    audio.pause?.(document.hidden || away())
  })
  /** Rack a fresh pitch after a ruling. False when that opened something else instead. */
  function nextUp(){
    if(challenge && progress==='won'){
      const next=nextChallenge(challenge.id,completed)
      if(!next){openHelp();return false}
      challenge=next
      resetToNewInning()
      return false
    }
    if(match && state.over){advanceHalf();return false}
    if(state.over || progress!=='continue'){
      resetToNewInning()
    }else{
      if(arcade()){
        state=fresh()
        if(duel)box=freshBox()
        board()
      }
      repaired(crew.pitch(outLights()))
      seed=rush?COURSE[rush.shots.length].seed:practice?drillSeed:challenge?challengeSeed(challenge,++attemptPitch):(replay||dailyMode)?seed+1:nextPitch()
      game.dataset.seed=String(seed)
      makeSim()
    }
    return true
  }
  /** Bowling waits at the lane between plays, so the next pitch can be aimed before it is thrown. */
  function setUp(){
    if(!pitching || away())return false
    if(replaying){
      endReplay()
      if(state.over)return false
    }else if(mode!=='result' || rest<.24)return false
    if(match && state.over)return false
    dismissClip()
    audio.unlock()
    if(!nextUp())return false
    input={seed,holdTick:0,releaseTick:null}
    contactTick=0;remaining=0;freeze=0;coastRemaining=0;boardFlash='';rest=0
    view.update(sim.frame)
    change('ready')
    syncJumbotron(relit&&'LIGHTS BACK ON',relit)
    if(relit)punch('Lights back on!')
    return true
  }
  function begin(deliverOnly=false,bowl?:PitchDelivery):boolean{
    if(away())return false
    dismissClip()
    if(replaying){
      endReplay()
      return !state.over && begin(deliverOnly,bowl)
    }
    if(pitching && !bowl)return false
    if(mode==='flight')return !pitching && dive()
    if(mode==='pitch'){
      // He still has the ball. Nothing to time yet, so an eager press costs nothing.
      if(windup<1)return false
      if(holding||input.releaseTick!==null||input.bailTick!==undefined)return false
      const ct=sim.frame.contactTick??CONTACT
      if(input.powerTick!==undefined){
        // They tapped the arrows instead of holding. This tap is the swing.
        holding=true
        if(reach()>=-WINDOW)letFly()
        return true
      }
      input.lag=pictureLag()
      if(challenge?sim.frame.tick>=ct-35:reach()>=-WINDOW){
        // Straight to the plate without a lock. Challenges were solved with the flat 65% version.
        input.holdTick=input.powerTick=sim.frame.tick
        input.power=challenge?.65:tapPower(reach())
        game.dataset.batStep='aim'
        punch(input.power>=.995?'Full power!':Math.round(input.power*100)+'% Quick swing!')
        letFly()
        return true
      }
      holding=true
      input.holdTick=sim.frame.tick
      input.powerTick=input.holdTick
      // A poor lock is never worse than skipping it.
      input.power=Math.max(challenge?0:TAP_FLOOR,lockPower(sim.frame,sim.frame.tick-input.lag))
      game.dataset.batStep='aim'
      $('#swing span').textContent='Step 2 · Release to swing!'
      $('#hint').textContent=bandHint('Release')
      return true
    }
    audio.unlock()
    if(mode==='result'){
      if(!bowl && rest<.24 && contactTick>0)return false
      if(!nextUp())return false
    }
    splitSeen=false;liveCoast=false
    view.setPitchPreview(null)
    // Get out of the way of one and he knows the next will be over the plate.
    seen=bowl&&match?Math.max(familiarity(bowl,thrown),rattled?.8:0):0
    if(bowl)thrown.push(bowl)
    input=bowl?decideAiSwing(bowl,seed,state,match?.level,seen):{seed,holdTick:deliverOnly?Infinity:0,releaseTick:null,weight:currentWeight()}
    if(plan&&!bowl){input.plan=plan;delete input.weight}
    lastPitched=lastLook
    holding=!deliverOnly&&!bowl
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
    change('pitch',deliverOnly?'Step 1 · Hold at arrows':'Release to swing!',deliverOnly?'Press & hold as the ball crosses the 7 arrows':bandHint('Release'))
    windup=plan&&!bowl?0:1
    view.setDelivery(windup<1?0:null)
    previous=performance.now();remaining=0;freeze=0;returnTick=0
    contactTick=0;contactQuality=undefined;exitSpeed=undefined
    leaveAtThrow=[];coastRemaining=0;boardFlash=''
    fielderKnocked=false;corpseHitBase=undefined;smoothFlightRate=1
    view.update(sim.frame)
    if(!pitching)meter(sim.frame)
    syncJumbotron(relit&&'LIGHTS BACK ON',relit)
    if(relit && !pitching)punch('Lights back on!')
    relit=undefined
    return true
  }
  function shape(side:Swing['hook']){
    if(mode!=='pitch' || pitching || replaying || input.holdTick===Infinity || input.releaseTick!==null || input.bailTick!==undefined)return
    input.hook=side
    $('#swing span').textContent=side?(side<0?'↶ Hook left':'Hook right ↷'):'Release to swing!'
  }
  // Judge swings strictly at the exact bar position the player released on (0 tick offset by default,
  // matching the original house feel). Optional `localStorage dbl.lag` still overrides if set.
  let holding=false
  const fixedLag=setting('lag',0)
  const pictureLag=()=>Math.max(0,Math.min(6,Math.round(fixedLag)))
  /** Where a swing right now would meet the ball, in effective ticks. */
  const reach=()=>effectiveOffset(sim.frame.tick+1-(input.lag??0)-(sim.frame.contactTick??CONTACT),sim.frame.plate)
  function letFly(){
    input.releaseTick=sim.frame.tick+1
    $('#swing span').textContent='Swing!'
    $('#bail').hidden=true
  }
  function release(){
    if(replaying || pitching)return
    holding=false
    if(mode==='pitch' && input.bailTick===undefined && input.releaseTick===null){
      if(input.holdTick===Infinity)return
      input.lag??=pictureLag()
      // Letting go before the ball is anywhere near is not a swing. The bat stays loaded for another tap.
      // Except at an inside pitch, where bailing out of a held swing is a strike and not a funeral.
      const tapped=input.powerTick!==undefined&&sim.frame.tick-input.powerTick<=16
      if(reach()<-WINDOW&&(!sim.frame.inside||tapped)){
        if(input.powerTick===undefined){
          input.holdTick=Infinity
          game.dataset.batStep='arrows'
          $('#swing span').textContent='Step 1 · Hold at arrows'
          $('#hint').textContent='Press & hold as the ball crosses the 7 arrows'
        }else{
          $('#swing span').textContent='Step 2 · Tap on a band!'
          $('#hint').textContent=bandHint('Tap')
        }
        return
      }
      letFly()
    }
  }
  function bail(){
    if(replaying || pitching)return
    if(mode==='pitch' && input.releaseTick===null && input.bailTick===undefined){
      holding=false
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
  const canBowl=()=>pitching && !(match && state.over) && (mode==='ready'||mode==='result')
  function preview(p:PitchDelivery|null){
    view.setPitchPreview(p?{...p,active:true}:null)
    showDelivery(p??delivery)
    needsRedraw=true
  }
  function adjust(change:Partial<PitchDelivery>){
    if(!canBowl())return
    if(mode==='result' && !state.over && !setUp())return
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
    if(match && state.over && mode==='result'){if(rest>=.24)advanceHalf();return}
    if(!pitching && (mode==='ready'||mode==='result'))begin(true)
  }
  game.onpointerdown=e=>{
    const el=e.target as Element
    if(mode==='result' && e.isPrimary && el.closest('.dbl-crt')){bang();return}
    if(el.closest('#bail')){bail();return}
    if(el.closest('#verdict-actions,#pitch-btn,#weights,#drill'))return
    if(review.active && !reviewTag.hidden && !el.closest('nav')){endReview();return}
    if(e.button || !e.isPrimary || el.closest('nav') || pointer!==null)return
    if(document.activeElement instanceof HTMLElement && document.activeElement.closest('nav'))document.activeElement.blur()
    e.preventDefault()
    if(match && state.over && !replaying)return
    if(pitching){
      if(replaying){setUp();return}
      const button=el.closest('#swing'), lined=mode==='ready'
      // Reading the card moves nothing, and only the button leaves the end of an inning.
      if(!button && (el.closest('#panel') || !lined && state.over))return
      // From any other ruling a touch goes back to the lane first. A swipe can carry straight on from there.
      if(!lined && !setUp())return
      if(button){if(lined)bowl(delivery);return}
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
    if(p)bowl(p)
    else preview(mode==='ready'?delivery:null)
  }
  function cancelInput(){
    pointer=null
    if(swipe.length){swipe=[];preview(mode==='ready'?delivery:null)}
    bail()
  }
  game.onpointercancel=cancelInput
  window.addEventListener('blur',cancelInput)
  /** Which way the arrows are pushing the line, -1 to 1. */
  let push=0
  window.addEventListener('blur',()=>{push=0})
  const pushes:Record<string,number>={ArrowLeft:-1,KeyA:-1,ArrowRight:1,KeyD:1}
  window.onkeydown=e=>{
    if(away())return
    if(throwCall.aiming && pushes[e.code])push=pushes[e.code]!
    if(!e.repeat||['ArrowLeft','ArrowRight','KeyQ','KeyE'].includes(e.code))keyAction(e.code,()=>e.preventDefault())
  }
  function keyAction(code:string,prevent=()=>{}){
    if(away())return
    if(throwCall.shot && code!=='KeyM'){
      // Until the pins have been hit there is nothing else a key could be for.
      prevent()
      if(code==='Space'||code==='Enter')throwCall.press()
      return
    }
    if(review.active && (code==='Space'||code==='Escape')){prevent();endReview();return}
    if(!pitching && mode==='pitch' && (code==='ArrowLeft'||code==='ArrowRight'||code==='ArrowDown')){
      prevent()
      shape(code==='ArrowLeft'?-1:code==='ArrowRight'?1:undefined)
      return
    }
    if(code==='KeyM'){toggleMute();return}
    if(code==='KeyT'){bang();return}
    if(code==='KeyR' && mode==='result'){startReplay();return}
    if(code==='Escape'){cancelInput();return}
    if(code==='ArrowUp' && !pitching && mode==='pitch'){prevent();bail();return}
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
      if(match && state.over && mode==='result'){prevent();if(rest>=.24)advanceHalf();return}
      if(!pitching && (mode==='ready'||mode==='result'||replaying)){
        prevent()
        if(pointer===null)begin(true)
      }else if(pitching && (replaying||mode==='result')){
        prevent()
        if(pointer===null)setUp()
      }
      return
    }
    if(code!=='Space')return
    if(document.activeElement?.matches('nav button:focus-visible,#pitch-btn:focus-visible,#drill button:focus-visible,#verdict-actions button:focus-visible'))return
    prevent()
    if(pointer!==null)return
    if(replaying){
      endReplay()
      return
    }
    if(pitching){if(mode==='result')setUp();else bowl(delivery);return}
    if(mode==='ready'||mode==='result'){nudgePitch();return}
    begin()
  }
  window.onkeyup=e=>{
    if(pushes[e.code]===push)push=0
    if(e.code==='Space' && pointer===null)release()
  }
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
      if(!away())release()
    }
    if(room.isOpen()){
      const keys=['a','b',,,'prev','next',,,,'b',,,'up','down','left','right'] as const
      keys.forEach((key,i)=>{if(key && pressed(i))room.pad(key)})
      return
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
    else if(pressed(8))keyAction('KeyT')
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
    if(replaying || pitching || mode!=='pitch' || windup<1 || input.releaseTick!==null || input.bailTick!==undefined){setCue();return}
    const locked=input.powerTick!==undefined
    const pct=Math.round((input.power??0)*100)
    const left=(f.contactTick??CONTACT)-f.tick
    if(plan && f.inside && left<=62){
      // Good pitchers do not come with subtitles.
      const nerve=dodgeWindow(plan.bean), brave=left<=nerve.from && left>=nerve.to
      setCue('danger',plan.level>=3?'':brave?'Dodge now!':left>nerve.from?'Wait for it…':'')
    }
    else if(!plan && f.inside && f.tick>=44){
      if(challenge?.id==='team-player')setCue('danger','Hold on!')
      else if(challenge?.id==='first-alive')setCue('danger','Tap on 1B!')
      else if(challenge?.id==='last-standing'||(challenge?.id==='inside-survivor'&&state.strikes===2))setCue('danger','Swing early!')
      else setCue('danger','Bail!')
    }
    else if(locked){
      const aim=computeReleaseVisual(f.tick,f.contactTick,f.plate)
      const label=aim.isHomerGap?'◆ HR':aim.targetBase+'B'
      // The painted band is wider than the part that reaches the rack. Only call for the swing inside it.
      const lane=aim.targetBase===null?undefined:3-aim.targetBase, pocket=lane===undefined?undefined:f.plate?.pockets?.[lane]
      const square=pocket===undefined||Math.abs(aim.releaseOffset-(lane!-1)*SIDE)<=pocket
      if(aim.isDeadGap)setCue('aim','Gap · Wait…',pct)
      else if(aim.inWindow&&!square)setCue('aim',label+(aim.releaseOffset<(lane!-1)*SIDE?' · Wait…':' · Past it'),pct)
      else setCue(pct>=95||(pocket!==undefined&&aim.inWindow)?'crush':'aim',aim.inWindow?label+(holding?' · Release!':' · Tap!'):aim.releaseOffset<0?(holding?'Release on band!':'Tap on a band!'):'Late',pct)
    }
    else if(input.holdTick!==Infinity)setCue('aim','Release on band!')
    else{
      const late=f.tick-arrowTick(f)
      if(late>=14)setCue('aim','Tap on a band!')
      // The light, the ring and full power all share one window.
      else setCue(Math.abs(late)<=ARROW_PLATEAU_TICKS?'now':'arrows',(hittable(f)?'◆ ':'')+'Hold at arrows')
    }
  }
  function meter(f:Frame){
    const ct=f.contactTick??CONTACT
    scouting(f)
    $('#needle').style.left=needleX(f.tick,ct,f.plate)+'%'
    powerBar.style.width=Math.round(Math.max(0,Math.min(1,input.power??f.lean))*100)+'%'
    const zone=computeReleaseVisual(f.tick,ct,f.plate).targetBase
    if(zone)meterEl.dataset.zone=String(zone)
    else meterEl.removeAttribute('data-zone')
    if(!replaying && f.inside && f.tick>=(plan?ct-62:44) && !input.bailTick && input.releaseTick===null){
      game.classList.add('danger')
      $('#swing span').textContent='Inside pitch!'
      $('#hint').textContent=challenge?.id==='team-player'?'Hold through impact':challenge?.id==='first-alive'?'Skip the lock · Tap late':plan?'Dodge late for a ball · Early is a strike · ↑ / Esc / swipe up':state.strikes===2?'Last strike · Release before the ball hits you':'Release early or bail • Swipe up / Esc'
    }
  }
  let poseAtDraw=false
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
      if(e.kind==='pitcherHit'){
        const fatal=!!f.pitcherDown?.fatal
        if(!replaying && !reduced.matches)motor.pulse(fatal?1:.7,.5,fatal?190:110,true)
        punch(fatal?'Pitcher killed!':'Pitcher down!')
        syncJumbotron(fatal?'PITCHER KILLED':'PITCHER DOWN',fatal?'BULLPEN NOTIFIED':'PLAY CONTINUES')
      }
      if(e.kind==='dodge' && e.quality)punch('Olé!')
      if(e.kind==='popup')punch('Popped up!')
      if(e.kind==='corpseHit'){
        corpseHitBase=e.base
        if(!replaying && !reduced.matches)motor.pulse(.44,.32,70)
        punch('Corpse ricochet!')
      }
      if(e.kind==='pickup')lookForThrow()
      if(e.kind==='return'){
        hunt.stop()
        returnTick=e.tick
        if(throwCall.shot)$('#detail').textContent='Spare attempt'
        leaveAtThrow=f.pins.filter(p=>p.base===f.base && !p.down).map(p=>p.id)
      }
      if(e.kind==='dive'){
        if(e.quality)punch('Clutch dive!')
        syncJumbotron(e.quality?'CLUTCH DIVE!':'EARLY DIVE',names[f.base??1]+' base')
      }
    }
    audio.sync?.(f)
    // The chase can run several ticks per picture. Keep every event, but avoid
    // rebuilding the park for intermediate poses on the way into the close-up.
    poseAtDraw=pitching && !replaying && seed>1000 && !!f.base && !f.windup && !returnTick && !f.play && !f.events.length
    if(!poseAtDraw)view.update(f)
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
      // Save a changing split for the ruling. The close-up has no HUD or
      // stadium screen, so avoid rebuilding either while the ball is in flight.
      if(throwCall.shot){
        if(returnTick && !f.dive && isSplit(up))splitLabel=up.map(p=>p.id).join('–')+' SPLIT'
        return
      }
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
  /** Seconds of windup before a real pitcher lets go. The dry spot has a hitch in it. */
  const windupTime=()=>plan?.stuff==='stall'?1:.8
  function bandHint(verb:'Release'|'Tap'){
    return plan?.grounded?verb+' on 3B · 2B · 1B · The gaps are an out'
      :plan&&plan.level>=3?verb+' on ◆ HR · This one can leave the yard':verb+' on 3B · ◆ HR · 2B · ◆ HR · 1B'
  }
  function playbackRate(t:number){
    if(mode==='pitch'){
      // One steady clock from before the arrows to the plate. Only the best arms can hurry it.
      if(sim.frame.plan){
        const rate=pitching?PITCH_RATE:pitchRate(sim.frame.plan)
        return t<arrowTick(sim.frame)-45?Math.max(.95,rate):rate
      }
      if(input.holdTick===Infinity || input.powerTick!==undefined){
        const rate=t<70?.95:t<135?.55:.46
        return practice&&slow&&t>=70?rate*.6:rate
      }
      return t<130?1.45:.42
    }
    if(t-contactTick<13)return replaying?.45:.7
    // The player's own throw is seen at full speed from his hand to the last pin.
    if(input.relay && !replaying)return returnTick && t-returnTick>165?4:1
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
  /** A fan or a floodlight just decided the game, or brought on the mercy rule. */
  function announceEnd(){
    if(!match)return
    if(!match.over)audio.fanfare?.('sidechange')
    $('#headline').textContent=match.over?gameHeadline(match):'Mercy rule'
    $('#ruling').textContent=match.over?gameRuling(match):mercyCall(state.runs,seed)
    change('result');renderBox()
  }
  /** Runs that land while the ball is still bouncing, sometimes after the half is already over. */
  function scoreBonus(){
    if(scoreGame())return announceEnd()
    if(!match || match.over || !state.over)return
    renderBox()
    if(spared(match,state))$('#ruling').textContent=mercyCall(state.runs,seed)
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
        // The crew keeps fixing them, so a blackout only pays its big bonus once an inning.
        const award=lightAward=blackout&&!blackedOut?8:3
        blackedOut||=blackout
        diehardBonus+=award
        inningFanBonus+=award
        inningLightsBroken++
        state={...state,runs:state.runs+award}
        scoreBonus()
        board()
        const call=(blackout?'TOTAL BLACKOUT! +':'LIGHTS OUT! +')+award+'!'
        punch(call)
        light(e.pos?.x??0)
        if(!state.over){
          $('#headline').textContent=blackout?'Total blackout! +'+award:'Lights out! +'+award
          $('#ruling').textContent=lightShatterCall(towerName,totalOut,seed+e.light)
          $('#coaching').textContent=blackout
            ?'All 4 outfield floodlights destroyed · +'+award+' Blackout bonus'
            :towerName+' floodlight shattered · +3 bonus · '+String(4-totalOut)+' left standing'
        }
        if(f.play){
          const tel=formatSwingTelemetry({
            releaseTick:input.releaseTick===null?null:evenTick(f,releasedAt()!),expectedContactTick:f.contactTick,
            powerTick:evenLock(),contactTick,lean:f.lean,quality:contactQuality,
            exitSpeed,play:f.play,powerLocked:input.powerTick!==undefined?input.power:undefined,
            weight:currentWeight(),lightHitName:towerName,
          })
          lastTelemetry=smallPrint(tel.detail)
          telemetryEl.textContent=lastTelemetry
        }
        lastBoardTitle=(blackout?'BLACKOUT! +':'LIGHTS OUT! +')+award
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
      scoreBonus()
      board()
      const call=combo===1?'Diehard bonk +1!':'Pachinko ×'+combo+'!'
      const section=e.section===undefined?'':' Section '+e.section+'!'
      punch(combo===1?call:call+section)
      if(!state.over)$('#ruling').textContent=pachinkoCall(combo,e.section??104,deadFans.size,seed+combo)
      if(f.play){
        const tel=formatSwingTelemetry({
          releaseTick:input.releaseTick===null?null:evenTick(f,releasedAt()!),expectedContactTick:f.contactTick,
          powerTick:evenLock(),contactTick,lean:f.lean,quality:contactQuality,
          exitSpeed,play:f.play,powerLocked:input.powerTick!==undefined?input.power:undefined,
          weight:currentWeight(),fanHits:combo,
        })
        lastTelemetry=input.pitch?deliveryRead(input.pitch)+' · '+formatWeightBadge(input.pitch.weight)+' · +'+combo+' bonus':smallPrint(tel.detail)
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
    const seconds=Math.max(0,(now-previous)/1000),dt=Math.min(.1,seconds)
    previous=now
    if(throwCall.shot && !away() && !document.hidden){
      if(throwCall.shot.drawTick===undefined)aimThrow(seconds)
      weighThrow(dt)
      watchThrow(dt)
    }
    if(field.clientWidth!==lastW || field.clientHeight!==lastH){
      lastW=field.clientWidth;lastH=field.clientHeight;needsRedraw=true
    }
    if(needsRedraw && !document.hidden){
      view.draw(sim.frame,0)
      needsRedraw=false
    }
    if(!away() && !document.hidden){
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
        }else if(windup<1){
          windup=Math.min(1,windup+dt/windupTime())
          view.setDelivery(windup)
          view.update(sim.frame)
        }else{
          if(!throwCall.aiming)remaining+=dt
          // A frame that comes late holds the ball back. It must never swallow the throw.
          if(throwCall.shot)remaining=stuck()?0:Math.min(remaining,4/HZ)
          while(!sim.frame.play && !throwCall.aiming && !stuck()){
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
            if(stuck()){remaining=0;break}
          }
          if(poseAtDraw){view.update(sim.frame);poseAtDraw=false}
          if(!throwCall.aiming)feedback(sim.frame)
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
      if(rest<restLimit() || swipe.length){
        const picture=throwCall.aiming?pictures!.sample(picked!.tick+throwCall.ticks):sim.frame
        view.draw(picture,dt)
      }
      if(mode==='result'||mode==='ready')rest+=dt
    }
    requestAnimationFrame(render)
  }
  function restLimit(){
    if(mode!=='result')return .65
    return sim.frame.play?.result==='homer'?5.4:sim.frame.play?.result==='death'?4:2.4
  }
  window.addEventListener('resize',()=>{rest=0;needsRedraw=true})
  tuned()
  updateDailyUi()
  setRole()
  view.update(sim.frame)
  board()
  change('ready')
  swing.disabled=false
  requestAnimationFrame(render)
}
start().catch(error=>{
  game.dataset.mode='error'
  $('#swing span').textContent='Park unavailable'
  $('#hint').textContent='Reload to try again'
  console.error(error)
})
