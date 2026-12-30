import './title.css'
import {createScene,type Scene} from './gpu'
import {soundtrack} from './sound'
import {BUILD_VERSION} from '../version'
import {LEVELS} from '../contracts'
import {screeningRoom,signal as channel,type PadKey} from '../screening'

const clamp=(x:number)=>Math.max(0,Math.min(x,1))
function ease(t:number){const x=clamp(t);return x*x*(3-2*x)}
function read(key:string,fallback=''){
 try{return localStorage.getItem('dbl.'+key)??fallback}catch{return fallback}
}
function save(key:string,value:string){
 try{localStorage.setItem('dbl.'+key,value)}catch{}
}

const pins=Array.from({length:10},(_,i)=>`<svg aria-hidden="true" viewBox="0 0 40 100">
 <defs><linearGradient id="porcelain${i}"><stop stop-color="#79553b"/><stop offset=".32" stop-color="#fffde8"/><stop offset=".6" stop-color="#ffeac4"/><stop offset="1" stop-color="#845f4a"/></linearGradient></defs>
 <path fill="url(#porcelain${i})" d="M9 98C-11 65 15 55 13 33C13 24 3 1 20 1S27 24 27 33C25 55 51 65 31 98Z"/>
 <path fill="#dd3021" d="M12 24H28V29H12ZM13 32H27V37H13Z"/></svg>`).join('')

export function mount(root:HTMLElement){
 root.id='title'
 root.innerHTML=`<img hidden id="still" alt=""><canvas aria-hidden="true"></canvas><div id="burst"></div><div id="shade"></div>
 <div id="title-board" hidden>
   <h1 id="brand"><span id="league"><b>★</b> Dead Ball League <b>★</b></span><img src="./brand/basebowl.svg" alt="Basebowl"></h1>
   <div id="choices" hidden><button id="play">Play</button>
     <button id="play-game">Full Game</button>
     <div id="side-games"><button id="play-pitch">Pitch Mode</button><button id="play-rush">Rack Rush</button></div>
     <button id="how">How to Play</button><button id="options">Settings</button><button id="tv" hidden>Channel 07</button></div>
   <section id="title-panel" hidden>
    <div id="rules"><h2>How to play</h2>
     <p>Tap Pitch. Hold Swing at the arrows for power. Release on a plate band to aim. Two taps work too.</p>
     <p>In Pitch Mode, swipe up the lane. Bend your swipe to add spin.</p>
     <p>In a Full Game you pitch the top of each inning and bat the bottom.</p>
     <p>Rack Rush gives you ten pitches. Reach the called base to build a multiplier. Find Practice and Challenges under Game modes in the park.</p>
     <p>Bat the ball into a rack. Knock down all ten or beat the defense to the last pin.</p>
     <p>A pitch that hits you is fatal.</p></div>
    <div id="settings"><h2>Settings</h2>
     <label>Volume <input type="range" id="volume" aria-label="Volume"></label>
     <label>Mute <input type="checkbox" id="mute"></label>
     <label>Quality <select id="quality"><option>Low</option><option>Medium</option><option>High</option></select></label>
     <label>Toughest pitcher <select id="cap">${LEVELS.map((name,i)=>`<option value="${i}">${name}</option>`).join('')}</select></label>
     <button id="watch" hidden>Replay intro</button></div>
    <button id="back">Back</button>
   </section>
 </div>
 <small hidden>Hit by pitch is fatal.</small><span hidden id="build-ver">${BUILD_VERSION}</span><button hidden id="skip">Skip intro ›</button>
 <div id="load" role="progressbar" aria-label="Loading Basebowl"><div id="rack">${pins}</div><span>LOADING</span></div>`
 const get=<T extends HTMLElement=HTMLElement>(s:string)=>root.querySelector<T>(s)!
 const canvas=get<HTMLCanvasElement>('canvas'), still=get<HTMLImageElement>('#still')
 const load=get('#load'), rack=get('#rack'), burst=get('#burst'), board=get('#title-board'), brand=get('#brand')
 const choices=get('#choices'),panel=get('#title-panel'),skip=get('#skip'),shade=get('#shade')
 const vol=get<HTMLInputElement>('#volume'),mute=get<HTMLInputElement>('#mute'),quality=get<HTMLSelectElement>('#quality')
 const cap=get<HTMLSelectElement>('#cap')
 const audio=soundtrack(), events=new AbortController(), signal=events.signal
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let state:'loading'|'intro'|'menu'|'play'|'dead'='loading'
 let scene:Scene|undefined, play=()=>{}, skipRequested=false
 let time=0, t=0, last=0, raf=0, stir=0, speed=0, scale=1, average=16, count=0
 let lightX=0,lightY=0,targetX=0,targetY=0
 let previous=get('#play')
 vol.value=read('volume','80')
 mute.checked=read('mute')==='1'
 quality.value=read('quality','High')
 cap.value=read('pitcherCap','4')
 if(!cap.value)cap.value='4'
 function settings(){
   save('volume',vol.value);save('mute',String(+mute.checked));save('quality',quality.value);save('pitcherCap',cap.value)
   audio.volume(mute.checked?0:+vol.value/100)
   scale=Math.min(devicePixelRatio,[.64,.82,1.35][quality.selectedIndex])
 }
 settings()
 function setProgress(fraction:number){
   const percent=Math.floor(clamp(fraction)*100)
   load.setAttribute('aria-valuenow',String(percent))
   get('#load span').textContent='LOADING   '+percent+'%'
   Array.from(rack.children).forEach((el,i)=>el.classList.toggle('lit',percent>=(i+1)*10))
 }
 function showMenu(){
   if(state==='dead'||state==='play')return
   if(state==='loading'&&!scene&&still.hidden){skipRequested=true;return}
   save('seen','1')
   state='menu';t=0
   load.hidden=skip.hidden=true
   board.style.transform=choices.style.opacity=''
   board.inert=false;brand.hidden=false
   panel.hidden=true
   get('#watch').hidden=!scene||reduced.matches
   board.hidden=choices.hidden=get('small').hidden=get('#build-ver').hidden=false
   brand.style.opacity='1';brand.style.transform=''
   canvas.style.opacity=shade.style.opacity='1'
   burst.hidden=true
   get('#tv').hidden=channel()!=='on'
   audio.rumble(0)
 }
 function intro(){
   state='intro';last=t=time=0
   board.hidden=panel.hidden=load.hidden=get('small').hidden=get('#build-ver').hidden=true
   shade.style.opacity=canvas.style.opacity='0'
   choices.style.opacity='0'
   choices.hidden=brand.hidden=skip.hidden=false
   board.inert=true
   if(!burst.children.length)burst.append(...Array.from(rack.children))
   burst.hidden=true
 }
 function fallback(){
   if(signal.aborted)return
   scene?.destroy();scene=undefined
   still.src='./brand/still.webp'
   still.hidden=false;canvas.hidden=true
   if(state!=='play')showMenu()
 }
 function destroy(){
   if(signal.aborted)return
   state='dead';events.abort();cancelAnimationFrame(raf)
   audio.destroy();scene?.destroy();root.remove()
 }
 function start(mode:'bat'|'pitch'|'rush'|'game'='bat'){
   if(state!=='menu')return
   document.body.dataset.playMode=mode
   state='play';t=0
   board.hidden=get('small').hidden=get('#build-ver').hidden=true
   shade.style.opacity='0'
 }
 function close(){
   panel.hidden=true;choices.hidden=brand.hidden=false;previous.focus()
 }
 function open(button:HTMLElement){
   previous=button
   choices.hidden=brand.hidden=true;panel.hidden=false
   get('#rules').hidden=button.id!=='how'
   get('#settings').hidden=button.id==='how'
   ;(button.id==='how'?get('#back'):vol).focus()
 }
 function interact(){
   audio.unlock()
   if(state==='loading')return false
   if(state==='intro'){showMenu();return true}
   return false
 }
 window.addEventListener('pointerdown',interact,{signal})
 window.addEventListener('keydown',e=>{
   if(room.isOpen())return
   if(interact()){e.preventDefault();return}
   if(state!=='menu')return
   if(e.key==='Escape'&&!panel.hidden)close()
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){
     if(document.activeElement===quality||document.activeElement===cap)return
     e.preventDefault();move(e.key==='ArrowDown'?1:-1)
   }
   if((e.key==='Enter'||e.key===' ')&&!root.contains(document.activeElement)){
     e.preventDefault();start()
   }
 },{signal})
 root.addEventListener('click',e=>{
   if(interact()||state!=='menu')return
   const el=e.target as HTMLElement
   if(el.id==='play')start()
   if(el.id==='play-pitch')start('pitch')
   if(el.id==='play-rush')start('rush')
   if(el.id==='play-game')start('game')
   if(el.id==='watch')intro()
   if(el.id==='tv')room.open()
   if(el.id==='back')close()
   if(el.id==='options'||el.id==='how')open(el)
 },{signal})
 root.addEventListener('input',()=>{settings();audio.tick()},{signal})
 function focus(e:Event){
   if((e.target as HTMLElement).matches('button,input,select')){speed=1;audio.tick()}
 }
 root.addEventListener('focusin',focus,{signal})
 root.addEventListener('pointerover',focus,{signal})
 window.addEventListener('pointermove',e=>{
   targetX=(e.clientX/innerWidth-.5)*.4;targetY=(.5-e.clientY/innerHeight)*.4
 },{signal})
 function move(delta:number){
   const list=Array.from(root.querySelectorAll<HTMLElement>('button,input,select')).filter(el=>el.offsetWidth)
   const i=list.indexOf(document.activeElement as HTMLElement)
   list[(i<0?0:(i+delta+list.length)%list.length)]?.focus()
 }
 const room=screeningRoom(open=>{
   audio.pause(open||document.hidden)
   last=0
   if(!open)get('#tv').hidden=channel()!=='on'
 })
 let held=''
 function gamepad(){
   const pad=navigator.getGamepads?.().find(Boolean)
   if(!pad)return
   const down=(i:number)=>pad.buttons[i]?.pressed
   const key=down(0)?'a':down(1)?'b':down(12)||pad.axes[1]<-.6?'up':down(13)||pad.axes[1]>.6?'down':
    down(14)||pad.axes[0]<-.6?'left':down(15)||pad.axes[0]>.6?'right':''
   if(key===held)return
   held=key
   if(key&&room.isOpen()){room.pad(key as PadKey);return}
   if(!key||interact()||state!=='menu')return
   const active=document.activeElement as HTMLElement
   if(key==='a'){
     if(active===quality)quality.selectedIndex=(quality.selectedIndex+1)%3
     else if(active===cap)cap.selectedIndex=(cap.selectedIndex+1)%5
     else if(active===vol)move(1)
     else (root.contains(active)?active:get('#play')).click()
   }
   if(key==='b'&&!panel.hidden)close()
   if(key==='up'||key==='down')move(key==='up'?-1:1)
   if(key==='left'||key==='right'){
     const step=key==='left'?-1:1
     if(active===quality)quality.selectedIndex=(quality.selectedIndex+step+3)%3
     if(active===cap)cap.selectedIndex=(cap.selectedIndex+step+5)%5
     if(active===vol)vol.value=String(+vol.value+step*10)
   }
   settings()
 }

 function fly(age:number,w:number,h:number){
   burst.hidden=age<0||age>1.84
   if(burst.hidden)return
   Array.from(burst.children).forEach((node,i)=>{
     const pin=node as SVGElement
     const size=Math.min(w,h)*(.21+.05*(i%3))
     const x=w*.5+(i%2?1:-1)*(.05+age*(.45+.15*(i%5)))*w
     const y=h*(.65-age*(.85+(i*3%7)*.18)+age*age*1.07)
     pin.style.height=size+'px'
     pin.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%) rotate('+(i-5)*age*180+'deg)'
   })
 }
 function render(dt:number){
   const w=root.clientWidth,h=root.clientHeight,portrait=w<=h
   const intro=state==='intro',leaving=state==='play'
   const old=t
   t+=dt
   const freeze=intro&&t>=3.19&&t<3.52
   if(!freeze&&!reduced.matches)time+=dt
   const settle=intro?ease((t-4.96)/1.04):1
   const approach=intro?Math.pow(clamp(t/3.19),3):1
   const zoom=leaving?Math.pow(clamp(t/.62),3):0
   const target=portrait?.5:.73
   const cx=.5+(target-.5)*settle*(1-zoom)
   const radius=portrait?Math.min(.263,w/h*.437):Math.min(.39,w/h*.246)
   const r=.036+(radius-.036)*approach+zoom*1.1
   const cy=.359+.41*r+(portrait?.23:0)*settle-zoom*.28
   if(intro){
     canvas.style.opacity=String(ease(t/1.85))
     shade.style.opacity=String(settle)
     fly(t-3.52,w,h)
     audio.rumble(t<3.19?.13+.78*approach:0)
     if(old<3.19&&t>=3.19)audio.thock()
     if(old<3.52&&t>=3.52)audio.pins()
     if(old<4.45&&t>=4.45)audio.thock()
     if(t>4.21){
       board.hidden=false
       // Interpolate from the centered reveal to the measured responsive menu.
       const width=board.offsetWidth
       const anchor=portrait?'translateX(-50%)':'translateY(-50%)'
       const dx=portrait?0:w*.5-board.offsetLeft-width*.5
       const dy=h*.5-board.offsetTop+(portrait?0:board.offsetHeight*.5)-brand.offsetHeight*.5
       const size=Math.min(w*.75,h*1.18)/width
       board.style.transformOrigin='50% '+brand.offsetHeight*.5+'px'
       board.style.transform=anchor+' translate('+dx*(1-settle)+'px,'+dy*(1-settle)+'px) scale('+(1+(size-1)*(1-settle))+')'
       choices.style.opacity=String(ease((settle-.64)/.36))
       const impact=ease((t-4.21)/.24)
       brand.style.opacity=String(impact)
       brand.style.transform='rotate(-5deg) scale('+(1+2*(1-impact))+')'
     }
     if(t>=6)showMenu()
   }
   if(leaving){
     audio.rumble(zoom*.7)
     if(t>=.62||reduced.matches||!scene){
       audio.rumble(0);root.style.background='black';canvas.hidden=still.hidden=true
       if(t>=(reduced.matches||!scene? .28:.9)){destroy();play()}
       return
     }
   }
   if(!scene||freeze&&old>=3.19)return
   if(!reduced.matches){
     lightX+=(targetX-lightX)*dt*4;lightY+=(targetY-lightY)*dt*4
     stir+=speed*dt*.48;speed*=Math.exp(-dt*3)
   }
   if(state==='menu'&&dt>0){
     average+=.08*(dt*1000-average)
     if(++count%40===0){
       const max=Math.min(devicePixelRatio,[.64,.82,1.35][quality.selectedIndex])
       scale=Math.min(max,Math.max(.45,scale*(average>19?.87:average<17.3?1.06:1)))
     }
   }
   const roll=(approach-1)*10+.085*Math.sin(time*.38)+zoom*1.75
   scene.draw([time,intro?t:0,lightX,lightY,stir,quality.selectedIndex,cx,cy,r,roll],scale)
 }
 function tick(now:number){
   raf=0
   if(document.hidden||signal.aborted)return
   const dt=last?Math.min(.1,(now-last)/1000):0
   last=now
   gamepad()
   if(state!=='loading'&&!room.isOpen())render(dt)
   if(!signal.aborted)raf=requestAnimationFrame(tick)
 }
 document.addEventListener('visibilitychange',()=>{
   last=0;audio.pause(document.hidden||room.isOpen())
   if(!document.hidden&&!raf)raf=requestAnimationFrame(tick)
 },{signal})
 reduced.addEventListener('change',()=>{
   get('#watch').hidden=!scene||reduced.matches
   if(state==='intro')showMenu()
 },{signal})
 setProgress(0)
 raf=requestAnimationFrame(tick)
 async function boot(){
   try{
     const gpu=await createScene(canvas,setProgress,fallback)
     if(signal.aborted){gpu.destroy();return}
     scene=gpu
     await get<HTMLImageElement>('#brand img').decode()
     if(signal.aborted)return
     setProgress(1)
     if(read('seen')||reduced.matches||skipRequested)showMenu()
     else intro()
   }catch(error){
     if(navigator.gpu)console.info('Static title',error)
     fallback()
   }
 }
 void boot()
 return {setProgress,showMenu,onPlay(callback:()=>void){play=callback},destroy}
}
