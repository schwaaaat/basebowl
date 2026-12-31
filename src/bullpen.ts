import { PITCH_RATE,pitchRate,type Arm, type BallWeight, type Level, type PitchPlan, type PitcherLook, type Stuff } from './contracts'

export const STUFF_NAME:Record<Stuff,string>={fastball:'Fastball',changeup:'Changeup',curve:'Curve',slider:'Slider',stall:'Dry spot',spinner:'Spinner',knuckle:'Knuckler'}
const LEARNED:Stuff[]=['fastball','changeup','curve','knuckle','slider','spinner','stall']
/** How far down that list each level has got. */
const KNOWN=[1,2,4,6,7]
/** Half the width of the plate a good arm must not throw to. Off either edge of it nothing can be lifted over the wall. */
const HEART=.18
const FLIGHT:Record<Stuff,{speed:number,bend:number}>={
  fastball:{speed:1.1,bend:0},changeup:{speed:.86,bend:.06},curve:{speed:.92,bend:.42},slider:{speed:1.04,bend:.28},stall:{speed:.96,bend:0},
  spinner:{speed:1.08,bend:.1},knuckle:{speed:.84,bend:.04},
}
/** Runs an arm can give up before the manager walks out. */
const LEASH=[4,4,4,4,4]
/** Beanballs a batter can dodge before the umpire has seen enough. */
export const WARNINGS=2

export const clampLevel=(n:number):Level=>Math.max(0,Math.min(4,Math.round(n))) as Level
export function hash(...parts:number[]){
  let h=0x2f6e2b1
  for(const p of parts){h=Math.imul(h^p,0x9e3779b1);h^=h>>>15}
  h=Math.imul(h^h>>>13,0xc2b2ae35)
  return (h^h>>>16)>>>0
}
const unit=(...parts:number[])=>hash(...parts)/2**32

/** The nth pitcher out of this bullpen. The staff never runs dry; somebody always owns a glove. */
export function armFor(seed:number,n:number,level:Level,names:readonly string[]):Arm{
  const roll=(salt:number)=>unit(seed,n,salt)
  // Walk the list with a step that shares no factor with its length, so names never repeat early.
  const start=hash(seed,77)%names.length
  const extras=LEARNED.slice(1,KNOWN[level])
  // Everybody has a fastball. Better arms carry more, and each one leans on something.
  const signature=extras.length?extras[Math.floor(roll(1)*extras.length)]:'fastball'
  const rest=extras.filter(s=>s!==signature && roll(20+LEARNED.indexOf(s))<.55+.1*level)
    // Nobody throws everything, and the scouting report has to fit on a phone.
    .sort((a,b)=>roll(30+LEARNED.indexOf(a))-roll(30+LEARNED.indexOf(b))).slice(0,Math.max(0,level-1))
  return {
    name:names[(start+n)%names.length],number:10+hash(seed,n,9)%89,level,
    repertoire:[...new Set<Stuff>(['fastball',signature,...rest])],
    pace:.95+.1*roll(6),wild:.06+.02*level+.06*roll(7),temper:.55+.45*roll(8),
  }
}

/** What a pitcher remembers. Homers by batter number, and everything he has given up. */
export type Grudge={homers:Record<number,number>,total:number,runs:number,dodged:number,/** Batters the other club has killed and not yet answered for. */owed:number}
export const noGrudge=():Grudge=>({homers:{},total:0,runs:0,dodged:0,owed:0})
/** A reliever has given up nothing himself, but the dugout has told him who and what to remember. */
export const handOver=(g:Grudge):Grudge=>({...noGrudge(),homers:g.homers,owed:g.owed})

/** 0 calm, 1 throwing at him. One homer is baseball. Two by the same man is personal. */
export function rageAt(arm:Arm,g:Grudge,batter:number){
  const personal=g.homers[batter]??0
  const homers=(personal*.42+g.total*.12)*(.65+.7*arm.temper)
  // A dead team-mate is answered whatever his temper. Three of them and he stops pretending.
  return Math.min(1,Math.max(homers,g.owed ? .4+.15*g.owed : 0))
}
/** Is this one about a dead team-mate, rather than this batter's own home runs? */
export const forADeath=(g:Grudge,batter:number)=>g.owed>0 && (g.homers[batter]??0)<2
export function remember(g:Grudge,batter:number,play:{homer:boolean,runs:number,killed:boolean,dodgedBean:boolean,/** He threw at somebody, whatever came of it. */bean?:boolean}):Grudge{
  const homers={...g.homers}
  if(play.homer)homers[batter]=(homers[batter]??0)+1
  // Satisfied.
  if(play.killed)delete homers[batter]
  return {homers,total:play.killed?0:g.total+Number(play.homer),runs:g.runs+play.runs,dodged:g.dodged+Number(play.dodgedBean),owed:Math.max(0,g.owed-Number(!!play.bean))}
}
export type Relief='killed'|'ejected'|'tired'
export function relief(arm:Arm,g:Grudge,killed:boolean):Relief|undefined{
  if(killed)return 'killed'
  if(g.dodged>=WARNINGS)return 'ejected'
  if(g.runs>=LEASH[arm.level])return 'tired'
}

/**
 * One pitch, decided entirely by the arm, the count and the seed.
 * `rattled` follows a brave dodge: the next one is over the plate and honest.
 */
export function callPitch(arm:Arm,seed:number,count:{strikes:number,rage:number,rattled:boolean,pitch:number}):PitchPlan{
  const roll=(salt:number)=>unit(seed,arm.number,salt)
  const {level}=arm
  const speedOf=(s:Stuff,k=1)=>Math.max(.75,Math.min(1.35,FLIGHT[s].speed*arm.pace*(.94+.04*level)*k))
  if(count.rattled)return {stuff:'fastball',level,speed:speedOf('fastball',.94),aimX:0,breakX:0}
  // First pitch settles it. If he is really gone, so does every other one after.
  if(count.rage>=.5 && (count.pitch===0 || (count.rage>=.85 && count.pitch%2===0))){
    return {stuff:'fastball',level,speed:speedOf('fastball',1.04),aimX:-.18,breakX:-.5,bean:true,...level>=3&&{grounded:true}}
  }
  // Two strikes brings out whatever he does best. Otherwise work the whole list.
  const list=arm.repertoire
  const stuff=count.strikes===2 && list.length>1 && roll(1)<.6 ? list[1]
    // The best arms lean on the heat. It is what makes the slow stuff work.
    : level>=3 && roll(41)<.35 ? 'fastball' : list[Math.floor(roll(2)*list.length)]
  const inside=roll(3)<arm.wild
  // Good arms live on the corners. Rookies aim for the middle and mostly find it.
  const corner=.12+.05*level
  const spot=inside ? -.6 : (roll(4)<.5?-1:1)*(corner*Math.sqrt(roll(5)))
  // From All-Star up only a mistake leaves the yard, and it looks like one: down the middle, a little slow, a little flat.
  const hard=level>=3, mistake=hard && !inside && Math.abs(spot)<=HEART
  const arrive=mistake ? spot*.6 : spot
  // A strike breaks in from outside or away from the hands. An inside one always breaks in.
  const side=inside ? -1 : roll(6)<.5 ? -1 : 1
  const breakX=FLIGHT[stuff].bend*side*(.7+.08*level)*(mistake ? .75 : 1)
  return {stuff,level,speed:speedOf(stuff,mistake ? .96 : 1),aimX:arrive-breakX,breakX,
    ...hard && !mistake && {grounded:true},...stuff==='knuckle' && {flutter:roll(40)}}
}

/** Fourteen metres of lane, in the only unit a radar gun has ever been asked for. Heat on a quicker clock reads quicker. */
export const mph=(contactTick:number,plan?:PitchPlan)=>Math.round(14*120/contactTick*2.23694*pitchRate(plan)/PITCH_RATE)

export type Colors={jersey:number,trim:number,cap:number}
export const VISITORS:Colors={jersey:0x172b45,trim:0xc92a35,cap:0x172b45}
export const lookOf=(arm:Arm,rage:number,colors:Colors=VISITORS):PitcherLook=>({number:arm.number,level:arm.level,rage,...colors})
/** What the scoreboard tells the batter. The pitch itself is for him to work out. */
export const scoutingReport=(arm:Arm)=>arm.repertoire.map(s=>STUFF_NAME[s]).join(' · ')
export const WEIGHTS:readonly BallWeight[]=[8,12,16]
