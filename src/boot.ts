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
if(new URLSearchParams(location.search).has('seed')){
  title.remove()
  play()
}else mount(title).onPlay(play)
