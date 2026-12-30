// Channel 07 is struck off the air until somebody stands the right pins.
export type Signal='off'|'found'|'on'
const KEY='dbl.channel07'
let kept:Signal='off'

const valid=(v:unknown):v is Signal=>v==='on'||v==='found'||v==='off'
export function signal():Signal{
  try{
    const v=localStorage.getItem(KEY)
    if(valid(v))return v
  }catch{}
  return kept
}
/** Service only ever improves. A late "found" must not switch the channel off again. */
export function tuneIn(next:'found'|'on'){
  if(signal()==='on')return
  kept=next
  try{localStorage.setItem(KEY,next)}catch{}
}
export const asSignal=(text:string):Signal|undefined=>valid(text)?text:undefined

export type Clue={title:string,text:string,hint:string,pins:readonly number[]}
export const CLUES:readonly Clue[]=[
  {title:'The Divorce',
   text:'Two pins. They took opposite corners of the back row and are not speaking.',
   hint:'The back row reads 7, 8, 9, 10. You want both ends of it.',pins:[7,10]},
  {title:'The Lawyers',
   text:'The same two pins. Each has now retained the pin on its end of the next row.',
   hint:'Keep the last two. The next row reads 4, 5, 6. Add both ends of that.',pins:[4,6,7,10]},
  {title:'The Settlement',
   text:'One pin kept everything. Its number is on the front of the set.',
   hint:'Read the badge under the picture. Drop the zero.',pins:[7]},
]
/** How many of the ten pins are as described. Ten is a picture. */
export function agreeing(standing:ReadonlySet<number>,clue:Clue){
  let n=0
  for(let pin=1;pin<=10;pin++)if(standing.has(pin)===clue.pins.includes(pin))n++
  return n
}
