import vault from './vault.mp3?inline'
import strike from './strike-call.mp3?inline'
import call from './ackbowl.mp3?inline'
import phone from './phone.webp?inline'
import {phoneScreen} from './features'
import speech from './regime.mp3?inline'
import track from './balligator.mp3?inline'
import {setNarration} from './foley'

// Register the bundled voice in both browser entry points. Node can still
// run the simulation and playlist tests without an asset loader.
setNarration('migration',track)
setNarration('chopper',speech)
setNarration('vault',vault)
setNarration('vest',call)
setNarration('strike',strike)
const image=new Image()
image.onload=()=>phoneScreen(image)
image.src=phone
