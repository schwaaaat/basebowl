import type {Decide} from './contracts'
export const decide:Decide = p=>({releaseTick:p.tick+30,velocity:{x:0,y:0,z:12}})
