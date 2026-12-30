import {test as base,expect,type Browser,type Page} from '@playwright/test'
import {pathToFileURL} from 'node:url'

// Run `npm run build` first: these drive the real offline file with a hand-cranked clock.
const file=pathToFileURL('dist/index.html').href
declare global { interface Window { framesBy:(ms:number)=>void } }

// Every page opened through `watch` must finish without a page or console error.
const test=base.extend<{watch:(page:Page)=>void}>({
  watch:async({},use)=>{
    const errors:string[]=[]
    await use(page=>{
      page.on('pageerror',e=>errors.push(e.message))
      page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    })
    expect(errors).toEqual([])
  }
})
test.describe.configure({mode:'parallel'})

/** `flat` uses the Canvas fallback, which is much quicker when only rules and HUD matter. */
async function open(page:Page,seed:number,flat=false){
  await page.addInitScript(flat=>{
    if(flat){
      const get=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,type:string,...args:unknown[]){
        return type==='webgl2'?null:Reflect.apply(get,this,[type,...args])
      } as typeof get
    }
    let now=0, callbacks:FrameRequestCallback[]=[]
    performance.now=()=>now
    // This clock shows every tick the moment it happens, so there is no picture delay to forgive.
    try{localStorage.setItem('dbl.lag','0')}catch{}
    window.requestAnimationFrame=cb=>callbacks.push(cb)
    window.framesBy=ms=>{
      while(ms>0){
        const step=Math.min(ms,80)
        ms-=step;now+=step
        const pending=callbacks;callbacks=[]
        for(const cb of pending)cb(now)
      }
    }
  },flat)
  await page.goto(file+'?seed='+seed)
  await expect(page.locator('#swing')).toBeEnabled()
  await advance(page,32)
}
const advance=(page:Page,ms:number)=>page.evaluate(v=>window.framesBy(v),ms)
const atTick=(t:number)=>1000*(Math.min(t,130)/174+Math.max(0,t-130)/50.4)
const mode=(page:Page,value:string)=>expect(page.locator('#game')).toHaveAttribute('data-mode',value)
const texts=(page:Page,ids:string[])=>page.evaluate(ids=>ids.map(id=>document.querySelector(id)!.textContent),ids)

async function swing(page:Page,tick:number){
  const vp=page.viewportSize()??{width:1280,height:800}
  await page.mouse.move(vp.width/2,vp.height/2)
  await page.mouse.down()
  await advance(page,atTick(tick-.5))
  await page.mouse.up()
}
async function finish(page:Page){
  await page.evaluate(()=>{
    const game=document.querySelector<HTMLElement>('#game')!
    for(let n=0;n<600 && game.dataset.mode!=='result';n++)window.framesBy(40)
  })
  await mode(page,'result')
  // Wait out any close-play photo-finish cutaway and the brief stray-tap guard.
  await page.evaluate(()=>{
    const review=document.querySelector<HTMLElement>('#finish-review')
    window.framesBy(800)
    for(let n=0;n<80 && review && !review.hidden;n++)window.framesBy(40)
  })
}
async function play(page:Page,tick:number){
  await swing(page,tick)
  await finish(page)
  return page.locator('#headline').innerText()
}
/** Stop on an exact flight tick of a single, read back from the race bar. Its full width is 408 ticks from contact. */
const flightTick=(page:Page,contact:number,tick:number)=>page.evaluate(([contact,tick])=>{
  const bar=document.querySelector<HTMLElement>('#race i')!
  const live=document.querySelector<HTMLElement>('#live')!
  let at=0
  for(let n=0;n<4000 && at<tick;n++){
    window.framesBy(4)
    if(!live.hidden)at=Math.round(contact+parseFloat(bar.style.width)*4.08)
  }
  return at
},[contact,tick])

for(const {name,seed,release,press,cue,style,before,after} of [
  {name:'a perfect dive turns an out into a safe single',seed:13,release:197,press:551,cue:'Clutch dive!',style:'good',before:/^Bowled out$/i,after:/^Safe!$/i},
  {name:'diving one tick early throws away a safe single',seed:6,release:196,press:549,cue:'Early dive!',style:'early',before:/^Safe!$/i,after:/^Bowled out$/i},
])test(name,async({page,watch})=>{
  watch(page)
  await open(page,seed,true)
  expect(await play(page,release)).toMatch(before)
  await page.reload()
  await expect(page.locator('#swing')).toBeEnabled()
  await advance(page,32)
  await swing(page,release)
  // A press on the tick before is what the engine sees as a dive on `press`.
  expect(await flightTick(page,release,press-1)).toBe(press-1)
  await page.keyboard.press('Space')
  await advance(page,40)
  await expect(page.locator('#dive-cue')).toBeVisible()
  await expect(page.locator('#dive-cue')).toHaveText(cue)
  await expect(page.locator('#dive-cue')).toHaveClass(style)
  await finish(page)
  await expect(page.locator('#headline')).toHaveText(after)
  await expect(page.locator('#coaching')).toContainText(style==='good'?'Clutch dive':'Early dive')
  await expect(page.locator('#outs')).toHaveAttribute('aria-label',style==='good'?'0':'1')
})

const card=['#runs','#best','#batter','#lost','#streak','#headline','#ruling','#coaching','#box']
async function scores(page:Page){
  return [...await texts(page,card),
    ...await page.evaluate(()=>['#outs','#strikes'].map(id=>document.querySelector(id)!.getAttribute('aria-label'))),
    await page.evaluate(()=>[...document.querySelectorAll('#bases i')].map(i=>i.className).join())]
}
async function replayWith(page:Page,start:()=>Promise<void>){
  const before=await scores(page)
  await start()
  await mode(page,'pitch')
  await expect(page.locator('#replay-tag')).toBeVisible()
  await expect(page.locator('#swing')).toContainText('Instant replay')
  await finish(page)
  await expect(page.locator('#replay-tag')).toBeHidden()
  expect(await scores(page)).toEqual(before)
}

test('instant replay by key and button never counts a play twice, mid-inning or after it',async({page,watch})=>{
  watch(page)
  await open(page,1)
  expect(await play(page,162)).toMatch(/ALL TEN/i)
  expect(await play(page,199)).toMatch(/SAFE! \+1/i)
  await expect(page.locator('#runs')).toHaveText('1')
  await expect(page.locator('#best')).toHaveText('1')
  await replayWith(page,()=>page.keyboard.press('KeyR'))
  await replayWith(page,()=>page.locator('#replay').click())
  // Three early swings make an out. This early, an inside pitch is only another whiff.
  for(let n=0;n<14 && !await page.locator('#box').isVisible();n++)await play(page,80)
  await expect(page.locator('#headline')).toContainText(/Inning over/i)
  await expect(page.locator('#outs')).toHaveAttribute('aria-label','3')
  await expect(page.locator('#box')).toContainText(/Hits 2/i)
  await replayWith(page,()=>page.keyboard.press('KeyR'))
  await expect(page.locator('#box')).toBeVisible()
  await expect(page.locator('#swing')).toContainText('New inning')
})

test('enter during a replay drops it and starts exactly one live pitch while space only exits replay',async({page,watch})=>{
  watch(page)
  await open(page,1)
  await play(page,162)
  const before=await scores(page)
  for(const ms of [300,3600]){
    await page.keyboard.press('KeyR')
    await advance(page,ms)
    await expect(page.locator('#replay-tag')).toBeVisible()
    await mode(page,ms===300?'pitch':'flight')
    if(ms===300){await finish(page);expect(await scores(page)).toEqual(before)}
  }
  await page.keyboard.press('Space')
  await mode(page,'result')
  await expect(page.locator('#replay-tag')).toBeHidden()
  await expect(page.locator('#game')).toHaveAttribute('data-seed','1')
  await page.keyboard.press('KeyR')
  await advance(page,300)
  await page.keyboard.press('Enter')
  await mode(page,'pitch')
  await expect(page.locator('#game')).toHaveAttribute('data-seed','2')
  await expect(page.locator('#replay-tag')).toBeHidden()
  await expect(page.locator('#swing')).toContainText(/Hold at arrows/i)
  await expect(page.locator('#runs')).toHaveText('0')
  await page.keyboard.press('Escape')
  await finish(page)
  await expect(page.locator('#game')).toHaveAttribute('data-seed','2')
  await expect(page.locator('#strikes')).toHaveAttribute('aria-label','1')
})

test('help closes by backdrop, Esc and button without touching the game, and M toggles sound',async({page,watch})=>{
  watch(page)
  await open(page,1,true)
  const dialog=page.locator('dialog')
  for(const close of [()=>page.mouse.click(8,400),()=>page.keyboard.press('Escape'),()=>page.locator('#resume').click()]){
    await page.locator('#help').click()
    await expect(dialog).toBeVisible()
    await page.locator('#how-title').click()
    await expect(dialog).toBeVisible()
    await page.keyboard.press('KeyM')
    await expect(page.locator('#sound')).toHaveAttribute('aria-pressed','false')
    await close()
    await expect(dialog).toBeHidden()
    await advance(page,200)
    await mode(page,'ready')
  }
  const sound=page.locator('#sound')
  for(const muted of ['true','false','true']){
    await page.keyboard.press('KeyM')
    await expect(sound).toHaveAttribute('aria-pressed',muted)
    await expect(sound).toHaveAttribute('aria-label',muted==='true'?'Enable sound':'Mute sound')
  }
  await page.reload()
  await expect(sound).toHaveAttribute('aria-pressed','true')
  // Help pauses a pitch in progress, and the pitch survives it.
  await expect(page.locator('#swing')).toBeEnabled()
  await page.keyboard.press('Enter')
  await advance(page,300)
  const needle=()=>page.locator('#needle').getAttribute('style')
  await page.locator('#help').click()
  const paused=await needle()
  await advance(page,2000)
  expect(await needle()).toBe(paused)
  await page.keyboard.press('Escape')
  await advance(page,200)
  await mode(page,'pitch')
  expect(await needle()).not.toBe(paused)
})

type Box={left:number,top:number,right:number,bottom:number}
const boxes=(page:Page)=>page.evaluate(()=>{
  const found:Record<string,Box>={}
  for(const id of ['#board','#panel','#verdict','#swing','#live','#bail','#replay','nav']){
    // The verdict slides in. Measure where it comes to rest.
    const el=document.querySelector(id)!
    for(const a of el.getAnimations({subtree:true}))a.finish()
    const {left,top,right,bottom}=el.getBoundingClientRect()
    if(right>left && bottom>top)found[id]={left,top,right,bottom}
  }
  return found
})
const overlap=(a:Box,b:Box)=>a.left<b.right-.5 && b.left<a.right-.5 && a.top<b.bottom-.5 && b.top<a.bottom-.5

async function layout(browser:Browser,watch:(page:Page)=>void,width:number,height:number,touch:boolean){
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
  watch(page)
  await open(page,1)
  let idleSwing:Box|undefined
  async function check(label:string,...expected:string[]){
    const found=await boxes(page)
    for(const id of ['#board',...expected])expect(found[id],`${label}: ${id} is shown`).toBeTruthy()
    for(const [id,b] of Object.entries(found)){
      expect(b.left>=0 && b.top>=0 && b.right<=width+.5 && b.bottom<=height+.5,`${label}: ${id} ${JSON.stringify(b)} is on screen`).toBe(true)
    }
    const apart=(a:string,b:string)=>{
      if(found[a] && found[b])expect(overlap(found[a],found[b]),`${label}: ${a} is clear of ${b}`).toBe(false)
    }
    for(const id of ['#board','#live','#bail','#replay','#verdict','nav'])apart(id,'#swing')
    for(const id of ['#panel','#live','nav'])apart('#board',id)
    apart('#live','nav');apart('#bail','#panel')
    // The panel steps aside in flight, so also hold the race card against where the button returns.
    if(found['#swing'])idleSwing=found['#swing']
    else expect(overlap(found['#live'],idleSwing!),`${label}: #live is clear of the resting #swing`).toBe(false)
    expect(await page.evaluate(()=>[document.documentElement.scrollWidth<=innerWidth,document.documentElement.scrollHeight<=innerHeight])).toEqual([true,true])
  }
  await check('ready','#panel','#swing')
  await page.mouse.move(width/2,height/2)
  await page.mouse.down()
  await advance(page,atTick(100))
  await check('pitch','#panel','#swing','#bail')
  await advance(page,atTick(177.5)-atTick(100))
  await page.mouse.up()
  await advance(page,2200)
  await mode(page,'flight')
  await check('race','#live')
  await finish(page)
  await check('result','#panel','#swing','#verdict','#replay')
  for(let n=0;n<14 && !await page.locator('#box').isVisible();n++)await play(page,80)
  await expect(page.locator('#box')).toBeVisible()
  await check('inning over','#panel','#swing','#verdict')
  await page.close()
}
for(const [name,width,height,touch] of [['desktop',1280,800,false],['phone portrait',390,844,true],['phone landscape',844,390,true]] as const){
  test(`${name} ${width}×${height} keeps every control on screen and apart`,({browser,watch})=>layout(browser,watch,width,height,touch))
}
