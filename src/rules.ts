import type {Inning, Play, Race} from './contracts'
export function fresh():Inning{return {runs:0,outs:0,strikes:0,deaths:[],batter:1,bases:[null,null,null],over:false}}
export function apply(s:Inning,p:Play):Inning{return {...s,outs:s.outs+1}}
export function resolve(r:Race):Play{return {...r,result:'safe'}}
