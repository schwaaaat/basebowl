import {test as base,expect,type Page} from '@playwright/test'
import {pathToFileURL} from 'node:url'

// Full games, pitchers and the difficulty cap, on the real offline build with a hand-cranked clock.
const file=pathToFileURL('dist/index.html').href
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

type Hand=Window&{framesBy:(ms:number)=>void,sleep:(ms:number)=>void}
async function open(page:Page,query:string,stored:Record<string,string>={},random=.37){
  await page.addInitScript(({stored,random})=>{
    for(const [k,v] of Object.entries(stored))if(localStorage.getItem(k)===null)localStorage.setItem(k,v)
    const get=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,type:string,...args:unknown[]){
      return type==='webgl2'?null:Reflect.apply(get,this,[type,...args])
    } as typeof get
    // A repeatable stand-in, so a failure can be replayed.
    let s=Math.floor(random*1e9)
    Math.random=()=>{s=Math.imul(s^s>>>15,0x2c1b3c6d)+0x9e3779b9|0;return (s>>>0)/2**32}
    let now=0,callbacks:FrameRequestCallback[]=[]
    performance.now=()=>now
    // This clock shows every tick the moment it happens, so there is no picture delay to forgive.
    try{localStorage.setItem('dbl.lag','0')}catch{}
    window.requestAnimationFrame=cb=>callbacks.push(cb)
    ;(window as unknown as Hand).sleep=ms=>{now+=ms}
    ;(window as unknown as Hand).framesBy=ms=>{
      while(ms>0){
        const step=Math.min(ms,80);ms-=step;now+=step
        const pending=callbacks;callbacks=[]
        for(const cb of pending)cb(now)
      }
    }
  },{stored,random})
  await page.goto(file+query)
  await expect(page.locator('#swing')).toBeEnabled({timeout:15000})
  await advance(page,32)
}
const advance=(page:Page,ms:number)=>page.evaluate(v=>(window as unknown as Hand).framesBy(v),ms)
const game=(page:Page)=>page.locator('#game')
/** Let one pitch run to its ruling without touching anything else. */
async function onePitch(page:Page,key:'Space'|'Enter'){
  await advance(page,400)
  if(key==='Space' && await game(page).getAttribute('data-mode')==='result'){
    // The first press goes back to the lane. The second one throws.
    await page.keyboard.press('Space')
    await expect(game(page)).toHaveAttribute('data-mode','ready')
  }
  await page.keyboard.press(key)
  await page.evaluate(()=>{
    const el=document.querySelector<HTMLElement>('#game')!
    for(let n=0;n<4000 && el.dataset.mode!=='result';n++)(window as unknown as Hand).framesBy(40)
  })
  await expect(game(page)).toHaveAttribute('data-mode','result')
  // Homers keep paying while the ball bounces.
  await advance(page,6500)
}
/** Bat one pitch by the same prompts a player reads. */
async function hit(page:Page,goal:'HR'|'2B'){
  await page.evaluate(goal=>{
    const q=(s:string)=>document.querySelector<HTMLElement>(s)!,by=(window as unknown as Hand).framesBy
    const key=(type:string,code:string)=>document.body.dispatchEvent(new KeyboardEvent(type,{code,key:code==='Space'?' ':code,bubbles:true}))
    by(400);key('keydown','Enter');key('keyup','Enter')
    let held=false,done=false,lit=0
    for(let i=0;i<900 && q('#game').dataset.mode!=='result';i++){
      by(16)
      const cue=q('#cue').textContent??'',tone=q('#cue').dataset.tone
      if(!done && tone==='danger' && /now/i.test(cue)){key('keydown','ArrowUp');key('keyup','ArrowUp');done=true}
      if(!held && !done && tone==='now'){key('keydown','Space');held=true}
      // The band lights up at its early edge. Wait for the middle of it.
      if(held && !done && cue.includes(goal+' · Release') && ++lit>(goal==='HR'?1:7)){key('keyup','Space');done=true}
    }
    if(held && !done)key('keyup','Space')
  },goal)
}
const button=(page:Page)=>page.locator('#pitch-btn span')
const overlap=(page:Page,a:string,b:string)=>page.evaluate(([a,b])=>{
  const [p,q]=[a,b].map(s=>document.querySelector(s!)!.getBoundingClientRect()) as [DOMRect,DOMRect]
  return p.width>0 && q.width>0 && p.left<q.right && q.left<p.right && p.top<q.bottom && q.top<p.bottom
},[a,b])

test('a full game switches sides, keeps a line score and records the result',async({page})=>{
  test.setTimeout(120000)
  await open(page,'?mode=game',{'dbl.gameLength':'3','dbl.gameLevel':'2'})
  await expect(game(page)).toHaveAttribute('data-role','game')
  await expect(page.locator('#target')).toHaveText('▲ 1 of 3')
  await expect(page.locator('.score span')).toHaveText('DBC')
  const halves:string[]=[]
  for(let half=0;half<16;half++){
    halves.push((await page.locator('#target').textContent())!)
    const top=halves.at(-1)!.startsWith('▲')
    await expect(page.locator('#weights')).toBeVisible({visible:top})
    for(let n=0;n<70 && !(await page.locator('.line').isVisible());n++)await onePitch(page,top?'Space':'Enter')
    await expect(page.locator('.line')).toBeVisible()
    const label=await button(page).textContent()
    if(label==='New game')break
    expect(label).toBe(top?'Batter up':'Take the field')
    if(await page.locator('#headline').textContent()==='Side retired')await expect(page.locator('#ruling')).toContainText(top?/bottom/i:/top/i)
    // The scoreboard and the line score must agree.
    const sums=await page.locator('.line .sum').allTextContents()
    expect(sums).toEqual([await page.locator('#best').textContent(),await page.locator('#runs').textContent()])
    await page.keyboard.press('Enter')
    await expect(game(page)).toHaveAttribute('data-mode','ready')
  }
  await expect(button(page)).toHaveText('New game')
  expect(halves.slice(0,5)).toEqual(['▲ 1 of 3','▼ 1 of 3','▲ 2 of 3','▼ 2 of 3','▲ 3 of 3'])
  await expect(page.locator('#headline')).toHaveText(/win|lose|walk-off|out of players/i)
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('dbl.games')!))
  expect(saved.wins+saved.losses).toBe(1)
  await page.keyboard.press('Enter')
  await expect(page.locator('#target')).toHaveText('▲ 1 of 3')
  await expect(page.locator('#runs')).toHaveText('0')
})

test('a homer can bring on the mercy rule, and runs that land afterwards reach the line score',async({page})=>{
  await open(page,'?mode=game',{'dbl.gameLength':'3','dbl.gameLevel':'0','dbl.pitcherCap':'0'},.37)
  for(let n=0;n<70 && !(await page.locator('.line').isVisible());n++)await onePitch(page,'Space')
  await page.keyboard.press('Enter')
  await expect(page.locator('#target')).toHaveText('▼ 1 of 3')
  const sums=()=>page.locator('.line .sum').allTextContents()
  const board=async()=>[await page.locator('#best').textContent(),await page.locator('#runs').textContent()]
  let ruled=0
  for(let n=0;n<40 && !(await page.locator('.line').isVisible());n++){
    // Doubles first, so the homer that ends it still has floodlights to break. Reads the same prompts a player does.
    const goal=Number(await page.locator('#runs').textContent())>=8?'HR':'2B'
    await hit(page,goal)
    ruled=Number(await page.locator('#runs').textContent())
    await advance(page,6500)
  }
  await expect(page.locator('#headline')).toHaveText('Mercy rule')
  // The ball is still bouncing through the seats when the league steps in.
  expect(Number(await page.locator('#runs').textContent())).toBeGreaterThan(ruled)
  expect(await sums()).toEqual(await board())
  await expect(page.locator('#ruling')).toContainText(String(await page.locator('#runs').textContent()))
  await page.keyboard.press('Enter')
  await expect(page.locator('#target')).toHaveText('▲ 2 of 3')
})

test.describe('bowling waits at the lane between plays',()=>{
  // Two plays at most in each, so three outs can never end the half first.
  const mode=(page:Page,m:string)=>expect(game(page)).toHaveAttribute('data-mode',m)
  const ruling=async(page:Page)=>{
    await mode(page,'pitch')
    for(let n=0;n<60 && await game(page).getAttribute('data-mode')!=='result';n++)await advance(page,1500)
    await mode(page,'result')
    await advance(page,1500)
  }
  test.beforeEach(async({page})=>{
    await open(page,'?mode=game',{'dbl.gameLength':'3','dbl.gameLevel':'1'},.37)
    await expect(page.locator('#swing span')).toHaveText('Bowl')
    await page.keyboard.press('Space')
    await ruling(page)
  })
  test('the button leaves the ruling and does not throw',async({page})=>{
    const label=page.locator('#swing span'), read=page.locator('#scout')
    await expect(label).toHaveText(/^Next (batter|pitch)$/)
    const score=await page.locator('.score').textContent()
    await page.locator('#swing').click()
    await mode(page,'ready')
    await expect(page.locator('#verdict')).toBeHidden()
    await expect(label).toHaveText('Bowl')
    await advance(page,5000)
    await mode(page,'ready')
    expect(await page.locator('.score').textContent()).toBe(score)
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('Digit3')
    await expect(read).toContainText('16 lb')
    await expect(read).toContainText('Aim L 0.10')
    await page.locator('#swing').click()
    await ruling(page)
    await expect(page.locator('#telemetry')).toContainText('Aim L 0.10')
  })
  for(const [name,back,shows] of [
    ['an aim key',(p:Page)=>p.keyboard.press('ArrowLeft'),'Aim L 0.10'],
    ['a weight',(p:Page)=>p.locator('#weights button').first().click(),'8 lb'],
    ['Enter',(p:Page)=>p.keyboard.press('Enter'),'Aim 0'],
    ['a tap on the grass',(p:Page)=>p.mouse.click(640,300),'Aim 0'],
  ] as const)test(name+' goes back to the lane without throwing',async({page})=>{
    await back(page)
    await mode(page,'ready')
    await expect(page.locator('#scout')).toContainText(shows)
    await advance(page,3000)
    await mode(page,'ready')
  })
  test('the ruling never covers the ball weights',async({page})=>{
    for(const [width,height] of [[844,390],[667,375],[568,320],[390,844],[320,568],[1280,800]] as const){
      await page.setViewportSize({width,height})
      await advance(page,64)
      await expect.poll(()=>overlap(page,'#verdict','#weights'),{message:width+'x'+height}).toBe(false)
    }
  })
  test('tapping through a replay lines up the next pitch',async({page})=>{
    // A pitch nobody hit has no replay, so take the second one if need be.
    if(!await page.locator('#replay').isVisible()){
      await onePitch(page,'Space')
    }
    await page.locator('#replay').click()
    await mode(page,'pitch')
    await advance(page,300)
    await page.mouse.click(640,300)
    await mode(page,'ready')
    await expect(page.locator('#verdict')).toBeHidden()
  })
  test('one swipe can still line up and throw',async({page})=>{
    await page.mouse.move(640,420)
    await page.mouse.down()
    await mode(page,'ready')
    for(let i=1;i<=8;i++){await page.mouse.move(640+i*3,420-i*25);await page.waitForTimeout(8)}
    await mode(page,'ready')
    await page.mouse.up()
    await ruling(page)
  })
})

test.describe('the end of an inning on the mound',()=>{
  const bowlOut=async(page:Page)=>{for(let n=0;n<70 && !(await page.locator('#swing span').textContent()==='New inning' || await page.locator('.line').isVisible());n++)await onePitch(page,'Space')}
  test('a stray touch does not wipe the summary in Pitch',async({page})=>{
    await open(page,'?mode=pitch')
    await bowlOut(page)
    const summary=page.locator('#box')
    await expect(summary).toBeVisible()
    const kept=await summary.textContent()
    await page.locator('#headline').click()
    await page.mouse.click(640,300)
    await advance(page,500)
    await expect(game(page)).toHaveAttribute('data-mode','result')
    await expect(summary).toBeVisible()
    expect(await summary.textContent()).toBe(kept)
    // Only the button moves on, and it starts clean.
    await page.locator('#swing').click()
    await expect(game(page)).toHaveAttribute('data-mode','ready')
    await expect(page.locator('#runs')).toHaveText('0')
  })
  for(const [how,skip] of [['a tap',(p:Page)=>p.mouse.click(640,300)],['Enter',(p:Page)=>p.keyboard.press('Enter')],['Space',(p:Page)=>p.keyboard.press('Space')]] as const)
    test('skipping the last replay with '+how+' brings the line score back',async({page})=>{
      await open(page,'?mode=game',{'dbl.gameLength':'3','dbl.gameLevel':'1'},.37)
      await bowlOut(page)
      const line=page.locator('.line'), kept=await line.textContent()
      await expect(page.locator('#replay')).toBeVisible()
      await page.locator('#replay').click()
      await expect(game(page)).toHaveAttribute('data-mode','pitch')
      await advance(page,300)
      await skip(page)
      await expect(game(page)).toHaveAttribute('data-mode','result')
      await expect(line).toBeVisible()
      expect(await line.textContent()).toBe(kept)
      await expect(button(page)).toHaveText('Batter up')
      await expect(page.locator('#replay')).toBeVisible()
    })
})

test.describe('floodlights',()=>{
  const dark=async(page:Page)=>{
    await page.locator('#modes').click()
    const fix=page.locator('#clear-stands'), shown=await fix.isVisible() && /light/i.test((await fix.textContent())!)
    await page.keyboard.press('Escape')
    return shown
  }
  test.beforeEach(async({page})=>{
    await open(page,'?mode=bat',{'dbl.pitcherCap':'0'},.37)
    let broke=false
    for(let n=0;n<45 && !broke;n++){
      await hit(page,'HR')
      await advance(page,6500)
      broke=/lights out|blackout/i.test((await page.locator('#headline').textContent())!)
    }
    expect(broke).toBe(true)
    expect(await dark(page)).toBe(true)
  })
  test('come back on by themselves, and the game says so',async({page})=>{
    let said=false
    for(let n=0;n<26 && await dark(page);n++){
      await advance(page,400)
      await page.keyboard.press('Enter')
      said||=/lights back on/i.test((await page.locator('#impact').textContent())??'')
      await page.evaluate(()=>{
        const el=document.querySelector<HTMLElement>('#game')!
        for(let n=0;n<4000 && el.dataset.mode!=='result';n++)(window as unknown as Hand).framesBy(40)
      })
      await advance(page,6500)
    }
    expect(await dark(page)).toBe(false)
    expect(said).toBe(true)
  })
  test('in a park that was never dark, nothing comes back on',async({page})=>{
    await page.locator('#modes').click()
    await page.locator('[data-mode="rush"]').click()
    expect(await dark(page)).toBe(false)
    for(let n=0;n<7;n++){
      await advance(page,400)
      await page.keyboard.press('Enter')
      expect(await page.locator('#impact').textContent()).not.toMatch(/back on/i)
      await page.evaluate(()=>{
        const el=document.querySelector<HTMLElement>('#game')!
        for(let n=0;n<4000 && el.dataset.mode!=='result';n++)(window as unknown as Hand).framesBy(40)
      })
    }
  })
})

test('the cap limits who you face, saves, and trims the opponent list',async({page})=>{
  await open(page,'?mode=bat')
  await expect(page.locator('#scout b')).toContainText(/ · Amateur · Fastball/)
  await page.locator('#modes').click()
  await page.locator('#pitcher-cap').selectOption('0')
  await page.locator('[data-mode="game"]').click()
  await expect(page.locator('#game-level option')).toHaveText(['Rookie'])
  await page.locator('#resume').click()
  await advance(page,64)
  await expect(page.locator('#scout b')).toContainText(/ · Rookie · Fastball$/)
  expect(await page.evaluate(()=>localStorage.getItem('dbl.pitcherCap'))).toBe('0')
  await page.locator('#modes').click()
  await page.locator('#pitcher-cap').selectOption('3')
  await page.locator('[data-mode="game"]').click()
  await expect(page.locator('#game-level option')).toHaveCount(4)
  await page.locator('#game-level').selectOption('3')
  await page.locator('#game-length').selectOption('6')
  await page.locator('#play-ball').click()
  await expect(page.locator('#target')).toHaveText('▲ 1 of 6')
})

test('fixed puzzles still throw the house ball',async({page})=>{
  for(const query of ['?seed=1002','?mode=rush','?mode=practice','?daily']){
    await open(page,query)
    await expect(page.locator('#scout b')).toContainText('lb')
    await expect(page.locator('#grudge')).toBeHidden()
  }
})

for(const size of [{width:1280,height:800},{width:390,height:844},{width:844,height:390}]){
  test(`setup and line score fit at ${size.width}×${size.height}`,async({page})=>{
    await page.setViewportSize(size)
    await open(page,'?mode=game',{'dbl.gameLength':'9'})
    // Bowling is the only thing to do here, so it must look like it.
    await expect(page.locator('#swing')).toHaveCSS('background-color','rgb(255, 219, 65)')
    expect(await overlap(page,'#status','#scout')).toBe(false)
    await onePitch(page,'Space')
    expect(await overlap(page,'#status','#scout')).toBe(false)
    for(let n=0;n<70 && !(await page.locator('.line').isVisible());n++)await onePitch(page,'Space')
    for(const b of await page.locator('#verdict button:visible').all())expect((await b.textContent())!.trim()).not.toBe('')
    for(const s of ['.line','#pitch-btn','#board'])await expect(page.locator(s)).toBeInViewport({ratio:.99})
    const clip=await page.evaluate(()=>{
      const t=document.querySelector('.line')!.getBoundingClientRect(),v=document.querySelector('#verdict')!.getBoundingClientRect()
      return t.right>v.right+1||t.left<v.left-1
    })
    expect(clip).toBe(false)
    await page.locator('#modes').click()
    await page.locator('#play-ball').scrollIntoViewIfNeeded()
    await expect(page.locator('#play-ball')).toBeInViewport({ratio:.99})
  })
}

/** Bowl until a fielder comes up with a play and the world stops for it. */
async function offered(page:Page){
  for(let n=0;n<40;n++){
    const open=await page.evaluate(()=>{
      const g=document.querySelector<HTMLElement>('#game')!,hand=window as unknown as Hand
      const key=(code:string)=>window.dispatchEvent(new KeyboardEvent('keydown',{code,cancelable:true}))
      if(g.dataset.mode==='result'){hand.framesBy(900);key('Enter');hand.framesBy(60)}
      if(g.dataset.mode==='ready')key('Space')
      for(let i=0;i<900 && g.dataset.mode!=='result';i++){hand.framesBy(16);if(g.dataset.aim!==undefined)return true}
      return false
    })
    if(open)return
  }
  throw new Error('no play in forty pitches')
}
/** Everything on the page besides the field that a player could see. */
const clutter=(page:Page)=>page.evaluate(()=>[...document.querySelectorAll<HTMLElement>('#game *')].filter(e=>
  !e.closest('#field,#throw') && e.getClientRects().length && getComputedStyle(e).visibility==='visible').map(e=>e.id||e.tagName))
// Read the rendered runner, including fractional ticks, from the flat field's canvas.
const strides=(page:Page)=>page.evaluate(()=>{
  const context=document.querySelector<HTMLCanvasElement>('#field canvas')!.getContext('2d')!
  const fill=context.fill,poses:{x:number,y:number}[]=[]
  context.fill=function(...args:unknown[]){
    if(this.fillStyle==='#42d7e6'){
      const {e:x,f:y}=this.getTransform()
      poses.push({x,y})
    }
    Reflect.apply(fill,this,args)
  }
  try{
    for(let i=0;i<32;i++)(window as unknown as Hand).framesBy(16)
  }finally{context.fill=fill}
  return poses.slice(1).map(({x,y},i)=>Math.hypot(x-poses[i].x,y-poses[i].y))
})
const racing=(page:Page)=>page.locator('#detail').evaluate(e=>e.textContent==='Spare attempt')
/** Is the line drawn under this point? */
const onLine=(page:Page,x:number,y:number)=>page.evaluate(([x,y])=>{
  const c=document.querySelector<HTMLCanvasElement>('#field canvas')!,k=c.width/c.clientWidth
  const [r,g,b]=c.getContext('2d')!.getImageData(Math.round(x!*k),Math.round(y!*k),1,1).data
  return r!>145 && g!>105 && r!>b!+25
},[x,y])
const settle=(page:Page)=>page.evaluate(()=>{for(let i=0;i<900 && document.querySelector<HTMLElement>('#game')!.dataset.mode!=='result';i++)(window as unknown as Hand).framesBy(16)})
test('the runner advances on every display frame as the line follows the drag',async({page})=>{
  await open(page,'?mode=pitch')
  await offered(page)
  expect(await clutter(page)).toEqual([])
  const {width,height}=page.viewportSize()!
  const steps=await strides(page)
  expect(steps).toHaveLength(31)
  expect(Math.min(...steps)).toBeGreaterThan(0)
  expect(Math.max(...steps)).toBeLessThan(Math.min(...steps)*1.5)
  await page.mouse.move(width*.5,height*.4)
  await page.mouse.down()
  for(const u of [.42,.55,.48,.51]){
    await page.mouse.move(width*u,height*.4)
    await advance(page,300)
    expect(await onLine(page,width*u,height*.4),'under the finger at '+u).toBe(true)
    expect(await onLine(page,width*(u-.2),height*.4)).toBe(false)
  }
  expect(await racing(page)).toBe(false)
  await expect(game(page)).toHaveAttribute('data-aim','')
  await page.mouse.up()
  // An excited second tap in the same place.
  await advance(page,160)
  await page.mouse.click(width*.5,height*.4)
  await settle(page)
  await advance(page,700)
  await expect(game(page)).toHaveAttribute('data-mode','result')
  await expect(game(page)).not.toHaveAttribute('data-aim')
  await expect(page.locator('#throw')).toBeHidden()
  await expect(page.locator('#headline')).toBeVisible()
  await expect(page.locator('#board')).toBeVisible()
  // The replay plays the throw. It does not ask for it again.
  await page.keyboard.press('r')
  const asked=await page.evaluate(()=>{
    let asked=false
    for(let i=0;i<700;i++){(window as unknown as Hand).framesBy(16);asked||=document.querySelector<HTMLElement>('#game')!.dataset.aim!==undefined}
    return asked
  })
  expect(asked).toBe(false)
})
test('the arrows and one key can make the throw, and time runs out on a player who does nothing',async({page})=>{
  await open(page,'?mode=pitch',{},.52)
  await offered(page)
  await advance(page,300)
  await page.keyboard.down('ArrowRight');await advance(page,400);await page.keyboard.up('ArrowRight')
  expect(await racing(page)).toBe(false)
  await page.keyboard.press('Space')
  await advance(page,200)
  expect(await racing(page)).toBe(true)
  await settle(page)
  await offered(page)
  await advance(page,2990)
  await expect(game(page)).toHaveAttribute('data-aim','')
  expect(await racing(page)).toBe(false)
  // Cross the deadline, then allow eight ticks for the throwing arm at normal frame intervals.
  for(let i=0;i<5;i++)await advance(page,16)
  expect(await racing(page)).toBe(true)
  await settle(page)
  await advance(page,700)
  expect((await clutter(page)).length).toBeGreaterThan(5)
})
test('a drag the phone takes away does not throw the ball',async({page})=>{
  await open(page,'?mode=pitch')
  await offered(page)
  await advance(page,300)
  const send=(type:string,x:number)=>page.locator('#throw').dispatchEvent(type,{pointerId:7,pointerType:'touch',isPrimary:true,button:0,clientX:x,clientY:200,bubbles:true,cancelable:true})
  // A finger that was already down at pickup was busy with something else.
  await send('pointermove',300);await send('pointerup',300)
  await advance(page,100)
  expect(await racing(page)).toBe(false)
  await send('pointerdown',500);await send('pointermove',560);await send('pointercancel',560);await send('pointerup',560)
  await advance(page,200)
  expect(await racing(page)).toBe(false)
  await send('pointerdown',600);await send('pointerup',600)
  await advance(page,200)
  expect(await racing(page)).toBe(true)
})
test('answering the phone in the middle of a throw does not use up the time',async({page})=>{
  await open(page,'?mode=pitch')
  await offered(page)
  await advance(page,300)
  await page.evaluate(()=>{
    let hidden=true
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden})
    const tell=()=>document.dispatchEvent(new Event('visibilitychange'))
    tell();(window as unknown as Hand).sleep(60000)
    hidden=false;tell()
  })
  await advance(page,300)
  await expect(game(page)).toHaveAttribute('data-aim','')
  expect(await racing(page)).toBe(false)
  await advance(page,2600)
  expect(await racing(page)).toBe(true)
})
test('a Legend can be sent for at once, and is still there next time',async({page})=>{
  await open(page,'?mode=bat')
  await expect(page.locator('#scout')).toContainText('Amateur')
  await page.locator('#modes').click()
  await page.locator('#first-pitcher').selectOption('4')
  await page.keyboard.press('Escape')
  await expect(page.locator('#scout')).toContainText('Legend')
  await page.reload()
  await expect(page.locator('#scout')).toContainText('Legend')
})
test('nothing can be spent while the pitcher still has the ball',async({page})=>{
  await open(page,'?mode=bat')
  await page.keyboard.press('Enter')
  await advance(page,400)
  await expect(page.locator('#cue')).toBeHidden()
  await page.keyboard.down('Space');await page.keyboard.up('Space')
  await expect(page.locator('#swing')).toContainText('Step 1')
  await advance(page,900)
  await expect(page.locator('#cue')).toContainText('Hold at arrows')
  await expect(page.locator('#swing')).toContainText('Step 1')
})
