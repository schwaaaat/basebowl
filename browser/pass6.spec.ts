import {test as base,expect,type Page} from '@playwright/test'
import {pathToFileURL} from 'node:url'

const file=pathToFileURL('dist/index.html').href
const ready=(page:Page)=>expect(page.locator('#game')).toHaveAttribute('data-mode','ready',{timeout:15000})

const test=base.extend({
  page:async({page},use)=>{
    const errors:string[]=[]
    page.on('pageerror',error=>errors.push(error.message))
    page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
    await use(page)
    expect(errors).toEqual([])
  },
})

async function title(page:Page){
  await page.goto(file)
  const skip=page.locator('#skip'), play=page.locator('#play')
  await expect(page.locator('#skip:visible, #play:visible').first()).toBeVisible({timeout:15000})
  if(await skip.isVisible())await skip.click()
  await expect(play).toBeVisible()
  return play
}

for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
  test.describe(`${viewport.width}×${viewport.height}`,()=>{
    test.use({viewport})

    test('Play enters free play from the title',async({page})=>{
      const play=await title(page)
      await play.click()
      await ready(page)
      await expect(page.locator('#daily-tag')).toBeHidden()
      await expect(page.locator('#help')).toBeInViewport()
    })

    test('daily bypasses the title and reads the saved Diehard almanac',async({page})=>{
      await page.addInitScript(()=>localStorage.setItem('dbl.career',JSON.stringify({
        innings:9,totalFanKills:17,bestFanCombo:4,totalFanBonus:13,pitchStrikeouts:2,pitchOuts:6,
      })))
      await page.goto(file+'?daily')
      await ready(page)
      await expect(page.locator('#play')).toBeHidden()
      await expect(page.locator('#daily-tag')).toBeVisible()
      await page.locator('#help').click()
      const ledger=page.locator('#almanac .ledger')
      for(const line of ['Bleacher Casualties 17','Best Pachinko Combo 4','Diehard Bonus 13',
        'Protective netting status: under committee review.','Pitch strikeouts 2','Pitch outs 6']){
        await expect(ledger.getByText(line,{exact:true})).toBeVisible()
      }
    })
  })
}

test('Next Pitch alone takes a strike without swinging',async({page})=>{
  await page.goto(file+'?seed=1')
  await ready(page)
  const pitch=page.locator('#pitch-btn')
  test.skip(await pitch.count()===0,'Separate pitch control has not landed')
  await pitch.click()
  await expect(page.locator('#game')).toHaveAttribute('data-mode','result',{timeout:15000})
  await expect(page.locator('#headline')).toContainText(/called strike|no swing/i)
})

test('Enter starts the next pitch while Space only swings and never advances from ready or result',async({page})=>{
  await page.goto(file+'?seed=1')
  await ready(page)
  // Pressing Space while ready must not pitch or swing.
  await page.keyboard.press('Space')
  await expect(page.locator('#game')).toHaveAttribute('data-mode','ready')
  // Pressing Enter starts the pitch without swinging.
  await page.keyboard.press('Enter')
  await expect(page.locator('#game')).toHaveAttribute('data-mode','pitch')
  await expect(page.locator('#swing')).toContainText(/Hold at arrows/i)
  // Bail cleanly to result, then verify Space cannot accidentally advance to seed 2.
  await page.keyboard.press('Escape')
  await expect(page.locator('#game')).toHaveAttribute('data-mode','result',{timeout:15000})
  await page.waitForTimeout(300)
  await page.keyboard.press('Space')
  await expect(page.locator('#game')).toHaveAttribute('data-mode','result')
  await expect(page.locator('#game')).toHaveAttribute('data-seed','1')
  // Enter advances cleanly to seed 2.
  await page.keyboard.press('Enter')
  await expect(page.locator('#game')).toHaveAttribute('data-mode','pitch')
  await expect(page.locator('#game')).toHaveAttribute('data-seed','2')
})

test('Pitch Mode delivers an upward swipe',async({page})=>{
  const play=await title(page)
  const toggle=page.locator('#play-pitch, #pitch-mode, #pitch-toggle, [data-mode="pitch"]').first()
  if(!await toggle.isVisible()){
    await play.click()
    await ready(page)
  }
  test.skip(await toggle.count()===0,'Pitch Mode has not landed')
  await toggle.click()
  const game=page.locator('#game')
  await expect(game).toHaveAttribute('data-mode',/^(ready|aim|swipe)$/,{timeout:15000})
  const field=await page.locator('#field').boundingBox()
  if(!field)throw new Error('Missing pitching field')
  const x=field.x+field.width/2
  await page.mouse.move(x,field.y+field.height*.72)
  await page.mouse.down()
  await page.mouse.move(x+20,field.y+field.height*.32,{steps:10})
  await page.mouse.up()
  await expect(game).toHaveAttribute('data-mode',/^(pitch|flight|result)$/)
})
