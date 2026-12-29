import type {Challenge,ChallengeContext} from './challenges'

export type CampaignId='any-hit'|'standing-room'|'right-at-them'|'first-alive'|'team-player'|'three-weights'|'last-standing'

/** The Long Ninth: seven situations, each asking for a swing the one before it did not.
 * Pitches come from the live game, so the ball weight, the break and the fielder's aim are the ones players already know.
 * Every goal reads the bases or the play itself. Never use `runs`: homers keep adding fan bonuses after the ruling. */
export const CAMPAIGN:readonly (Challenge&{readonly id:CampaignId})[]=[
  {id:'any-hit',title:'Any Hit Will Do',brief:'Two outs, runner on third. Bring them home.',
    hint:'Third is guarded. Release late, for first.',seeds:[1006],shift:'left',
    start:{outs:2,bases:[null,null,1],batter:2}},
  {id:'standing-room',title:'Standing Room Only',brief:'Two on, two out. Load the bases.',
    hint:'Only a single leaves everyone aboard. Release late.',seeds:[1074],
    start:{outs:2,bases:[2,1,null],batter:3}},
  {id:'right-at-them',title:'Right at Them',brief:'The fielder is guarding second. Hit a double.',
    hint:'Release dead center. Square contact leaves nothing to throw at.',seeds:[1022],shift:'center',
    start:{outs:2}},
  {id:'first-alive',title:'First Base, Alive',brief:'The pitch is inside. Reach first, still breathing.',
    hint:'Skip the arrows. Tap on 1B for a quick swing.',seeds:[1110],
    start:{outs:2}},
  {id:'team-player',title:'Team Player',brief:'Bases loaded, inside pitch. Force in a run by dying.',
    hint:'Lock full power at the arrows. Do not let go.',seeds:[1030],
    start:{outs:2,bases:[3,2,1],batter:4}},
  {id:'three-weights',title:'Three Balls, Three Weights',brief:'8, 12, then 16 lb. Load the empty bases.',
    hint:'Three singles. Heavier balls arrive later, so wait.',seeds:[1047,1056,1019],
    start:{outs:1}},
  {id:'last-standing',title:'Last One Standing',brief:'Eight dead, three on base. Bring them all home.',
    hint:'A triple or a homer. Release early and live.',seeds:[1230],shift:'left',
    start:{outs:2,strikes:2,bases:[8,7,6],deaths:[1,2,3,4,5,6,7,8],batter:9}},
]

const loaded=(bases:readonly (number|null)[])=>bases.every(id=>id!==null)

export function campaignAchieved(id:CampaignId,{before,after,play:{result,base}}:ChallengeContext):boolean{
  const hit=result==='safe'||result==='clear'
  switch(id){
    case 'any-hit': return hit||result==='homer'
    case 'standing-room': case 'three-weights': return loaded(after.bases)
    case 'right-at-them': return hit&&base===2
    case 'first-alive': return hit&&base===1
    case 'team-player': return result==='death'&&loaded(before.bases)
    case 'last-standing': return result==='homer'||(hit&&base===3)
  }
}
