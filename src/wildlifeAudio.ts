import speech from './regime.mp3?inline'
import track from './balligator.mp3?inline'
import {setNarration} from './foley'

// Register the bundled voice in both browser entry points. Node can still
// run the simulation and playlist tests without an asset loader.
setNarration('migration',track)
setNarration('chopper',speech)
