import {test as base,expect,type Page} from '@playwright/test'
import {pathToFileURL} from 'node:url'

// Run `npm run build` first: these drive the real offline file with a hand-cranked clock.
const file=pathToFileURL('dist/index.html').href
declare global { interface Window { framesBy:(ms:number)=>void, drawn:string[] } }

const test=base.extend<{errors:string[]}>({
  errors:[async({page},use)=>{
    const errors:string[]=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await use(errors)
    expect(errors).toEqual([])
  },{auto:true}]
})
test.describe.configure({mode:'parallel'})

/** `flat` uses the Canvas fallback, which is much quicker when only rules and HUD matter. */
async function open(page:Page,query:string,flat=true){
  await page.addInitScript(flat=>{
    if(flat){
      const get=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,type:string,...args:unknown[]){
        return type==='webgl2'?null:Reflect.apply(get,this,[type,...args])
      } as typeof get
    }
    window.drawn=[]
    const text=CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText=function(...args){
      if(this.canvas.width===512 && this.canvas.height===256)window.drawn.push(args[0])
      return text.apply(this,args)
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
  await page.goto(file+query)
  if(!query){
    // Title screen mounts first when opening without a query param; skip intro if playing and click Play.
    await expect.poll(async()=>await page.locator('#play').isVisible() || await page.locator('#skip').isVisible(),{timeout:15000}).toBe(true)
    if(await page.locator('#skip').isVisible())await page.locator('#skip').click()
    await expect(page.locator('#play')).toBeVisible()
    await page.locator('#play').click()
    await advance(page,1200)
  }
  await expect(page.locator('#swing')).toBeEnabled()
  await advance(page,32)
}
const advance=(page:Page,ms:number)=>page.evaluate(v=>window.framesBy(v),ms)
const atTick=(t:number)=>1000*(Math.min(t,130)/174+Math.max(0,t-130)/50.4)
const game=(page:Page)=>page.locator('#game')
const mode=(page:Page,value:string)=>expect(game(page)).toHaveAttribute('data-mode',value)
const seedOf=async(page:Page)=>Number(await game(page).getAttribute('data-seed'))

async function hold(page:Page,tick:number){
  await page.mouse.move(490,420)
  await page.mouse.down()
  await advance(page,atTick(tick-.5))
}
/** Stops within one frame of the ruling. */
async function untilRuled(page:Page,step=40){
  await page.evaluate(step=>{
    const game=document.querySelector<HTMLElement>('#game')!
    for(let n=0;n<3000 && game.dataset.mode!=='result';n++)window.framesBy(step)
  },step)
  await mode(page,'result')
}
async function play(page:Page,tick:number){
  await hold(page,tick)
  await page.mouse.up()
  await untilRuled(page)
  await advance(page,800)
}

test('P0-1: swinging early at an inside pitch is a strike, not a funeral',async({page})=>{
  await open(page,'?seed=5')
  await hold(page,120)
  await expect(page.locator('#swing')).toContainText('Inside pitch!')
  await page.mouse.up()
  await untilRuled(page)
  await expect(page.locator('#headline')).toHaveText(/^Swing & miss$/i)
  await expect(page.locator('#strikes')).toHaveAttribute('aria-label','1')
  await expect(page.locator('#lost')).toHaveText('0 / 9 dead')
})

test('P1-1: a dive tap just after the ruling keeps the verdict, and a later Enter pitches',async({page})=>{
  await open(page,'?seed=13')
  await hold(page,197)
  await page.mouse.up()
  await untilRuled(page,8)
  const headline=(await page.locator('#headline').textContent())!
  for(const ms of [0,100,90]){
    await advance(page,ms)
    await page.keyboard.press('Space')
    await advance(page,8)
    await mode(page,'result')
    await expect(game(page)).toHaveAttribute('data-seed','13')
    await expect(page.locator('#verdict')).toBeVisible()
    await expect(page.locator('#headline')).toHaveText(headline)
  }
  await advance(page,300)
  await page.keyboard.press('Enter')
  await mode(page,'pitch')
  await expect(game(page)).toHaveAttribute('data-seed','14')
})

test('P1-2: the dive cue asks for a tap only while a tap is good',async({page})=>{
  await open(page,'?seed=13')
  await hold(page,197)
  await page.mouse.up()
  // The race bar spans 408 ticks from contact on a single, so it gives the ticks left.
  const cues=await page.evaluate(()=>{
    const get=(s:string)=>document.querySelector<HTMLElement>(s)!
    const seen:{left:number,text:string,key:boolean}[]=[]
    for(let n=0;n<3000 && get('#game').dataset.mode!=='result';n++){
      window.framesBy(4)
      if(get('#live').hidden)continue
      const cue=get('#dive-cue')
      seen.push({left:408-Math.round(parseFloat(get('#race i').style.width)*4.08),
        text:cue.hidden?'':cue.textContent!,key:!cue.hidden && !!cue.querySelector('kbd')})
    }
    return seen
  })
  const at=(left:number)=>cues.find(c=>c.left===left)
  expect(at(75)).toEqual({left:75,text:'Get ready…',key:false})
  expect(at(54)?.text).toMatch(/^Dive now!/)
  expect(cues.filter(c=>c.left>54 && (c.key || /tap|dive|space/i.test(c.text)))).toEqual([])
  const open54=cues.filter(c=>c.left<=54 && c.left>=6)
  expect(open54.length).toBeGreaterThan(5)
  expect(open54.filter(c=>!c.key || !c.text.startsWith('Dive now!'))).toEqual([])
})

test('P1-6: a bail with Esc held down replays as the same bail',async({page})=>{
  await open(page,'?seed=5')
  await hold(page,100)
  await page.keyboard.down('Escape')
  for(let n=0;n<30;n++){
    await advance(page,60)
    await page.keyboard.down('Escape')
  }
  await page.keyboard.up('Escape')
  await page.mouse.up()
  await untilRuled(page)
  await advance(page,800)
  const same=async()=>{
    await expect(page.locator('#headline')).toHaveText(/^Called strike$/i)
    await expect(page.locator('#coaching')).toContainText(/Bailed/i)
    await expect(page.locator('#lost')).toHaveText('0 / 9 dead')
    await expect(page.locator('#strikes')).toHaveAttribute('aria-label','1')
  }
  await same()
  // The verdict text is kept from the live play, so time the pitch as well. A death ends it at 192, a taken strike at 205.
  await page.keyboard.press('KeyR')
  await advance(page,atTick(199))
  await mode(page,'pitch')
  await untilRuled(page)
  await same()
  // The same measurement does catch a death.
  await page.reload()
  await expect(page.locator('#swing')).toBeEnabled()
  await advance(page,32)
  await hold(page,199)
  await mode(page,'result')
  await expect(page.locator('#headline')).toHaveText(/^Killed by pitch$/i)
  await page.mouse.up()
})

test('P1-7: the jumbotron returns to the ruling after a replay',async({page})=>{
  await open(page,'?seed=1',false)
  await play(page,162)
  const board=()=>page.evaluate(()=>{
    const i=Math.max(window.drawn.lastIndexOf('DEAD BALL LEAGUE  •  OFFICIAL CALL'),window.drawn.lastIndexOf('BASEBOWL PARK'))
    return i>=0?window.drawn.slice(i):window.drawn.slice()
  })
  const ruled=await board()
  expect(ruled).toContain('ALL TEN!')
  await page.keyboard.press('KeyR')
  await advance(page,300)
  expect(await board()).toContain('INSTANT REPLAY')
  await untilRuled(page)
  await advance(page,3000)
  expect(await board()).toEqual(ruled)
})

test('P1-9: the park stays visible when the window changes behind Help',async({page})=>{
  await page.setViewportSize({width:1280,height:800})
  await open(page,'?seed=1',false)
  // Read in the same task as the frame. The browser may discard the buffer after that.
  const look=()=>page.evaluate(()=>{
    window.framesBy(40)
    const canvas=document.querySelector('canvas')!, gl=canvas.getContext('webgl2')!
    let lit=0
    for(let i=1;i<=5;i++)for(let j=1;j<=5;j++){
      const p=new Uint8Array(4)
      gl.readPixels(canvas.width*i/6,canvas.height*j/6,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p)
      if(p[0]+p[1]+p[2]>60)lit++
    }
    return {width:canvas.width,height:canvas.height,lit}
  })
  await page.locator('#help').click()
  await expect(page.locator('dialog')).toBeVisible()
  let last=1280
  for(const [width,height] of [[1000,700],[390,844],[844,390]]){
    await page.setViewportSize({width,height})
    await expect.poll(()=>page.evaluate(()=>innerWidth)).toBe(width)
    const seen=await look()
    expect(seen.width).not.toBe(last)
    expect(seen.width/seen.height).toBeCloseTo(width/height,1)
    expect(seen.lit,JSON.stringify(seen)).toBeGreaterThan(20)
    last=seen.width
  }
  await page.locator('#resume').click()
  await expect(page.locator('dialog')).toBeHidden()
  await mode(page,'ready')
})

async function daily(page:Page){
  await page.locator('#help').click()
  await page.locator('#daily-btn').click()
  await expect(page.locator('dialog')).toBeHidden()
}
const fieldPress=async(page:Page,tick:number)=>{
  await page.mouse.move(640,400)
  await page.mouse.down()
  await advance(page,atTick(tick-.5))
  await page.mouse.up()
  await untilRuled(page)
  await advance(page,800)
}
test('the almanac opens, and the daily challenge starts a clean inning and files its result',async({page})=>{
  await page.setViewportSize({width:1280,height:800})
  await open(page,'')
  // Leave something behind to be cleared: a strike on the first batter.
  await play(page,80)
  await expect(page.locator('#strikes')).toHaveAttribute('aria-label','1')
  await page.locator('#help').click()
  const almanac=page.locator('#almanac')
  await expect(almanac).toContainText(/Official Almanac/i)
  await expect(almanac).toContainText('No attempt on file.')
  await expect(page.locator('#daily-tag')).toBeHidden()
  await page.locator('#daily-btn').click()
  await expect(page.locator('dialog')).toBeHidden()
  await expect(page.locator('#daily-tag')).toBeVisible()
  await mode(page,'ready')
  for(const [id,value] of [['#runs','0'],['#batter','Batter #01'],['#lost','0 / 9 dead']])await expect(page.locator(id)).toHaveText(value)
  for(const id of ['#strikes','#outs'])await expect(page.locator(id)).toHaveAttribute('aria-label','0')
  await expect(page.locator('#verdict')).toBeHidden()

  // Everyone gets the same pitches: the day's seed first, then the ones after it.
  const first=await seedOf(page)
  await fieldPress(page,80)
  expect(await seedOf(page)).toBe(first)
  for(let n=1;n<20 && !await page.locator('#box').isVisible();n++){
    await fieldPress(page,80)
    expect(await seedOf(page)).toBe(first+n)
  }
  await expect(page.locator('#headline')).toContainText(/Inning over/i)
  await fieldPress(page,80)
  expect(await seedOf(page)).toBe(first)

  await page.locator('#help').click()
  await expect(almanac).toContainText(/Attempts 1/)
  await expect(almanac).toContainText(/Innings 1/)
  await expect(page.locator('#daily-btn')).toHaveText('Switch to free play')
  await page.locator('#daily-btn').click()
  await expect(page.locator('#daily-tag')).toBeHidden()
  await mode(page,'ready')

  await page.goto(file+'?daily')
  await expect(page.locator('#daily-tag')).toBeVisible()
  expect(await seedOf(page)).toBe(first)
  await page.locator('#help').click()
  await expect(almanac).toContainText(/Attempts 1/)
})

// Fixed Pass 5 findings verified as active regression tests.
test('N1: Enter pitches after Help closes, instead of opening Help again, and Space never opens Help',async({page})=>{
  await open(page,'?seed=1')
  for(const close of [()=>page.locator('#resume').click(),()=>page.keyboard.press('Escape'),()=>page.mouse.click(8,400)]){
    await page.locator('#help').click()
    await close()
    await expect(page.locator('dialog')).toBeHidden()
    await page.keyboard.press('Space')
    await expect(page.locator('dialog')).toBeHidden()
    await page.keyboard.press('Enter')
    await mode(page,'pitch')
    await expect(page.locator('dialog')).toBeHidden()
    await page.keyboard.press('Escape')
    await untilRuled(page)
    await advance(page,800)
  }
})
test('N2: choosing the daily challenge during a replay starts on the first pitch',async({page})=>{
  await page.setViewportSize({width:1280,height:800})
  await open(page,'?seed=1')
  await play(page,162)
  await page.keyboard.press('KeyR')
  await advance(page,300)
  await daily(page)
  await expect(page.locator('#replay-tag')).toBeHidden()
  const first=await seedOf(page)
  await fieldPress(page,80)
  expect(await seedOf(page)).toBe(first)
})
test('N6: a replay keeps the swing numbers under the verdict',async({page})=>{
  await open(page,'?seed=1')
  await play(page,162)
  const numbers=(await page.locator('#telemetry').textContent())!
  expect(numbers).not.toBe('')
  await page.keyboard.press('KeyR')
  await untilRuled(page)
  await expect(page.locator('#telemetry')).toHaveText(numbers)
})

// At the regular 12 lb tempo, the first delivery of each arcade game is a double.
async function lockAndDouble(page:Page){
  await page.keyboard.press('Enter')
  await advance(page,1000*(70/114+45.5/66))
  await page.keyboard.down('Space')
  await advance(page,1000*(19.5/66+44.5/55.2))
  await page.keyboard.up('Space')
  await untilRuled(page)
  await advance(page,800)
}

test('Rack Rush credits a called clear once, saves only a complete run and resets the course',async({page})=>{
  await open(page,'?mode=rush')
  await lockAndDouble(page)
  await expect(page.locator('#runs')).toHaveText('30')
  await expect(page.locator('#target')).toContainText('1B · Late ×2')
  await page.keyboard.press('KeyR')
  await untilRuled(page)
  await advance(page,800)
  await expect(page.locator('#runs')).toHaveText('30')
  expect(await page.evaluate(()=>localStorage.getItem('dbl.rushBest'))).toBeNull()
  for(let i=1;i<10;i++){
    await page.keyboard.press('Enter')
    await untilRuled(page)
    await advance(page,500)
  }
  await expect(page.locator('#headline')).toContainText('30 pts')
  await expect(page.locator('#best')).toHaveText('30')
  await page.keyboard.press('Enter')
  await expect(page.locator('#runs')).toHaveText('0')
  await expect(page.locator('#target')).toContainText('2B · Center ×1')
  expect(await page.evaluate(()=>localStorage.getItem('dbl.career'))).toBeNull()
})

test('local rivals alternate identical pitches, keep separate streaks, and can rematch',async({page})=>{
  await open(page,'?mode=duel')
  await lockAndDouble(page)
  const first=await seedOf(page)
  await expect(page.locator('#target')).toContainText('P2 · 2B · Center ×1')
  for(let shot=1;shot<10;shot++){
    const previous=await seedOf(page)
    await page.keyboard.press('Enter')
    expect((await seedOf(page))===previous).toBe(shot%2===1)
    await untilRuled(page)
    await advance(page,500)
    if(shot===1)await expect(page.locator('#target')).toContainText('P1 · 1B · Late ×2')
  }
  await expect(page.locator('#headline')).toHaveText('P1 wins · 30–0')
  await page.locator('#pitch-btn').click()
  expect(await seedOf(page)).toBe(first)
  await expect(page.locator('#runs')).toHaveText('0')
  expect(await page.evaluate(()=>localStorage.getItem('dbl.rushBest'))).toBeNull()
})

test('practice repeats the same delivery, switches weights and leaves the inning ledger alone',async({page})=>{
  await page.setViewportSize({width:844,height:390})
  await open(page,'?mode=practice')
  await page.locator('#tempo').click()
  const first=await seedOf(page)
  await lockAndDouble(page)
  await expect(page.locator('#trace')).toBeInViewport()
  await expect(page.locator('#target')).toContainText('Live · 1 clears')
  await lockAndDouble(page)
  expect(await seedOf(page)).toBe(first)
  await expect(page.locator('#runs')).toHaveText('2')
  await page.locator('#vary').click()
  expect(await seedOf(page)).not.toBe(first)
  await expect(page.locator('#scout')).toContainText('8 lb')
  await expect(page.locator('#runs')).toHaveText('0')
  expect(await page.evaluate(()=>localStorage.getItem('dbl.best'))).toBeNull()
})

test('a Long Ninth win offers the next situation without immediately throwing its pitch',async({page})=>{
  await open(page,'?mode=bat')
  await page.locator('#modes').click()
  await page.locator('[data-mode=challenges]').click()
  await page.locator('[data-challenge=any-hit]').click()
  await lockAndDouble(page)
  await expect(page.locator('#headline')).toHaveText('Challenge complete!')
  await page.keyboard.press('Enter')
  await mode(page,'ready')
  await expect(page.locator('#mission')).toContainText('Standing Room Only')
})

test('sprint reverses an out and instant replay keeps the earned base',async({page})=>{
  for(const sprint of [false,true]){
    if(!sprint)await open(page,'?seed=1003')
    else{await page.reload();await expect(page.locator('#swing')).toBeEnabled()}
    await page.keyboard.press('Enter')
    await advance(page,1000*(70/114+37.5/66))
    await page.keyboard.down('Space')
    await advance(page,1000*(27.5/66+35.5/55.2))
    await page.keyboard.up('Space')
    if(sprint){
      await page.evaluate(()=>{
        for(let i=0;i<150;i++){
          window.framesBy(20)
          const cue=document.querySelector<HTMLElement>('#dive-cue')!
          if(!cue.hidden && cue.textContent?.startsWith('Tap to sprint!'))return
        }
        throw Error('No sprint window')
      })
      await advance(page,220)
      await page.keyboard.press('Space')
    }
    await untilRuled(page)
    await expect(page.locator('#headline')).toHaveText(sprint?'Safe!':'Bowled out')
  }
  await expect(page.locator('#coaching')).toContainText('Sprint')
  await page.keyboard.press('KeyR')
  await untilRuled(page)
  await expect(page.locator('#bases i').nth(1)).toHaveClass('occupied')
})

test('version stamp shows up, rockets knock out the fielder, and power splits clean exits from bleacher pachinko',async({page})=>{
  await open(page,'?seed=1002')
  // Version stamp in Help dialog
  await page.locator('#help').click()
  await expect(page.locator('#build-meta')).toContainText(/build /i)
  await page.locator('#resume').click()
  // 1) Dead-center 100% rocket kills the fielder (no spare throw)
  await page.keyboard.press('Enter')
  await advance(page,1000*(70/114+37.5/66))
  await page.keyboard.down('Space')
  await advance(page,1000*(27.5/66+32.5/55.2))
  await page.keyboard.up('Space')
  await untilRuled(page)
  await expect(page.locator('#coaching')).toContainText('Fielder KO')
  // 2) Max-power diamond leaves clean out of the park (0 fan bonus)
  await page.reload();await expect(page.locator('#swing')).toBeEnabled()
  await page.keyboard.press('Enter')
  await advance(page,1000*(70/114+37.5/66))
  await page.keyboard.down('Space')
  await advance(page,1000*(27.5/66+23.5/55.2))
  await page.keyboard.up('Space')
  await untilRuled(page)
  await expect(page.locator('#headline')).toContainText(/Out of the park/i)
  await advance(page,2000)
  await expect(page.locator('#bonus')).toBeHidden()
  // 3) Controlled-power diamond (late lock ~84%) drops into the bleachers for Diehard fan bonus
  await page.reload();await expect(page.locator('#swing')).toBeEnabled()
  await page.keyboard.press('Enter')
  await advance(page,1000*(70/114+56.5/66))
  await page.keyboard.down('Space')
  await advance(page,1000*(8.5/66+23.5/55.2))
  await page.keyboard.up('Space')
  await untilRuled(page)
  await expect(page.locator('#headline')).toContainText(/Home run/i)
  await advance(page,2400)
  await expect(page.locator('#bonus')).toContainText(/Diehard \+[1-9]/)
})

test('Play of the Game homer replay holds the Inning Over card until the bleacher cascade finishes',async({page})=>{
  await open(page,'?seed=1')
  // 1) Hit a bleacher-pachinko homer so Play of the Game is a homer.
  await play(page,171)
  await advance(page,3600)
  // 2) Strike out three times to end the inning.
  for(let n=0;n<12 && !await page.locator('#box').isVisible();n++)await play(page,80)
  await expect(page.locator('#box')).toBeVisible()
  await expect(page.locator('#highlight')).toBeVisible()
  // 3) Launch Play of the Game!
  await page.locator('#highlight').click()
  await mode(page,'pitch')
  // Advance past the fence crossing into the bleacher cascade: Inning Over card must STILL be hidden!
  await advance(page,5200)
  await expect(page.locator('#replay-tag')).toBeVisible()
  await expect(page.locator('#box')).toBeHidden()
  // Once the cascade finishes and the ball stops, the Inning Over card returns cleanly.
  await untilRuled(page)
  await expect(page.locator('#replay-tag')).toBeHidden()
  await expect(page.locator('#box')).toBeVisible()
})

test('standard controller separates pitch, lock and release, then opens modes',async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'getGamepads',{value:()=>[{
      axes:[0,0],buttons:Array.from({length:16},(_,i)=>({pressed:document.body.dataset.pad===String(i)}))
    }]})
  })
  await open(page,'?mode=rush')
  const pad=async(id:number,ms:number)=>{
    await page.evaluate(i=>document.body.dataset.pad=String(i),id)
    await advance(page,ms)
  }
  await pad(0,40)
  await mode(page,'ready')
  await pad(2,40)
  await mode(page,'pitch')
  await pad(-1,1000*(70/114+45.5/66))
  await pad(0,1000*(19.5/66+44.5/55.2))
  await pad(-1,40)
  await untilRuled(page)
  await expect(page.locator('#runs')).toHaveText('30')
  await pad(9,40)
  await expect(page.locator('dialog')).toBeVisible()
})

test('clean-exit home run shatters a stadium floodlight tower for +3 bonus and offers repair',async({page})=>{
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await open(page,'?seed=1002')
  // Pitch (seed=1002 is an 8 lb ball, contactTick=168), lock 100% at the 7 arrows, release on +9 (tick 177) to snipe the Right-Center light tower.
  await page.locator('#pitch-btn').click()
  await mode(page,'pitch')
  await advance(page,1000*(70/114+37.5/66))
  await page.keyboard.down('Space')
  await advance(page,1000*(27.5/66+41.5/55.2))
  await page.keyboard.up('Space')
  await untilRuled(page)
  await advance(page,2400)
  await expect(page.locator('#headline')).toContainText(/Lights out! \+3/i)
  await expect(page.locator('#runs')).toHaveText('4')
  await expect(page.locator('#bonus')).toContainText('Diehard +3')
  await expect(page.locator('#coaching')).toContainText(/floodlight shattered/i)
  await page.locator('#help').click()
  await expect(page.locator('#clear-stands')).toBeVisible()
  await expect(page.locator('#clear-stands')).toHaveText('Repair stadium lights')
  await page.locator('#clear-stands').click()
  await expect(page.locator('#clear-stands')).toBeHidden()
  expect(errors).toEqual([])
})
