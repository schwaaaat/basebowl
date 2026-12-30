import {CONTACT,HZ,type BallWeight,type Base,type Frame,type PitchZone,type Play,type Shift} from './contracts'
import {DIVE_GAIN,SIDE,arrowTickFor,contactTickFor} from './engine'
import type {CareerStats} from './stats'

const NAMES=['Home','First','Second','Third']
/** The engine rules an inside pitch fatal above this lean. */
const FATAL_LEAN=.72

export function escapeHtml(value:unknown):string{
  return String(value).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
}
const join=(...parts:(string|false|undefined)[])=>parts.filter(Boolean).join(' · ')
const seconds=(ticks:number)=>(ticks/HZ).toFixed(2)+' s'
const pad=(n:number)=>String(n).padStart(2,'0')

export type SwingTelemetry = {
  powerLocked?:number,weight?:BallWeight,fanHits?:number,lightHitName?:string,
  releaseTick:number|null,
  /** When this pitch reaches the plate, `Frame.contactTick`. Left out, the ball's weight decides, then CONTACT. */
  expectedContactTick?:number,
  /** When the arrow power was locked. With it the call can say sooner or later. */
  powerTick?:number,
  /** Zero when the bat never met the ball. */
  contactTick:number,
  lean:number,quality?:number,exitSpeed?:number,play:Play,
  /** Final arrival, after any dive. */
  arrivalTick?:number,
  dive?:Frame['dive'],returnTick?:number,leaveAtThrow?:number,bailed?:boolean
}

/** Plain text. `primary` is the lesson and carries the base name, `detail` is the numbers behind it. */
const WEIGHTS:Record<BallWeight,string>={8:'Flyer',12:'Curve',16:'Anvil'}
export function formatWeightBadge(weight?:BallWeight):string{
  return weight===undefined?'':join(weight+' lb',WEIGHTS[weight])
}

const plateTick=({expectedContactTick,weight}:SwingTelemetry)=>
  expectedContactTick??(weight===undefined?CONTACT:contactTickFor(weight))
const signed=(n:number)=>(n>0?'+':'')+n
const ticks=(n:number)=>signed(n)+(Math.abs(n)===1?' tick':' ticks')

/** Lesson one of two: the lock at the arrows. */
function quickSwing(params:SwingTelemetry){
  return params.powerLocked!==undefined&&params.powerTick!==undefined&&params.releaseTick!==null&&Math.abs(params.releaseTick!-params.powerTick)<=6
}
function arrowRead(params:SwingTelemetry):string{
  const {powerLocked=0,powerTick}=params, pct=Math.round(powerLocked*100)+'%'
  if(powerLocked>=.995) return 'Locked 100%'
  if(quickSwing(params))return 'Quick swing · '+pct
  const off=powerTick===undefined?0:powerTick-arrowTickFor(plateTick(params))
  return `Lock ${off<0?'later':off>0?'sooner':'right'} at the arrows (${pct})`
}
/** Lesson two: the release, measured to the band it was nearest. */
function plateRead(offset:number):string{
  const side=offset<0?-1:1, toHomer=offset-side*SIDE/2
  if(Math.abs(toHomer)<=2) return toHomer===0?'Dead center on ◆ HR':`${ticks(toHomer)} ${toHomer<0?'early':'late'} for ◆ HR`
  const lane=Math.max(-1,Math.min(1,Math.round(offset/SIDE))), error=offset-lane*SIDE, band=(2-lane)+'B'
  return error===0?'Dead center on '+band:`${ticks(error)} ${error<0?'early':'late'} for ${band}`
}

/** How the swing missed, in words. `offset` is effective and may be fractional, so it means the same on every pitch. */
export function plainRead(offset:number,power?:number,grounded?:boolean):string{
  const side=offset<0?-1:1, toHomer=offset-side*SIDE/2, homer=!grounded&&Math.abs(toHomer)<=2
  const lane=Math.max(-1,Math.min(1,Math.round(offset/SIDE))), error=homer?toHomer:offset-lane*SIDE
  const aim=homer?'◆ HR':(2-lane)+'B', size=Math.abs(error), when=error<0?'early':'late'
  const timing=Math.abs(offset)>24?(offset<0?'Way out in front':'Way behind it')
    :grounded&&Math.abs(toHomer)<=2?'Between '+(offset<0?'3B and 2B':'2B and 1B')
    :size<=(homer?1:.75)?'Dead center on '+aim:(size<=3?'A hair ':size<=6?'Bit ':'Very ')+when+' for '+aim
  return join(timing[0].toUpperCase()+timing.slice(1),power!==undefined&&(power>=.94?'Full power':Math.round(power*100)+'% power'))
}

/** What a diamond needs to clear the fence off a real pitcher. Matches the engine. */
export const HOMER_POWER=.78
/**
 * The lesson from a real pitcher's ball that never reached a rack. Undefined when the usual call already says it.
 * `offset` is effective, the same number `plainRead` takes.
 */
export function plannedCall({offset,power=1,result,popup,grounded}:{offset:number,power?:number,result:Play['result'],popup?:boolean,grounded?:boolean}):string|undefined{
  const side=offset<0?-1:1, toHomer=offset-side*SIDE/2
  if(popup&&grounded) return 'Swung in the gap · No ◆, so aim for a base'
  if(popup) return 'Popped up · Release a touch '+(toHomer>0?'sooner':'later')+' for ◆ HR'
  if(result==='death') return 'Inside pitch · Wait for it, then dodge'
  const lane=Math.max(-1,Math.min(1,Math.round(offset/SIDE))), error=offset-lane*SIDE, base=(2-lane)+'B'
  if(result==='foul') return 'Foul · '+(error<0?'Ahead of '+base+' · Hold longer':'Behind '+base+' · Release sooner')
  if(result!=='miss') return
  if(Math.abs(toHomer)<=2) return power<HOMER_POWER?'Fly ball short · ◆ needs '+Math.round(HOMER_POWER*100)+'% power':'Off the ◆ · No rack behind it'
  return Math.abs(error)<=.75?'Wide of '+base+' · Good timing, bad angle'
    :'Wide of '+base+' · '+(error<0?'Hold a touch longer':'Release a touch sooner')
}

export function formatSwingTelemetry(params:SwingTelemetry):{primary:string,detail:string}{
  const {primary,detail}=swingCall(params)
  const {weight,powerLocked,fanHits=0,lightHitName}=params
  const power=!quickSwing(params)&&powerLocked!==undefined&&Number.isFinite(powerLocked)&&'Arrow power '+Math.round(powerLocked*100)+'%'
  const bonus=params.play.result==='homer'&&fanHits>0
    &&`${fanHits} fan${fanHits===1?'':'s'} bonked · +${fanHits} bonus`
  const light=params.play.result==='homer'&&lightHitName&&`${lightHitName} light destroyed`
  return {primary,detail:join(detail,formatWeightBadge(weight),power,bonus,light)}
}

function swingCall(params:SwingTelemetry):{primary:string,detail:string}{
  const {play,lean,dive}=params, {result,down}=play
  const reach='Lean '+Math.round(Math.max(0,Math.min(1,lean))*100)+'%'
  if(result==='death') return {primary:'Inside pitch · Swing early or bail',detail:reach+' · Fatal above '+FATAL_LEAN*100+'%'}
  if(result==='taken') return params.bailed
    ?{primary:'Bailed · Strike',detail:'No swing · Batter intact'}
    :{primary:'No swing · Strike',detail:'Release in a colored zone'}

  const plate=plateTick(params), locked=params.powerLocked!==undefined
  const offset=(params.releaseTick??(params.contactTick||plate))-plate
  const lane=Math.max(-1,Math.min(1,Math.round(offset/SIDE)))
  const error=offset-lane*SIDE
  const timing=locked?join(arrowRead(params),plateRead(offset))
    :error===0?'Dead center':`${ticks(error)} · ${error<0?'Early':'Late'}`
  const aimed=locked?timing:timing+' for '+NAMES[2-lane]
  if(result==='whiff') return {
    primary:error<0?'Too early · Hold a little longer':'Too late · Release sooner',
    detail:aimed,
  }

  const speed=params.exitSpeed!==undefined&&params.exitSpeed>0&&Number.isFinite(params.exitSpeed)
    &&Math.round(params.exitSpeed)+' m/s'
  // Lift lives in the gaps, nine ticks from a lane. That is the target here, not a mistake.
  if(result==='homer') return {primary:'Home run · Fence cleared',
    detail:join(locked?timing:join('Between lanes',signed(offset)+' ticks from Second'),speed)}

  if(result==='foul'||result==='miss'){
    // Between the bases the ball only pays if it clears the fence, so the diamond is the target and power is half of it.
    const toHomer=Math.abs(offset)-SIDE/2
    if(locked&&result==='miss'&&Math.abs(toHomer)<=2) return {
      primary:Math.abs(toHomer)<=1?'Fly ball short · Lock more power at the arrows':'Just off ◆ HR · No rack behind it',
      detail:join(timing,speed)}
    // Near the lane center only a short reach sends the ball astray. Further out, timing is the lesson.
    const primary=Math.abs(error)<=2&&lean<.95?(locked?'Short reach · Lock closer to the arrows':'Short reach · Hold from the start for control')
      :error===0?(result==='foul'?'Foul · Good timing, bad angle':'No rack · Good timing, bad angle')
      :error<0?'Too early · Hold a little longer':'Too late · Release sooner'
    return {primary,detail:join(aimed,speed,!locked&&reach)}
  }

  const quality=params.quality??1-Math.abs(error)/(SIDE/2)
  const contact=[timing,quality>=.85&&lean>=.95&&'Squared up',speed]
  const base=play.base&&NAMES[play.base]
  if(result==='clear') return {primary:join(base,'All ten'),detail:join(...contact)}

  const margin=params.arrivalTick===undefined?undefined:params.arrivalTick-play.tick
  let call:string
  if(result==='out') call=margin!==undefined&&margin>0?'Out by '+seconds(margin):'Out · Spare converted'
  else if(down===10) call=margin!==undefined&&margin<0?'Safe by '+seconds(-margin):'Dead heat · Tie goes to runner'
  // The ruling lands on arrival with pins still up, so there is no last pin to measure against.
  else call=`Safe · ${10-down} ${down===9?'pin':'pins'} standing`

  // Arrival cannot move before the dive itself, so a late dive gains less than the engine's nominal figure.
  const clamped=dive&&dive.deltaTicks===-DIVE_GAIN&&params.arrivalTick===dive.tick
  const shift=dive&&dive.deltaTicks!==0
    &&(dive.deltaTicks>0?'Lost ':clamped?'Shaved up to ':'Shaved ')+seconds(Math.abs(dive.deltaTicks))
  const slide=dive&&join(dive.quality==='early'?'Early dive':result==='safe'?'Clutch dive':'Dive',shift)
  const left=params.returnTick&&params.leaveAtThrow!==undefined&&params.leaveAtThrow+' left at throw'
  return {primary:join(base,call),detail:join(slide,...contact,left||undefined)}
}

const SHIFTS:Record<Shift,string>={
  left:'Fielder shaded left · 1st & 2nd open',
  center:'Deep center · All lanes live',
  right:'Fielder shaded right · 2nd & 3rd open',
}
/** Plain text, one line. First is on the right. No shift reads as center, and a pitch down the middle adds nothing. */
export function formatShiftRead(shift?:Shift,pitchZone?:PitchZone):string{
  return join(SHIFTS[shift??'center'],pitchZone==='inside'&&'Pitch inside',pitchZone==='outside'&&'Pitch outside')
}

/** Log an entry when the at-bat ends: a lone strike has no chip of its own, so every strike reads K. */
export function formatPlayChip(entry:{batter:number,result:Play['result'],base?:Base,runs:number,down:number}):
  {label:string,tone:'win'|'out'|'death'|'neutral'}{
  const {batter,result,base,runs}=entry
  const scored=runs>0?' +'+runs:'', bag=base?base+'B':''
  switch(result){
    case 'homer': return {label:'HR'+scored,tone:'win'}
    case 'clear': return {label:(bag+' ★').trim()+scored,tone:'win'}
    case 'safe': return {label:(bag||'SAFE')+scored,tone:'win'}
    case 'death': return {label:'☠ #'+pad(batter)+scored,tone:'death'}
    case 'out': case 'miss': return {label:'OUT',tone:'out'}
    case 'whiff': case 'taken': case 'foul': return {label:'K',tone:'out'}
    default: return {label:'—',tone:'neutral'}
  }
}

/** HTML. Uses the box score's `.stats` and `.memorial` markup, with no ids. */
export function formatCareerLedger(career:CareerStats,today:{date:string,seed:number}):string{
  const stat=(label:string,value:unknown)=>`<span>${label} <b>${escapeHtml(value)}</b></span>`
  const stats=(...items:string[])=>`<div class="stats">${items.join(' ')}</div>`
  const {daily,recent}=career
  const played=daily?.date===today.date&&daily.seed===today.seed?daily:null
  const innings=recent.map(r=>`<li>${join(
    stat('Runs',r.runs),stat('Hits',r.hits),stat('Clears',r.clears),
    r.homers>0&&stat('Homers',r.homers),r.deaths>0&&stat('Dead',r.deaths),r.daily&&'Daily',
  )}</li>`).join('')
  const spray=(label:string,[first,second,third]:CareerStats['baseHits'])=>
    stats(stat('1B '+label,first),stat('2B '+label,second),stat('3B '+label,third))
  return `<section class="ledger"><h3>Official Almanac</h3>`
    +stats(stat('Lifetime runs',career.totalRuns),stat('Innings',career.innings),stat('Best inning',career.bestRuns),
      stat('Hits',career.totalHits),stat('Clears',career.totalClears),stat('Homers',career.totalHomers),
      stat('Turkeys',career.totalTurkeys),stat('Saved by dive',career.totalDivesSaved),stat('Best streak',career.bestStreak))
    +stats(stat('Bleacher Casualties',career.totalFanKills),stat('Best Pachinko Combo',career.bestFanCombo),
      stat('Diehard Bonus',career.totalFanBonus),stat('Floodlights Destroyed',career.totalLightsBroken))
    +(career.totalFanKills>0?'<p>Protective netting status: under committee review.</p>':'')
    +stats(stat('Pitch strikeouts',career.pitchStrikeouts),stat('Pitch outs',career.pitchOuts))
    +`<h4>Spray chart</h4>`+spray('hits',career.baseHits)+spray('clears',career.baseClears)
    +`<div class="memorial">Lifetime memorial toll: <b>${escapeHtml(career.totalDeaths)}</b></div>`
    +`<h4>Daily challenge ${escapeHtml(today.date)}</h4>`
    +(played?stats(stat('Best',played.bestRuns),stat('Attempts',played.attempts)):'<p>No attempt on file.</p>')
    +`<h4>Last five innings</h4>`
    +(innings?`<ol class="recent">${innings}</ol>`:'<p>No innings on file. The league is patient.</p>')
    +'</section>'
}
