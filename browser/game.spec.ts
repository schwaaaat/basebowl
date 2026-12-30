import {test,expect,type Page} from '@playwright/test'
import {pathToFileURL} from 'node:url'

const url=pathToFileURL('dist/index.html').href+'?seed=1'
const errors:string[]=[]
declare global { interface Window { framesBy:(ms:number)=>void } }

async function open(page:Page, fallback=false,seed=1){
  errors.length=0
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.addInitScript((flat)=>{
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
  },fallback)
  await page.goto(url.replace(/seed=1$/,'seed='+seed))
  await expect(page.locator('#swing')).toBeEnabled()
  await advance(page,32)
}
const advance=(page:Page,ms:number)=>page.evaluate(v=>window.framesBy(v),ms)
const atTick=(t:number)=>1000*(Math.min(t,130)/174+Math.max(0,t-130)/50.4)
async function swing(page:Page,tick:number){
  await page.mouse.move(490,420)
  await page.mouse.down()
  await advance(page,atTick(tick-.5))
  await page.mouse.up()
  await advance(page,8500)
  await expect(page.locator('#game')).toHaveAttribute('data-mode','result')
  return page.locator('#verdict').innerText()
}
test.afterEach(()=>expect(errors).toEqual([]))

test('offline scoreboard, real key and pointer swings, last out and restart',async({page})=>{
  await open(page,true)
  await page.getByLabel('Mute sound').click()
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed','true')
  await page.mouse.move(490,420)
  expect(await swing(page,162)).toMatch(/THIRD/i)
  expect(await swing(page,199)).toMatch(/FIRST/i)
  await expect(page.locator('#runs')).toHaveText('1')
  await expect(page.locator('#streak')).toContainText('Streak 2')
  // Letting go far too soon is not a swing. The bat stays loaded, and nobody used it.
  expect(await swing(page,80)).toMatch(/CALLED STRIKE/i)
  expect(await swing(page,205)).toMatch(/TOO LATE/i)
  expect(await swing(page,200)).toMatch(/KILLED BY PITCH/i)
  await expect(page.locator('#bases i.dead')).toHaveCount(1)
  for(let n=0;n<12;n++){
    if((await swing(page,80)).includes('INNING OVER'))break
  }
  await expect(page.locator('#swing')).toContainText('New inning')
  await expect(page.locator('#box')).toBeVisible()
  await expect(page.locator('#box')).toContainText(/Memorial:/i)
  await page.keyboard.press('KeyM')
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed','false')
  await page.keyboard.press('KeyM')
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed','true')
  await page.keyboard.press('Enter')
  await expect(page.locator('#runs')).toHaveText('0')
  await expect(page.locator('#best')).toHaveText('1')
  await expect(page.locator('#lost')).toHaveText('0 / 9 dead')
  await page.keyboard.press('Escape')
  await advance(page,4200)
  await expect(page.locator('#coaching')).toContainText('Bailed')
  await page.reload()
  await expect(page.locator('#best')).toHaveText('1')
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed','true')
})

test('phone touch release and help',async({browser})=>{
  const page=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:390,height:844}})
  await open(page)
  await page.getByLabel('How to play').tap()
  await expect(page.locator('dialog')).toBeVisible()
  await page.locator('#resume').tap()
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:180,y:745}]})
  await advance(page,atTick(179.5))
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await advance(page,750)
  await expect(page.locator('#game')).toHaveAttribute('data-mode','flight')
  await expect(page.locator('#live')).toBeVisible()
  await advance(page,5700)
  await expect(page.locator('#coaching')).toContainText('Second')
  await page.close()
})

test('full contact, a physical split and a return in the 3D park',async({page})=>{
  await open(page)
  await expect(page.locator('#field canvas')).toHaveCount(1)
  expect(await page.evaluate(()=>!!document.querySelector('canvas')?.getContext('webgl2'))).toBe(true)
  await page.mouse.move(490,420)
  await page.mouse.down()
  await advance(page,atTick(177.5))
  await page.mouse.up()
  const seen=await page.evaluate(()=>{
    const calls=new Set<string>()
    // Include the two real-time input windows during a long race.
    for(let i=0;i<130 && document.querySelector<HTMLElement>('#game')!.dataset.mode!=='result';i++){
      window.framesBy(40)
      calls.add(document.querySelector('#call')!.textContent!)
      calls.add(document.querySelector('#detail')!.textContent!)
      const cue=document.querySelector<HTMLElement>('#dive-cue')!
      if(!cue.hidden)calls.add(cue.textContent!)
    }
    return [...calls]
  })
  expect(seen).toContain('2–10 split')
  expect(seen).toContain('Spare attempt')
  expect(seen.some(c=>c.startsWith('Tap to sprint!'))).toBe(true)
  await expect(page.locator('#headline')).toHaveText('Safe!')
  await page.reload()
  await expect(page.locator('#swing')).toBeEnabled()
  expect(await swing(page,162)).toMatch(/ALL TEN/i)
  expect(await swing(page,199)).toMatch(/FIRST/i)
  expect(await swing(page,171)).toMatch(/HOME RUN/i)
  await expect(page.locator('#bonus')).toBeVisible()
  await expect(page.locator('#bonus')).toContainText(/Diehard \+[1-9]/)
  expect(Number(await page.locator('#runs').textContent())).toBeGreaterThan(3)
  await page.reload()
  await expect(page.locator('#swing')).toBeEnabled()
  expect(await swing(page,181)).toMatch(/OUT BY [0-9.]+ S/i)
})

for(const [clip,seed,tick,duration] of [['raid',7,180,11],['flight',1,161,8]] as const){
test(clip+' plays through STRIKE and next pitch cuts the broadcast short',async({page})=>{
  // Watch the actual bundled MP3 reach Web Audio. The test advances the
  // display clock only, so "ended" here must come from dismissing the TV.
  await page.addInitScript(seconds=>{
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      if(!this.loop && Math.abs((this.buffer?.duration??0)-seconds)<.1){
        document.body.dataset.broadcast='playing'
        this.addEventListener('ended',()=>document.body.dataset.broadcast='stopped')
      }
      return start.apply(this,args)
    }
  },duration)
  await open(page,true,seed)
  await page.mouse.move(180,380)
  await page.mouse.down()
  await advance(page,atTick(tick-.5))
  await page.mouse.up()
  const tv=page.locator('.dbl-crt.on')
  await page.evaluate(()=>{
    for(let i=0;i<450;i++){
      if(document.querySelector('.dbl-crt.on'))return
      window.framesBy(40)
    }
    throw Error('No broadcast')
  })
  await expect(page.locator('#game')).toHaveAttribute('data-mode','result')
  await expect(tv).toHaveAttribute('data-clip',clip)
  await expect(page.locator('body')).toHaveAttribute('data-broadcast','playing')
  await advance(page,duration*850)
  await expect(tv).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(tv).toHaveCount(0)
  await expect(page.locator('body')).toHaveAttribute('data-broadcast','stopped')
  expect(errors).toEqual([])
})
}

test('a two-pin return that leaves one standing gets the hotel short after the verdict',async({page})=>{
  await open(page,true,6)
  await page.mouse.move(180,380)
  await page.mouse.down()
  await advance(page,atTick(162.5))
  await page.mouse.up()
  await page.evaluate(()=>{
    for(let i=0;i<480;i++){
      if(document.querySelector('.dbl-crt.on'))return
      window.framesBy(40)
    }
  })
  await expect(page.locator('#game')).toHaveAttribute('data-mode','result')
  await expect(page.locator('.dbl-crt.on')).toHaveAttribute('data-episode','ROOM SERVICE')
  await page.keyboard.press('Enter')
  await expect(page.locator('.dbl-crt.on')).toHaveCount(0)
})

test('a home run premiere survives the short cutoff and is skippable during the title',async({page})=>{
  await open(page,true)
  await page.evaluate(()=>localStorage.setItem('dbl.tv.homer','1'))
  await page.mouse.move(180,380)
  await page.mouse.down()
  await advance(page,atTick(170.5))
  await page.mouse.up()
  await page.evaluate(()=>{
    for(let i=0;i<450&&!document.querySelector('.dbl-crt.on');i++)window.framesBy(40)
  })
  const tv=page.locator('.dbl-crt.on')
  await expect(tv).toHaveAttribute('data-episode','HOME WRECKER')
  await advance(page,6700)
  await expect(tv).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(tv).toHaveCount(0)
})
test('clicks bat as well as holding: one at the arrows and one on the band, or only the band',async({page})=>{
  await open(page,true,2002) // An 8 lb ball, over the plate at tick 168.
  const until=(t:number)=>1000/120*(Math.min(t,70)/.95+Math.max(0,Math.min(t,135)-70)/.55+Math.max(0,t-135)/.46)
  const bat=async(...ticks:number[])=>{
    await page.keyboard.press('Enter')
    let at=0
    for(const tick of ticks){
      await advance(page,until(tick)-at);at=until(tick)
      await page.mouse.click(490,420)
    }
    await advance(page,9000)
    await expect(page.locator('#game')).toHaveAttribute('data-mode','result')
    return page.evaluate(()=>['#headline','#coaching','#telemetry'].map(s=>document.querySelector(s)?.textContent).join(' · '))
  }
  const loaded=await bat(106.5,167.5)
  expect(loaded).toMatch(/second/i)
  expect(loaded).toMatch(/100%/)
  const straight=await bat(167.5)
  expect(straight).toMatch(/Quick swing · 100%|Locked 100%/)
})

test('new whiff shorts wait for the ruling, honor reduced motion and rotate across quiet turns',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await open(page,true,1)
  const tv=page.locator('.dbl-crt.on')
  let first=''
  for(let i=0;i<4;i++){
    if(i){
      await page.reload()
      await expect(page.locator('#swing')).toBeEnabled()
      await advance(page,32)
    }
    await page.mouse.move(180,380)
    await page.mouse.down()
    await advance(page,atTick(204.5))
    await page.mouse.up()
    await page.evaluate(()=>{
      for(let i=0;i<300;i++){
        if(document.querySelector('.dbl-crt.on'))throw Error('TV during live play')
        if(document.querySelector<HTMLElement>('#game')!.dataset.mode==='result')return
        window.framesBy(40)
      }
      throw Error('No verdict')
    })
    await advance(page,800)
    await expect(tv).toHaveCount(0)
    await advance(page,550)
    if(i===1||i===2)await expect(tv).toHaveCount(0)
    else{
      await expect(tv).toHaveAttribute('data-clip','short')
      const title=await tv.getAttribute('data-episode')
      expect(title).toBeTruthy()
      if(i===0)first=title!
      else expect(title).not.toEqual(first)
      const still=await tv.locator('canvas').evaluate((c:HTMLCanvasElement)=>c.toDataURL())
      await advance(page,480)
      expect(await tv.locator('canvas').evaluate((c:HTMLCanvasElement,image)=>c.toDataURL()===image,still)).toBe(true)
      await page.keyboard.press('Enter')
      await expect(tv).toHaveCount(0)
    }
  }
  expect(errors).toEqual([])
})

test('the alley TV waits for the last pin, cancels on advance and lets the homer play out',async({page})=>{
  await page.setViewportSize({width:390,height:844})
  const tv=page.locator('.dbl-crt.on')
  const release=async(tick:number)=>{
    await page.mouse.move(180,380)
    await page.mouse.down()
    await advance(page,atTick(tick-.5))
    await page.mouse.up()
    const beforeVerdict=await page.evaluate(()=>{
      for(let i=0;i<450;i++){
        if(document.querySelector('.dbl-crt.on'))return true
        if(document.querySelector<HTMLElement>('#game')!.dataset.mode==='result')return false
        window.framesBy(40)
      }
      throw Error('No verdict')
    })
    expect(beforeVerdict).toBe(false)
    await advance(page,800)
    await expect(tv).toHaveCount(0)
  }
  await open(page,true,1002)
  await release(184)
  // Wait out any close-play photo-finish cutaway before the alley TV enters.
  await page.evaluate(()=>{
    const review=document.querySelector<HTMLElement>('#finish-review')
    for(let n=0;n<80 && review && !review.hidden;n++)window.framesBy(40)
  })
  await advance(page,1100)
  await expect(tv).toHaveAttribute('data-clip','twin')
  const scoreBottom=await page.locator('#board').evaluate(el=>el.getBoundingClientRect().bottom)
  const screenTop=await tv.evaluate(el=>el.getBoundingClientRect().top)
  expect(screenTop).toBeGreaterThan(scoreBottom)
  await page.keyboard.press('Enter')
  await expect(tv).toHaveCount(0)
  await page.goto(url)
  await expect(page.locator('#swing')).toBeEnabled()
  await advance(page,32)
  await release(171)
  await advance(page,1150)
  await expect(tv).toHaveCount(0)
  await expect(page.locator('#bonus')).toContainText(/Diehard \+[1-9]/)
  await advance(page,3200)
  await expect(tv).toHaveAttribute('data-clip','homer')
  const score=await page.locator('#runs').textContent()
  await page.keyboard.press('r')
  await advance(page,10500)
  await expect(tv).toHaveCount(0)
  await expect(page.locator('#runs')).toHaveText(score!)
})
