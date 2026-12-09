import type { KeyboardEvent } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { keepModalFocus } from './Overlays'

function dialogKey(shiftKey: boolean, focused: 'first' | 'middle' | 'last') {
  const buttons = Array.from({ length: 3 }, () => ({ focus: vi.fn() }))
  const activeElement = buttons[{ first: 0, middle: 1, last: 2 }[focused]]
  const preventDefault = vi.fn()
  const event = {
    currentTarget: { querySelectorAll: () => buttons, ownerDocument: { activeElement } },
    key: 'Tab', shiftKey, preventDefault,
  } as unknown as KeyboardEvent<HTMLDivElement>
  keepModalFocus(event)
  return { buttons, preventDefault }
}

describe('dialog keyboard navigation', () => {
  it('wraps Shift+Tab from the first control back to the last', () => {
    const { buttons, preventDefault } = dialogKey(true, 'first')
    expect(preventDefault).toHaveBeenCalledOnce()
    expect(buttons[2].focus).toHaveBeenCalledOnce()
  })

  it('wraps Tab from the last control back to the first', () => {
    const { buttons, preventDefault } = dialogKey(false, 'last')
    expect(preventDefault).toHaveBeenCalledOnce()
    expect(buttons[0].focus).toHaveBeenCalledOnce()
  })

  it('leaves normal focus movement between dialog controls to the browser', () => {
    const { preventDefault } = dialogKey(false, 'middle')
    expect(preventDefault).not.toHaveBeenCalled()
  })
})
