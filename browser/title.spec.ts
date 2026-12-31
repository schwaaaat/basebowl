import {test,expect} from '@playwright/test'
import {pathToFileURL} from 'node:url'

const url=pathToFileURL('dist/index.html').href
test('static title preserves settings and defers game code until Play',async({page})=>{
 const errors:string[]=[],requests:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 page.on('request',r=>{if(r.url().endsWith('/game.js'))requests.push(r.url())})
 await page.addInitScript(()=>Object.defineProperty(navigator,'gpu',{value:undefined}))
 await page.goto(url)
 await expect(page.locator('#still')).toBeVisible()
 await page.locator('#options').click()
 await page.locator('#volume').fill('36')
 await page.locator('#mute').check()
 await page.locator('#quality').selectOption('Low')
 await page.reload()
 await page.locator('#options').click()
 await expect(page.locator('#volume')).toHaveValue('36')
 await expect(page.locator('#mute')).toBeChecked()
 await expect(page.locator('#quality')).toHaveValue('Low')
 await page.keyboard.press('Escape')
 expect(requests).toHaveLength(0)
 await page.locator('#play').click()
 await expect(page.locator('#swing')).toBeEnabled({timeout:15000})
 expect(requests).toHaveLength(1)
 await expect(page.locator('#sound')).toHaveAttribute('aria-pressed','true')
 expect(errors).toEqual([])
})

test('mobile menu supports reduced motion, touch and controller navigation',async({browser})=>{
 const page=await browser.newPage({hasTouch:true,viewport:{width:390,height:844},reducedMotion:'reduce'})
 await page.addInitScript(()=>{
   Object.defineProperty(navigator,'getGamepads',{value:()=>[{
     axes:[0,0],buttons:Array.from({length:16},(_,i)=>({pressed:String(i)===document.body.dataset.pad}))
   }]})
 })
 await page.goto(url)
 await expect(page.locator('#play')).toBeVisible({timeout:15000})
 await page.locator('#how').tap()
 await expect(page.locator('#rules')).toBeVisible()
 await page.locator('#back').tap()
 await page.evaluate(()=>document.body.dataset.pad='13')
 await expect(page.locator('#options')).toBeFocused()
 await page.evaluate(()=>document.body.dataset.pad='0')
 await expect(page.locator('#settings')).toBeVisible()
 await page.close()
})

test('every mode has a way back to the title, and a game under way asks first',async({page})=>{
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url+'?mode=pitch')
 await expect(page.locator('#swing')).toBeEnabled({timeout:15000})
 await page.locator('#modes').click()
 await page.locator('#to-title').click()
 await expect(page.locator('#play')).toBeVisible({timeout:15000})
 expect(page.url()).toBe(url)
 // Straight to the menu, and the menu still starts a game.
 await expect(page.locator('#skip')).toBeHidden()
 await page.locator('#play-game').click()
 await expect(page.locator('#pitch-btn')).toBeEnabled({timeout:15000})
 await page.keyboard.press('Space')
 await expect(page.locator('#game')).not.toHaveAttribute('data-mode','ready')
 await page.locator('#help').click()
 const leave=page.locator('#to-title')
 await leave.click()
 await expect(leave).toHaveText('Leave this game? Press again')
 // Thinking better of it puts the question away.
 await page.keyboard.press('Escape')
 await page.locator('#help').click()
 await expect(leave).toHaveText('Title screen')
 await leave.focus()
 await page.keyboard.press('Enter');await page.keyboard.press('Enter')
 await expect(page.locator('#play')).toBeVisible({timeout:15000})
 expect(errors).toEqual([])
})
