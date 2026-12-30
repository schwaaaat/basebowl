import {test as base,expect,type Page} from '@playwright/test'
import {pathToFileURL} from 'node:url'

// Channel 07, from hitting the set in the park to watching it. Run `npm run build` first.
// SPOILERS: the answers are below.
const park=pathToFileURL('dist/index.html').href, room=pathToFileURL('dist/channel.html').href
const answers=[[7,10],[4,6,7,10],[7]]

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

/** The Canvas park is quick to draw anywhere, and the set hangs over it just the same. */
async function flat(page:Page){
  await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,type:string,...args:unknown[]){
      return type==='webgl2'?null:Reflect.apply(get,this,[type,...args])
    } as typeof get
  })
}
const mode=(page:Page)=>page.evaluate(()=>document.querySelector<HTMLElement>('#game')!.dataset.mode)
/** One pitch, hit on the first band that lights. */
const swing=(page:Page)=>page.evaluate(async()=>{
  const game=document.querySelector<HTMLElement>('#game')!, cue=document.querySelector<HTMLElement>('#cue')!
  const key=(type:string,code:string)=>document.body.dispatchEvent(new KeyboardEvent(type,{code,key:code==='Space'?' ':code,bubbles:true}))
  const until=async(done:()=>boolean)=>{while(!done())await new Promise(requestAnimationFrame)}
  await until(()=>{
    if(game.dataset.mode!=='pitch'){key('keydown','Enter');key('keyup','Enter')}
    return game.dataset.mode==='pitch'
  })
  await until(()=>cue.dataset.tone==='now' || game.dataset.mode!=='pitch')
  key('keydown','Space')
  await until(()=>/ · Release/.test(cue.textContent!) || game.dataset.mode!=='pitch')
  key('keyup','Space')
  await until(()=>game.dataset.mode!=='pitch')
})
const board=(page:Page)=>page.evaluate(()=>['#runs','#outs','#strikes'].map(s=>document.querySelector(s)?.outerHTML).join())

test('three knocks between plays open it, and the keyboard alone can solve it',async({page})=>{
  // This one plays in real time, so give a busy machine room.
  test.setTimeout(150000)
  await flat(page)
  await page.goto(park+'?mode=bat')
  await expect.poll(()=>mode(page),{timeout:20000}).toBe('ready')
  await page.locator('#modes').click()
  await expect(page.locator('#channel-note')).toBeVisible()
  await expect(page.locator('#channel07')).toBeHidden()
  await page.keyboard.press('Escape')
  const screening=page.locator('#screening'), inside=page.frameLocator('#screening iframe')
  // Knocking on a set that is off does nothing.
  for(let i=0;i<4;i++)await page.keyboard.press('t')
  await expect(screening).toHaveCount(0)
  // Hits put a short on the set. Pitches watched go by do not.
  for(let play=0;play<8 && !await screening.count();play++){
    await swing(page)
    await page.locator('.dbl-crt.on').waitFor({timeout:4000}).catch(()=>{})
    for(let i=0;i<3;i++){await page.keyboard.press('t');await page.waitForTimeout(60)}
    await page.waitForTimeout(700)
  }
  await expect(inside.locator('#tune')).toBeVisible()
  const before=await board(page)

  // A wrong answer says how close it was and keeps the set off.
  await inside.locator('#tune').press('Enter')
  await expect(inside.locator('#word')).toContainText('8 of the 10')
  const standing=new Set<number>()
  for(const answer of answers){
    for(let pin=1;pin<=10;pin++)if(answer.includes(pin)!==standing.has(pin)){
      await inside.locator(`[data-pin="${pin}"]`).press('Space')
      if(standing.has(pin))standing.delete(pin);else standing.add(pin)
    }
    await inside.locator('#tune').press('Enter')
  }
  await expect(inside.locator('#library')).toBeVisible()
  await inside.locator('#play').waitFor()
  for(let i=0;i<3;i++)await page.keyboard.press('Space')
  expect(await mode(page)).toBe('result')
  await page.keyboard.press('Escape')
  await expect(screening).toHaveCount(0)
  expect(await board(page)).toBe(before)

  // It stays solved, and there is a way back in from the title and the modes.
  await page.goto(park)
  await expect(page.locator('#tv')).toBeVisible({timeout:20000})
  await page.goto(park+'?mode=bat')
  await expect.poll(()=>mode(page),{timeout:20000}).toBe('ready')
  await page.locator('#modes').click()
  await page.locator('#channel07').click()
  await expect(inside.locator('#library')).toBeVisible()
  await inside.locator('#back').click()
  await expect(screening).toHaveCount(0)
})

test.describe('by touch',()=>{
  test.use({viewport:{width:390,height:844},hasTouch:true})
  test('taps alone solve it and work the player',async({page})=>{
    await page.goto(room+'#found')
    const standing=new Set<number>()
    for(const answer of answers){
      for(let pin=1;pin<=10;pin++)if(answer.includes(pin)!==standing.has(pin)){
        await page.locator(`[data-pin="${pin}"]`).tap()
        if(standing.has(pin))standing.delete(pin);else standing.add(pin)
      }
      await page.locator('#tune').tap()
    }
    await expect(page.locator('#library')).toBeVisible()
    const first=await page.locator('#name').textContent()
    await page.locator('#next').tap()
    await expect(page.locator('#name')).not.toHaveText(first!)
    await page.locator('#list button').nth(4).tap()
    await expect(page.locator('#list button').nth(4)).toHaveAttribute('aria-current',/./)
    await page.locator('#search').fill('second bowler')
    await expect(page.locator('#list button:visible').first()).toContainText(/second bowler/i)
    // The answer is remembered without the link saying so.
    await page.goto('about:blank')
    await page.goto(room)
    await expect(page.locator('#library')).toBeVisible()
  })
})

for(const [width,height] of [[320,568],[390,844],[568,320],[667,375],[844,390],[768,1024],[1280,800]]){
  test(`every control can be seen and hit at ${width} by ${height}`,async({page})=>{
    await page.setViewportSize({width,height})
    for(const [hash,area] of [['#found','#lock'],['#on','#controls']]){
      await page.goto('about:blank')
      await page.goto(room+hash)
      await expect(page.locator(area)).toBeVisible()
      expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0)
      // A control hidden under its neighbor, off the edge or in a clipped box is not the thing found at its center.
      const lost=await page.evaluate(()=>[...document.querySelectorAll<HTMLElement>('button,input,select')].filter(x=>x.offsetParent && !x.closest('#list')).filter(x=>{
        x.scrollIntoView({block:'nearest'})
        const r=x.getBoundingClientRect(), hit=(dx:number)=>x.contains(document.elementFromPoint(r.x+r.width*dx,r.y+r.height/2))
        return r.width<32 || r.height<(x.id==='seek'?24:38) || !hit(.1) || !hit(.5) || !hit(.9)
      }).map(x=>x.id||x.dataset.pin))
      expect(lost).toEqual([])
    }
  })
}
