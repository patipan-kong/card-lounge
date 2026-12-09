import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { newSavedMatch } from '../match/session'
import { useMatch } from './useMatch'

it('rejects a human card play while paused before applying the action or updating the save', () => {
  const { match } = newSavedMatch('quick', 14)
  const onChange = vi.fn()
  let act: ReturnType<typeof useMatch>['act'] | undefined
  function Probe() {
    act = useMatch(match, { speed: 'normal', paused: true, onChange }).act
    return null
  }
  renderToString(createElement(Probe))

  expect(act!({ type: 'play', seat: 0, card: '3H' })).toBe(false)
  expect(onChange).not.toHaveBeenCalled()
})
