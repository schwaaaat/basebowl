import type { Arm, Inning, Level, LineScore, Play } from './contracts'
import { armFor, clampLevel, hash, handOver, noGrudge, remember, relief, type Colors, type Grudge, type Relief } from './bullpen'

export type Length=3|6|9
export type Half='top'|'bottom'
export type Team={
  name:string,short:string,colors:Colors,runs:number[],hits:number,
  /** The dead stay dead for the whole game. */dead:number[],batter:number,
  arm:Arm,armIndex:number,grudge:Grudge,/** Pitchers lost to comebackers. */lost:number
}
export type Match={
  seed:number,level:Level,innings:Length,inning:number,half:Half,away:Team,home:Team,
  over:boolean,won?:boolean,reason?:'score'|'walkoff'|'roster'
}
export type Change={kind:Relief,out:Arm,in:Arm}

const CLUBS:{name:string,short:string,colors:Colors}[]=[
  {name:'Gutterton Gentlemen',short:'GUT',colors:{jersey:0x5b2333,trim:0xe8d8b0,cap:0x3c1522}},
  {name:'Lane County Morticians',short:'LAN',colors:{jersey:0x23262b,trim:0xb8c4cc,cap:0x0f1114}},
  {name:'Splitsville Divorcees',short:'SPL',colors:{jersey:0x275d5b,trim:0xf0a64a,cap:0x173d3b}},
  {name:'Anvil City Retirees',short:'ANV',colors:{jersey:0x6b5a2a,trim:0xf5efdc,cap:0x453a18}},
  {name:'League Office',short:'LGE',colors:{jersey:0x8c1d22,trim:0xf4d35e,cap:0x5a0f13}},
]
export const HOME={name:'Dead Ball Club',short:'DBC',colors:{jersey:0xf2f4f7,trim:0x1f4b8f,cap:0x1f4b8f}}
const FALLEN=9

/** Staff quality. The starter matches the opponent. Everybody after him is a level better, up to the cap. */
export const staffLevel=(level:Level,n:number,cap:Level)=>clampLevel(Math.min(cap,level+n))

export function newMatch(seed:number,level:Level,innings:Length,cap:Level,names:readonly string[]):Match{
  const club=CLUBS[level===4?4:hash(seed,3)%4]
  const team=(base:typeof HOME,salt:number,lv:Level):Team=>({
    ...base,runs:[],hits:0,dead:[],batter:1,arm:armFor(seed+salt,0,lv,names),armIndex:0,grudge:noGrudge(),lost:0})
  const top=clampLevel(Math.min(level,cap))
  return {seed,level:top,innings,inning:1,half:'top',away:team(club,0,top),home:team(HOME,5000,2),over:false}
}

export const total=(t:Team)=>t.runs.reduce((a,b)=>a+b,0)
export const batting=(m:Match)=>m.half==='top'?m.away:m.home
export const fielding=(m:Match)=>m.half==='top'?m.home:m.away
/** The player is always the home side, so he pitches the top and gets last licks. */
export const playerBats=(m:Match)=>m.half==='bottom'
/** The state a half-inning starts from. Losses carry over. */
export function openHalf(m:Match):Inning{
  const t=batting(m)
  return {runs:0,outs:0,strikes:0,deaths:[...t.dead],batter:t.batter,bases:[null,null,null],over:false}
}

/** The order picks up after the man who made the last out. */
function onDeck(s:Inning){
  if(s.outs<3)return s.batter
  for(let i=1;i<=FALLEN;i++){const id=(s.batter+i-1)%FALLEN+1;if(!s.deaths.includes(id))return id}
  return s.batter
}
/** Fold the live half-inning into the line score. Safe to call after every play. */
export function record(m:Match,s:Inning,hits:number):Match{
  const key=m.half==='top'?'away':'home', t=m[key]
  const runs=[...t.runs]
  runs[m.inning-1]=s.runs
  return {...m,[key]:{...t,runs,hits:t.hits+hits,dead:[...s.deaths],batter:onDeck(s)}}
}

/** The pitcher's side of the same play. Returns a change when somebody has to come in. */
export function afterPitch(m:Match,batter:number,play:Play,facts:{runs:number,bean:boolean,killed:boolean},cap:Level,names:readonly string[]):{match:Match,change?:Change}{
  const key=m.half==='top'?'home':'away', t=m[key]
  const grudge=remember(t.grudge,batter,{homer:play.result==='homer',runs:facts.runs,killed:play.result==='death',dodgedBean:facts.bean && !!play.dodged,bean:facts.bean})
  // The other dugout keeps count of its dead.
  if(play.result==='death'){const other=key==='home'?'away':'home',o=m[other];m={...m,[other]:{...o,grudge:{...o.grudge,owed:o.grudge.owed+1}}}}
  const kind=relief(t.arm,grudge,facts.killed)
  // The player's own starter only leaves on a stretcher. Nobody wants to be managed.
  if(!kind || (key==='home' && kind!=='killed'))return {match:{...m,[key]:{...t,grudge}}}
  const armIndex=t.armIndex+1
  const arm=armFor(m.seed+(key==='home'?5000:0),armIndex,key==='home'?2:staffLevel(m.level,armIndex,cap),names)
  return {match:{...m,[key]:{...t,arm,armIndex,grudge:handOver(grudge),lost:t.lost+Number(kind==='killed')}},change:{kind,out:t.arm,in:arm}}
}

export const MERCY=10
/** Ten runs with the lead ends the half, so both sides always get their turn. A side that is behind may keep going. */
export const mercy=(m:Match,s:Inning)=>!m.over && !s.over && s.runs>=MERCY && total(batting(m))>total(fielding(m))
/** The half was stopped by the league rather than by three outs. */
export const spared=(m:Match,s:Inning)=>!m.over && s.over && s.outs<3

/** Call after every play. Ends the game the moment it is decided, including mid-inning. */
export function settle(m:Match,s:Inning):Match{
  if(m.over)return m
  const home=total(m.home),away=total(m.away)
  if(batting(m).dead.length>=FALLEN)return {...m,over:true,won:m.half==='top',reason:'roster'}
  const last=m.inning>=m.innings
  if(last && m.half==='bottom' && home>away)return {...m,over:true,won:true,reason:'walkoff'}
  if(!s.over || !last)return m
  if(m.half==='top' && home>away)return {...m,over:true,won:true,reason:'score'}
  if(m.half==='bottom' && home<away)return {...m,over:true,won:false,reason:'score'}
  return m
}

/** Switch sides. A tie after the last inning keeps going. */
export function nextHalf(m:Match):Match{
  if(m.over)return m
  return m.half==='top'?{...m,half:'bottom'}:{...m,half:'top',inning:m.inning+1}
}

export const lineScore=(m:Match):LineScore=>({away:m.away.short,home:m.home.short,awayRuns:m.away.runs,homeRuns:m.home.runs,
  inning:m.inning,half:m.half,innings:m.innings})

/** 0 to 1. Late, close and with somebody on base is as bad as it gets. */
export function tension(m:Match,s:Inning){
  const late=Math.max(0,Math.min(1,(m.inning-1)/Math.max(1,m.innings-1)))
  const gap=Math.abs(total(m.home)-total(m.away))
  const close=Math.max(0,1-gap/5)
  const men=s.bases.filter(b=>b!==null).length/3
  return Math.min(1,close*(.15+.45*late+.2*men*(.4+.6*late)+.2*(s.outs/2)*late))
}

export type GameRecord={wins:number,losses:number,streak:number,bestStreak:number,beaten:number}
export const emptyRecord=():GameRecord=>({wins:0,losses:0,streak:0,bestStreak:0,beaten:-1})
export function readRecord(raw:string|null):GameRecord{
  try{
    const r=JSON.parse(raw??'{}'), n=(v:unknown,min=0)=>Number.isFinite(v)?Math.max(min,Math.floor(v as number)):min
    return {wins:n(r.wins),losses:n(r.losses),streak:n(r.streak),bestStreak:n(r.bestStreak),beaten:Math.min(4,n(r.beaten,-1))}
  }catch{return emptyRecord()}
}
export function finishGame(r:GameRecord,m:Match):GameRecord{
  if(!m.over)return r
  const streak=m.won?r.streak+1:0
  return {wins:r.wins+Number(!!m.won),losses:r.losses+Number(!m.won),streak,bestStreak:Math.max(r.bestStreak,streak),
    beaten:m.won?Math.max(r.beaten,m.level):r.beaten}
}
