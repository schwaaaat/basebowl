import {signal,tuneIn} from './channelLock'

export {signal,tuneIn}
export type PadKey='a'|'b'|'up'|'down'|'left'|'right'|'prev'|'next'
export type ScreeningRoom={open:()=>void,close:()=>void,isOpen:()=>boolean,pad:(key:PadKey)=>void}

const INSET=['top','right','bottom','left'].map(side=>'env(safe-area-inset-'+side+')').join(' ')

/** The room is its own page in a frame, so its keys, sound and drawing never reach the game behind it. */
export function screeningRoom(changed:(open:boolean)=>void):ScreeningRoom{
  let box:HTMLDialogElement|undefined, frame:HTMLIFrameElement|undefined
  let ready=false, slow=0, entry=false

  function hear(e:MessageEvent){
    if(!frame||e.source!==frame.contentWindow)return
    const word=e.data?.channel07
    if(word==='ready'){
      ready=true
      clearTimeout(slow)
      frame.style.visibility='visible'
      frame.focus()
    }
    if(word==='close')close()
    if(word==='on')tuneIn('on')
  }
  // Phones leave with the Back button. It should leave the room, not the game.
  function back(){entry=false;close()}
  function close(){box?.close()}
  function done(){
    clearTimeout(slow)
    window.removeEventListener('message',hear)
    window.removeEventListener('popstate',back)
    box?.remove()
    box=frame=undefined
    ready=false
    if(entry&&history.state?.channel07)history.back()
    entry=false
    changed(false)
  }
  function open(){
    if(box)return
    tuneIn('found')
    box=document.createElement('dialog')
    box.id='screening'
    box.setAttribute('aria-label','Channel 07')
    box.style.cssText='position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;border:0;border-radius:0;overflow:hidden;background:#091213;color:#fff2cf;box-shadow:none;padding:'+INSET
    const room=document.createElement('div')
    room.style.cssText='position:relative;width:100%;height:100%;display:grid;place-content:center;justify-items:center;gap:16px;text-align:center'
    const note=document.createElement('p')
    note.tabIndex=-1
    note.autofocus=true
    note.style.cssText='margin:0 24px;outline:0;font:700 20px "Barlow Condensed",sans-serif'
    note.textContent='The set is warming up.'
    const out=document.createElement('button')
    out.type='button'
    out.textContent='Close'
    out.style.cssText='min-height:44px;min-width:110px;border:0;border-radius:5px;background:#ffbe3c;color:#091213;font:700 20px "Barlow Condensed",sans-serif;cursor:pointer'
    out.onclick=close
    frame=document.createElement('iframe')
    frame.title='Channel 07 screening room'
    frame.allow='fullscreen; autoplay'
    frame.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:0;visibility:hidden;background:#091213'
    frame.src='./channel.html#'+signal()
    room.append(note,out,frame)
    box.append(room)
    box.addEventListener('close',done)
    window.addEventListener('message',hear)
    window.addEventListener('popstate',back)
    document.body.append(box)
    box.showModal()
    slow=window.setTimeout(()=>{note.textContent='Channel 07 is off the air. Close the set and try again.'},9000)
    try{history.pushState({channel07:true},'');entry=true}catch{}
    changed(true)
  }
  return {
    open,close,
    isOpen:()=>!!box,
    pad(key){
      if(ready)frame?.contentWindow?.postMessage({channel07:'pad',key},'*')
      else if(key==='b')close()
    },
  }
}
