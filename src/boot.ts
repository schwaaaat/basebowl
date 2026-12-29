import {mount} from './title'

function play(){
  if(import.meta.env.DEV){
    void import('./main')
  }else{
    const script=document.createElement('script')
    script.src='./game.js'
    document.head.append(script)
  }
}
const title=document.querySelector<HTMLElement>('#title')!
const bootParams=new URLSearchParams(location.search)
if(bootParams.has('seed')||bootParams.has('daily')||bootParams.has('mode')){
  title.remove()
  play()
}else mount(title).onPlay(play)
