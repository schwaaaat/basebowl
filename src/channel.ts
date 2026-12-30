import {matinee,renderMatinee,featureSeconds} from './matinee'
import {features,renderFeature} from './features'
import {renderAutomation} from './automation'
import {factory,renderFactory} from './factory'
import {cosmos,renderCosmos} from './cosmos'
import {grave,renderGrave} from './grave'
import {bleachers,renderBleachers} from './bleacherTV'
import {court,renderCourt} from './court'
import {transit,renderTransit} from './transit'
import {diner,renderDiner} from './diner'
import {vegas,renderVegas} from './vegas'
import {jungle,renderJungle} from './jungle'
import {plunder,renderPlunder} from './plunder'
import {tabloid,renderTabloid} from './tabloid'
import {premieres,renderPremiere} from './premieres'
import {extraction,renderExtraction,extractionSeconds} from './extraction'
import {lateShow,renderLateShow} from './lateShow'
import {newsreel,renderNewsreel} from './newsreel'
import {nature,renderNature} from './nature'
import type {Foley} from './foley'

export type Cue = 'clear'|'foul'|'death'|'homer'|'out'|'safe'|'split'|'dive'|'turkey'|'cleanExit'|'fielderDown'|'miss'|'whiff'|'suite'|'raid'
type Story = {title:string,cue:Cue,sound:Foley}
export type Episode = Story & {series:string,duration:number,draw:(c:CanvasRenderingContext2D,t:number)=>void}
export const EPISODE_MS=4000

function pack(series:string,stories:readonly Story[],draw:(c:CanvasRenderingContext2D,index:number,t:number)=>void,duration=EPISODE_MS):Episode[]{
  return stories.map((story,i)=>({...story,series,duration,draw:(c,t)=>draw(c,i,t)}))
}

const shows=[
  pack('Risk Management',factory,renderFactory),
  pack('Deep Space',cosmos,renderCosmos),
  pack('After Hours',grave,renderGrave),
  pack('Cheap Seats',bleachers,renderBleachers),
  pack('League Affairs',court,renderCourt),
  pack('Road Reels',transit,renderTransit),
  pack('Last Orders',diner,renderDiner),
  pack('House Rules',vegas,renderVegas),
  pack('Wild Kingdom',jungle,renderJungle),
  pack('High Treason',plunder,renderPlunder),
  pack('Prime Time',tabloid,renderTabloid),
]
// Interleave the production units. Seeing the same ruling several times in a
// row should still change the art direction and type of joke.
export const episodes=pack("Director's Cut",premieres,renderPremiere,8000)
episodes.push(...pack("Director's Cut",features,renderFeature,12000))
episodes.push(...pack("Director's Cut",matinee,renderMatinee,featureSeconds*1000))
episodes.push(...pack('Late Show',extraction,renderExtraction,extractionSeconds*1000))
episodes.push(...pack('Late Show',lateShow,renderLateShow,8000))
episodes.push(...pack('Lost Tapes',newsreel,renderNewsreel,10000).map(ep=>
  ep.sound==='motorcade'?{...ep,duration:14000}:ep))
episodes.push(...pack('Lost Tapes',nature,renderNature,10000).map(ep=>
  ep.sound==='migration'?{...ep,duration:16000}:ep))
episodes.push({series:'Lost Tapes',title:'FULL AUTOMATION',sound:'automation',cue:'death',duration:14000,draw:renderAutomation})
for(let i=0;i<Math.max(...shows.map(p=>p.length));i++){
  for(const group of shows)if(group[i])episodes.push(group[i])
}

// Existing clips open each cycle. Routine outcomes get quiet turns in
// between shorts. Separate counters never consume the game's random stream.
export function schedule(cue:Cue,visit:number){
  const choices=episodes.filter(e=>e.cue===cue)
  if(!choices.length)return
  if(cue==='suite')return choices[0]
  if(cue==='safe'||cue==='miss'||cue==='whiff'){
    if(visit%3!==0)return
    return choices[Math.floor(visit/3)%choices.length]
  }
  return choices[visit%(choices.length+1)-1]
}
