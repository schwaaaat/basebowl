import test from 'node:test'
import assert from 'node:assert/strict'
import {
  sideBySide,
  BOWLING_CLIPS,
  CLIP_DURATION_MS,
  createBowlingScreen,
  renderBowlingFrame,
  type BowlingClip,
} from '../src/bowlingScreen'

/** Lightweight recording Canvas2D mock so we can exercise renderBowlingFrame in headless Node. */
function makeMockContext() {
  const ops: string[] = []
  const texts: string[] = []
  const gradient = () => ({ addColorStop: () => {} })
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    font: '',
    textAlign: 'start',
    textBaseline: 'alphabetic',
    save: () => ops.push('save'),
    restore: () => ops.push('restore'),
    clearRect: () => ops.push('clearRect'),
    fillRect: () => ops.push('fillRect'),
    strokeRect: () => ops.push('strokeRect'),
    beginPath: () => ops.push('beginPath'),
    closePath: () => ops.push('closePath'),
    moveTo: () => {},
    lineTo: () => {},
    bezierCurveTo: () => {},
    quadraticCurveTo: () => {},
    arc: () => {},
    ellipse: () => {},
    fill: () => ops.push('fill'),
    stroke: () => ops.push('stroke'),
    clip: () => ops.push('clip'),
    translate: () => {},
    rotate: () => {},
    scale: () => {},
    createLinearGradient: gradient,
    createRadialGradient: gradient,
    fillText: (text: string) => {
      ops.push('fillText')
      texts.push(String(text))
    },
    strokeText: (text: string) => {
      ops.push('strokeText')
      texts.push(String(text))
    },
  }
  return { ctx: ctx as unknown as CanvasRenderingContext2D, ops, texts }
}

/** Minimal DOM shim to verify style injection, reduced-motion static rendering, dismiss, and dispose. */
function withFakeDom(reducedMotion: boolean, fn: (env: {
  host: HTMLElement
  headChildren: unknown[]
  rafCount: () => number
  fillTextCalls: string[]
  clearAll: () => void
}) => void) {
  const prevDoc = globalThis.document
  const prevWin = globalThis.window
  const prevRaf = globalThis.requestAnimationFrame
  const prevCaf = globalThis.cancelAnimationFrame

  const headChildren: FakeElement[] = []
  const byId = new Map<string, FakeElement>()
  const fillTextCalls: string[] = []
  let rafCalls = 0

  class FakeClassList {
    private set = new Set<string>()
    add(c: string) {
      this.set.add(c)
    }
    remove(c: string) {
      this.set.delete(c)
    }
    contains(c: string) {
      return this.set.has(c)
    }
  }

  class FakeElement {
    tagName: string
    id = ''
    className = ''
    textContent = ''
    width = 0
    height = 0
    dataset: Record<string, string> = {}
    attrs = new Map<string, string>()
    children: FakeElement[] = []
    parent: FakeElement | null = null
    classList = new FakeClassList()

    constructor(tag: string) {
      this.tagName = tag.toUpperCase()
    }
    setAttribute(k: string, v: string) {
      this.attrs.set(k, v)
    }
    getAttribute(k: string) {
      return this.attrs.get(k) ?? null
    }
    appendChild(child: FakeElement) {
      child.parent = this
      this.children.push(child)
      if (child.id) byId.set(child.id, child)
      return child
    }
    append(...nodes: FakeElement[]) {
      for (const n of nodes) this.appendChild(n)
    }
    remove() {
      if (!this.parent) return
      const idx = this.parent.children.indexOf(this)
      if (idx >= 0) this.parent.children.splice(idx, 1)
      this.parent = null
    }
    getContext(kind: string) {
      if (kind !== '2d') return null
      const mock = makeMockContext()
      const origFill = mock.ctx.fillText
      mock.ctx.fillText = ((txt: string, x: number, y: number, mw?: number) => {
        fillTextCalls.push(String(txt))
        origFill.call(mock.ctx, txt, x, y, mw)
      }) as CanvasRenderingContext2D['fillText']
      return mock.ctx
    }
  }

  const head = new FakeElement('head')
  const origAppend = head.appendChild.bind(head)
  head.appendChild = (child: FakeElement) => {
    headChildren.push(child)
    return origAppend(child)
  }

  const host = new FakeElement('div')
  const fakeDoc = {
    head,
    getElementById: (id: string) => byId.get(id) ?? null,
    createElement: (tag: string) => new FakeElement(tag),
  }
  const fakeWin = {
    matchMedia: (q: string) => ({
      matches: q.includes('prefers-reduced-motion') ? reducedMotion : false,
    }),
  }

  ;(globalThis as Record<string, unknown>).document = fakeDoc
  ;(globalThis as Record<string, unknown>).window = fakeWin
  ;(globalThis as Record<string, unknown>).requestAnimationFrame = () => {
    rafCalls++
    return rafCalls
  }
  ;(globalThis as Record<string, unknown>).cancelAnimationFrame = () => {}

  const clearAll = () => {
    ;(globalThis as Record<string, unknown>).document = prevDoc
    ;(globalThis as Record<string, unknown>).window = prevWin
    ;(globalThis as Record<string, unknown>).requestAnimationFrame = prevRaf
    ;(globalThis as Record<string, unknown>).cancelAnimationFrame = prevCaf
  }

  try {
    fn({
      host: host as unknown as HTMLElement,
      headChildren,
      rafCount: () => rafCalls,
      fillTextCalls,
      clearAll,
    })
  } finally {
    clearAll()
  }
}

test('exports all 9 bowling clips and positive clip duration', () => {
  assert.equal(BOWLING_CLIPS.length, 9)
  assert.deepEqual([...BOWLING_CLIPS], ['clear', 'turkey', 'death', 'foul', 'split', 'twin', 'homer', 'out', 'dive'])
  assert.ok(CLIP_DURATION_MS >= 2000 && CLIP_DURATION_MS <= 3500)
})

test('renderBowlingFrame renders every clip cleanly across start, peak, and CRT power-off zap', () => {
  for (const clip of BOWLING_CLIPS) {
    for (const t of [0, 0.04, 0.35, 0.72, 0.96, 1]) {
      const { ctx, ops } = makeMockContext()
      renderBowlingFrame(ctx, clip, t, 360, 270, { seed: 42, count: 3 })
      assert.ok(ops.includes('clearRect'), `${clip} at t=${t} clears frame`)
      assert.ok(ops.includes('fillRect'), `${clip} at t=${t} draws pixels`)
    }
  }
})

test('renderBowlingFrame honors custom headline, subtitle, and homer count bonus', () => {
  const { ctx, texts } = makeMockContext()
  renderBowlingFrame(ctx, 'homer', 0.74, 360, 270, {
    seed: 99,
    headline: 'DIEHARD!!',
    count: 5,
  })
  assert.ok(texts.some((s) => s.includes('DIEHARD!!')))
  assert.ok(texts.some((s) => s.includes('+5 DIEHARD FAN BONUS')))

  const splitMock = makeMockContext()
  renderBowlingFrame(splitMock.ctx, 'split', 0.72, 360, 270, {
    headline: '7-10 SPLIT',
    subtitle: 'GOOD LUCK',
  })
  assert.ok(splitMock.texts.some((s) => s.includes('GOOD LUCK')))
})

test('createBowlingScreen is headless-safe in Node and handles play, dismiss, and dispose', () => {
  const screen = createBowlingScreen(undefined as unknown as HTMLElement)
  assert.equal(screen.isActive(), false)
  screen.play('clear', { seed: 7 })
  assert.equal(screen.isActive(), true)
  screen.dismiss()
  assert.equal(screen.isActive(), false)
  screen.dispose()
  // Playing after dispose is a clean no-op
  screen.play('turkey')
  assert.equal(screen.isActive(), false)
})

test('DOM controller injects scoped CRT CSS once, supports pointer-events: none, dismiss and dispose', () => {
  withFakeDom(false, ({ host, headChildren, rafCount }) => {
    const a = createBowlingScreen(host)
    const b = createBowlingScreen(host)
    assert.equal(headChildren.length, 1, 'injects CRT <style> exactly once')
    const cssText = (headChildren[0] as { textContent: string }).textContent
    assert.ok(cssText.includes('pointer-events:none'), 'overlay never steals gameplay input')

    a.play('clear', { seed: 123 })
    assert.equal(a.isActive(), true)
    assert.ok(rafCount() >= 1, 'animates via requestAnimationFrame when motion is enabled')

    a.dismiss()
    assert.equal(a.isActive(), false)

    a.dispose()
    b.dispose()
    assert.equal((host as unknown as { children: unknown[] }).children.length, 0, 'removes CRT nodes on dispose')
  })
})

test('prefers-reduced-motion renders static peak hero frame without starting RAF animation loop', () => {
  withFakeDom(true, ({ host, rafCount, fillTextCalls }) => {
    const screen = createBowlingScreen(host)
    const clips: BowlingClip[] = ['clear', 'death', 'dive']
    for (const clip of clips) {
      screen.play(clip, { seed: 7 })
      assert.equal(screen.isActive(), true)
      assert.equal(rafCount(), 0, 'never starts RAF strobe loop under prefers-reduced-motion')
    }
    assert.ok(fillTextCalls.some((s) => s.includes('ALL TEN!!')))
    assert.ok(fillTextCalls.some((s) => s.includes('KILLED BY PITCH')))
    assert.ok(fillTextCalls.some((s) => s.includes('SAFE!!')))
    screen.dispose()
  })
})

test('only neighbors on one rack row get the staggered collapse and late stamp',()=>{
  for(const pair of [[2,3],[5,4],[8,9],[9,10]])assert.ok(sideBySide(pair))
  for(const leave of [[1,2],[3,4],[6,7],[7,10],[7,8,9],[]])assert.ok(!sideBySide(leave))
  for(const t of [.38,.72]){
    const {ctx,texts}=makeMockContext()
    renderBowlingFrame(ctx,'twin',t,360,270)
    assert.ok(texts.includes('9/11 SPLIT'))
    assert.equal(texts.includes('INSIDE JOB'),t>.61)
  }
})
