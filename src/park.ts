import * as T from 'three'
import type {Park} from './contracts'
export function createPark(low:boolean):Park{
 const scene=new T.Scene()
 scene.background=new T.Color(0x9fe5ff)
 scene.add(new T.Mesh(new T.BoxGeometry(64,.05,64),new T.MeshBasicMaterial({color:0x207654})))
 return {scene,update(frame){},dispose(){}}
}
