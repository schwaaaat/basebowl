import flock from './flock.mp3?inline'
import smile from './smile.mp3?inline'
import toss from './toss.mp3?inline'
import heads from './heads.mp3?inline'
import again from './again.mp3?inline'
import customs from './customs.mp3?inline'
import mission from './mission.mp3?inline'
import wait from './wait.mp3?inline'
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
setNarration('flock',flock)
setNarration('smile',smile)
setNarration('toss',toss)
setNarration('heads',heads)
setNarration('again',again)
setNarration('customs',customs)
setNarration('mission',mission)
setNarration('wait',wait)
