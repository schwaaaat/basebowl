import type {Base,Inning,Result} from './contracts'

/** One completed inning. Newest first in `CareerStats.recent`. */
export type RecentInning = {runs:number,hits:number,clears:number,homers:number,deaths:number,daily?:boolean}
export type DailyRecord = {date:string,seed:number,bestRuns:number,attempts:number}
/** First, second, third. */
export type PerBase = [number,number,number]
export type CareerStats = {
  innings:number, bestRuns:number, totalRuns:number, totalHits:number, totalClears:number, totalHomers:number,
  totalTurkeys:number, totalDivesSaved:number,
  /** The lifetime memorial toll. */
  totalDeaths:number,
  totalFanKills:number, bestFanCombo:number, totalFanBonus:number, totalLightsBroken:number,
  pitchStrikeouts:number, pitchOuts:number,
  bestStreak:number,
  /** The spray chart. Hits include clears. Homers have no base, and innings from before the chart are not in it,
   * so these can sum to less than `totalHits`. */
  baseHits:PerBase, baseClears:PerBase,
  recent:RecentInning[],
  daily:DailyRecord|null
}
/** A `BoxScore` fits as is. Turkeys and saving dives are counted by the caller. The spray chart is read from `history`. */
export type InningSummary = {hits:number,clears:number,homers:number,turkeys?:number,divesSaved?:number,bestStreak:number,
  fanKills?:number,bestFanCombo?:number,fanBonus?:number,lightsBroken?:number,pitchStrikeouts?:number,pitchOuts?:number,
  history?:readonly {result:Result,base?:Base}[]}

const KEY='dbl.career', LEGACY='dbl.best', RECENT=5

export function freshCareer():CareerStats{
  return {innings:0,bestRuns:0,totalRuns:0,totalHits:0,totalClears:0,totalHomers:0,totalTurkeys:0,totalDivesSaved:0,
    totalFanKills:0,bestFanCombo:0,totalFanBonus:0,totalLightsBroken:0,pitchStrikeouts:0,pitchOuts:0,
    totalDeaths:0,bestStreak:0,baseHits:[0,0,0],baseClears:[0,0,0],recent:[],daily:null}
}

/** Hashed, because pitches run seed, seed+1, seed+2: raw dates would share pitches with the next day.
 * At most nine digits so it also works as ?seed=. Never divisible by 5, so pitch 1 is never inside. */
function seedFor(date:string):number{
  let h=0x811c9dc5
  for(const c of date) h=Math.imul(h^c.charCodeAt(0),0x01000193)
  h=Math.imul(h^h>>>15,0x2c1b3c6d)
  const seed=1+((h^h>>>13)>>>0)%999999998
  return seed%5===0?seed+1:seed
}

/** The player's local calendar day and its shared pitch sequence. */
export function dailySeed(now=new Date()):{date:string,seed:number}{
  const pad=(n:number,width:number)=>String(n).padStart(width,'0')
  const date=[pad(now.getFullYear(),4),pad(now.getMonth()+1,2),pad(now.getDate(),2)].join('-')
  return {date,seed:seedFor(date)}
}

const count=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>0?Math.min(Number.MAX_SAFE_INTEGER,Math.floor(v)):0
const record=(v:unknown):Record<string,unknown>|null=>
  typeof v==='object'&&v!==null&&!Array.isArray(v)?v as Record<string,unknown>:null

function readBases(v:unknown):PerBase{
  const at=(i:number)=>Array.isArray(v)?count(v[i]):0
  return [at(0),at(1),at(2)]
}

function readRecent(v:unknown):RecentInning[]{
  if(!Array.isArray(v)) return []
  return v.flatMap(item=>{
    const r=record(item)
    return r?[{runs:count(r.runs),hits:count(r.hits),clears:count(r.clears),homers:count(r.homers),
      deaths:count(r.deaths),...(r.daily===true&&{daily:true})}]:[]
  }).slice(0,RECENT)
}

function readDaily(v:unknown):DailyRecord|null{
  const d=record(v)
  if(!d||typeof d.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) return null
  return {date:d.date,seed:count(d.seed)||seedFor(d.date),bestRuns:count(d.bestRuns),attempts:count(d.attempts)}
}

/** Never throws. Omit storage for localStorage, or pass null for none.
 * Load once at startup and keep the result: the live best is saved mid-inning, so a reload at the end hides a new best. */
export function loadCareer(storage?:Pick<Storage,'getItem'>|null):CareerStats{
  const read=(key:string)=>{
    // Blocked storage can throw on the global itself, not just on the call.
    try{return (storage===undefined?globalThis.localStorage:storage)?.getItem(key)??null}catch{return null}
  }
  let saved:Record<string,unknown>|null=null
  try{saved=record(JSON.parse(read(KEY)??'null'))}catch{}
  const s=saved??{}
  return {
    innings:count(s.innings),
    // The legacy key is also written mid-inning, so it can be ahead of the career.
    bestRuns:Math.max(count(s.bestRuns),count(Number(read(LEGACY)))),
    totalRuns:count(s.totalRuns),totalHits:count(s.totalHits),totalClears:count(s.totalClears),
    totalHomers:count(s.totalHomers),totalTurkeys:count(s.totalTurkeys),totalDivesSaved:count(s.totalDivesSaved),
    totalDeaths:count(s.totalDeaths),bestStreak:count(s.bestStreak),
    totalFanKills:count(s.totalFanKills),bestFanCombo:count(s.bestFanCombo),totalFanBonus:count(s.totalFanBonus),
    totalLightsBroken:count(s.totalLightsBroken),
    pitchStrikeouts:count(s.pitchStrikeouts),pitchOuts:count(s.pitchOuts),
    baseHits:readBases(s.baseHits),baseClears:readBases(s.baseClears),
    recent:readRecent(s.recent),daily:readDaily(s.daily),
  }
}

/** Never throws. A full or blocked store costs the record, not the game. */
export function saveCareer(stats:CareerStats,storage?:Pick<Storage,'setItem'>|null):void{
  const write=(key:string,value:string)=>{
    try{(storage===undefined?globalThis.localStorage:storage)?.setItem(key,value)}catch{}
  }
  write(KEY,JSON.stringify(stats))
  write(LEGACY,String(stats.bestRuns))
}

type Total='innings'|'totalRuns'|'totalHits'|'totalClears'|'totalHomers'|'totalTurkeys'|'totalDivesSaved'|'totalDeaths'
const MILESTONES:[Total|'totalFanKills'|'bestFanCombo'|'totalLightsBroken',number,string][]=[
  ['innings',1,'First inning on file. The league has opened a folder.'],
  ['innings',100,'100 innings. The folder is now a cabinet.'],
  ['totalRuns',100,'100 lifetime runs. The total is entered in ink.'],
  ['totalClears',1,'First clear. All ten are accounted for.'],
  ['totalClears',50,'50 lifetime clears. The pins have been notified.'],
  ['totalHomers',1,'First home run. The ball has not been returned.'],
  ['totalHomers',25,'25 lifetime home runs. The league is low on balls.'],
  ['totalTurkeys',1,'First turkey. No bird was involved.'],
  ['totalDivesSaved',1,'First base saved by a dive. Laundry is not reimbursed.'],
  ['totalDeaths',1,'First fatality. A form exists for this.'],
  ['totalDeaths',10,'10 lifetime fatalities. The league has ordered more forms.'],
  ['totalDeaths',50,'50 lifetime fatalities. The memorial wall gains a second wall.'],
  ['totalDeaths',100,'100 lifetime fatalities. Recruitment is described as steady.'],
  ['totalFanKills',1,'First spectator casualty on file. Netting proposal tabled.'],
  ['totalFanKills',10,'10 bleacher casualties. The fans remain literally diehard.'],
  ['totalFanKills',50,'50 bleacher casualties. Attendance sets a franchise record.'],
  ['bestFanCombo',4,'Four-skull home run. Insurance inquiries have been redirected.'],
  ['totalLightsBroken',1,'First floodlight shattered. The electric bill has been forwarded to the batter.'],
  ['totalLightsBroken',4,'Four floodlights destroyed. Night games are now officially dusk games.'],
]

/** Pure. Call once per completed inning. The daily record is tracked when `dailyDate` is given. */
export function recordInning(career:CareerStats,inning:Inning,summary:InningSummary,
  opts:{dailyDate?:string,dailySeed?:number}={}):{next:CareerStats,isNewBest:boolean,isNewDailyBest:boolean,milestones:string[]}{
  const {runs}=inning, {hits,clears,homers}=summary, deaths=inning.deaths.length
  let daily=career.daily&&{...career.daily}, isNewDailyBest=false
  if(opts.dailyDate){
    const date=opts.dailyDate, seed=opts.dailySeed??seedFor(date)
    const prior=daily?.date===date&&daily.seed===seed?daily:{date,seed,bestRuns:0,attempts:0}
    isNewDailyBest=runs>prior.bestRuns
    daily={...prior,bestRuns:Math.max(prior.bestRuns,runs),attempts:prior.attempts+1}
  }
  const baseHits:PerBase=[...career.baseHits], baseClears:PerBase=[...career.baseClears]
  for(const {result,base} of summary.history??[]){
    if(!base||(result!=='safe'&&result!=='clear')) continue
    baseHits[base-1]++
    if(result==='clear') baseClears[base-1]++
  }
  const isNewBest=runs>career.bestRuns
  const next:CareerStats={
    innings:career.innings+1,
    bestRuns:Math.max(career.bestRuns,runs),
    totalRuns:career.totalRuns+runs,
    totalHits:career.totalHits+hits,
    totalClears:career.totalClears+clears,
    totalHomers:career.totalHomers+homers,
    totalTurkeys:career.totalTurkeys+(summary.turkeys??0),
    totalDivesSaved:career.totalDivesSaved+(summary.divesSaved??0),
    totalDeaths:career.totalDeaths+deaths,
    totalFanKills:career.totalFanKills+count(summary.fanKills),
    bestFanCombo:Math.max(career.bestFanCombo,count(summary.bestFanCombo)),
    totalFanBonus:career.totalFanBonus+count(summary.fanBonus),
    totalLightsBroken:career.totalLightsBroken+count(summary.lightsBroken),
    pitchStrikeouts:career.pitchStrikeouts+count(summary.pitchStrikeouts),
    pitchOuts:career.pitchOuts+count(summary.pitchOuts),
    bestStreak:Math.max(career.bestStreak,summary.bestStreak),
    baseHits,baseClears,
    recent:[{runs,hits,clears,homers,deaths,...(opts.dailyDate&&{daily:true})},...career.recent.map(r=>({...r}))].slice(0,RECENT),
    daily,
  }
  const scored=runs+(runs===1?' run':' runs')
  const milestones=[
    ...(isNewBest?[`New best inning: ${scored}. The previous best has been informed.`]:[]),
    ...(isNewDailyBest?[`New daily record: ${scored}. Valid until midnight.`]:[]),
    ...MILESTONES.filter(([key,at])=>career[key]<at&&next[key]>=at).map(([,,line])=>line),
  ]
  return {next,isNewBest,isNewDailyBest,milestones}
}
