import {defineConfig} from '@playwright/test'

export default defineConfig({
  testDir:'./browser', workers:1, timeout:60000,
  use:{channel:process.env.PLAYWRIGHT_CHANNEL||'chrome',launchOptions:{args:['--enable-unsafe-swiftshader']}}
})
