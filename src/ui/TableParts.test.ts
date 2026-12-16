// Card movement without a browser: a small stand-in for the few DOM calls it makes.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { animateFrom, flyBack, setFlyerLayer } from './TableParts'

interface Fake { name: string; frames: Keyframe[]; parent: Fake | null; children: Fake[]; animation: Record<string, unknown>; classes: Set<string> }
const rect = (left: number, top: number) => ({ left, top, width: 50, height: 70 }) as DOMRect

function fake(name: string, card?: string): Fake & HTMLElement {
  const element = {
    name, frames: [] as Keyframe[], parent: null as Fake | null, children: [] as Fake[], animation: {}, classes: new Set<string>(),
    dataset: { card }, style: { setProperty() {} }, offsetWidth: 50, className: '',
    classList: { add: (value: string) => element.classes.add(value), remove: (...values: string[]) => values.forEach(value => element.classes.delete(value)) },
    removeAttribute() {}, getBoundingClientRect: () => rect(10, 500),
    cloneNode: () => fake('copy', card),
    appendChild: (child: Fake) => { child.parent = element; element.children.push(child) },
    remove: () => { if (element.parent) element.parent.children = element.parent.children.filter(child => child !== element as unknown) },
    querySelectorAll: (query: string) => element.children.filter(child => query.includes(`"${(child as unknown as HTMLElement).dataset.card}"`)),
    animate: (frames: Keyframe[]) => { element.frames = frames; return element.animation },
  }
  return element as unknown as Fake & HTMLElement
}

let layer: Fake & HTMLElement
beforeEach(() => {
  layer = fake('layer')
  vi.stubGlobal('document', { createElement: () => fake('back'), body: fake('body') })
  setFlyerLayer(layer)
})
afterEach(() => { setFlyerLayer(null); vi.unstubAllGlobals() })

it('P2-01: the card itself never moves, so it can be pressed while its copy is dealt', () => {
  const card = fake('card', '7D')
  animateFrom(card, rect(200, 100), 320, 55)
  expect(card.frames.length).toBeGreaterThan(0)
  expect(card.frames.filter(frame => frame.transform !== undefined || frame.visibility !== undefined)).toEqual([])
  expect(layer.children.map(child => child.name)).toEqual(['copy'])
  expect(String(layer.children[0].frames[1].transform)).toContain('translate(-190px, 400px)')
})

it('P3-02: flying cards live in the table and are removed when they land or are cancelled', () => {
  flyBack(rect(0, 0), rect(100, 100), 320)
  animateFrom(fake('card', '7D'), rect(200, 100), 320)
  expect(layer.children).toHaveLength(2)
  const [back, copy] = layer.children;
  (back.animation.onfinish as () => void)();
  (copy.animation.oncancel as () => void)()
  expect(layer.children).toHaveLength(0)
})

it('a card that is played before it has landed drops its first copy', () => {
  animateFrom(fake('in the hand', '7D'), rect(200, 100), 320)
  animateFrom(fake('on the pile', '7D'), rect(10, 500), 320)
  expect(layer.children).toHaveLength(1)
})

it('moves nothing when no table is open', () => {
  setFlyerLayer(null)
  const card = fake('card', '7D')
  animateFrom(card, rect(0, 0), 320)
  expect(card.frames).toEqual([])
})
