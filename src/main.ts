import {createSimulation,initEngine} from './engine'
import {decide} from './defense'
import {resolve} from './rules'
async function start(){
 await initEngine()
 const s=createSimulation(42,{decide,resolve})
 document.querySelector('main')!.textContent='Dead Ball League • '+s.frame.pins.length+' pins'
 s.dispose()
}
void start()
