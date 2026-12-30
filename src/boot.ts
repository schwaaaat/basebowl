import {mount} from './title'

function play(){
  const note=document.querySelector<HTMLElement>('#park-load-note')
  const retry=document.querySelector<HTMLButtonElement>('#park-retry')
  if(retry)retry.hidden=true
  if(note)note.textContent='Loading stadium & physics…'
  if(import.meta.env.DEV){
    void import('./main')
  }else{
    const script=document.createElement('script')
    script.src='./game.js'
    script.onerror=()=>{
      if(note)note.textContent='Could not load park. Check connection and retry.'
      if(retry){retry.hidden=false;retry.onclick=()=>{script.remove();play()}}
    }
    document.head.append(script)
  }
}
const title=document.querySelector<HTMLElement>('#title')!
const bootParams=new URLSearchParams(location.search)
if(bootParams.has('seed')||bootParams.has('daily')||bootParams.has('mode')){
  title.remove()
  play()
}else mount(title).onPlay(play)
