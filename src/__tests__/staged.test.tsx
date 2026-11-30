import { act, cleanup, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'

import { Staged } from '../components/Staged'

// The parts of a long page as they come: some with the screen, more once those are on it. The frames and idle moments are the
// test's to run.

const rendered = jest.fn()
function Part({ id }: { id: string }) {
  rendered(id)
  return <Text testID='part'>{id}</Text>
}
const parts = (...ids: string[]) => ids.map((id) => <Part key={id} id={id} />)
const shown = () =>
  screen
    .queryAllByTestId('part')
    .map((part) => part.props.children)
    .join('')

const originals = { requestIdleCallback: globalThis.requestIdleCallback, cancelIdleCallback: globalThis.cancelIdleCallback, requestAnimationFrame: globalThis.requestAnimationFrame, cancelAnimationFrame: globalThis.cancelAnimationFrame }
let frames: FrameRequestCallback[] = []
let idle: (() => void) | undefined
const runFrame = () => act(async () => frames.splice(0).forEach((frame) => frame(0)))
// What's drawn reaching the screen (two frames), then an idle moment
const step = async () => {
  await runFrame()
  await runFrame()
  await act(async () => idle?.())
}

beforeEach(() => {
  rendered.mockClear()
  frames = []
  idle = undefined
  globalThis.requestAnimationFrame = (callback) => frames.push(callback)
  globalThis.cancelAnimationFrame = jest.fn()
  globalThis.requestIdleCallback = jest.fn((run: () => void) => {
    idle = run
    return 7
  }) as unknown as typeof requestIdleCallback
  globalThis.cancelIdleCallback = jest.fn()
})
// Unmounts first (the library's own cleanup runs after this), so what's pending is cancelled through the stubs
afterEach(async () => {
  await cleanup()
  Object.assign(globalThis, originals)
})

it('draws the first parts with the screen and the rest a few at a time, then asks for no more', async () => {
  await render(
    <Staged first={2} step={2}>
      {parts('a', 'b', 'c', 'd', 'e')}
    </Staged>
  )
  expect(shown()).toBe('ab')
  await step()
  expect(shown()).toBe('abcd')
  await step()
  expect(shown()).toBe('abcde')
  expect(globalThis.requestIdleCallback).toHaveBeenCalledTimes(2)
})

// On Android parts handed over before the screen has drawn are built before it can
it('waits for what is drawn to reach the screen before asking for an idle moment', async () => {
  await render(<Staged>{parts('a', 'b')}</Staged>)
  await runFrame()
  expect(globalThis.requestIdleCallback).not.toHaveBeenCalled()
  await runFrame()
  expect(globalThis.requestIdleCallback).toHaveBeenCalledTimes(1)
})

it('never renders a part again as the ones after it come', async () => {
  await render(<Staged>{parts('a', 'b', 'c')}</Staged>)
  await step()
  await step()
  expect(rendered.mock.calls.flat()).toEqual(['a', 'b', 'c'])
})

it('counts the parts of nested lists and skips the empty ones', async () => {
  await render(
    <Staged first={2}>
      {null}
      {parts('a', 'b')}
      {false}
      <Part id='c' />
    </Staged>
  )
  expect(shown()).toBe('ab')
  await step()
  expect(shown()).toBe('abc')
})

it('starts over under a new key, as another list takes its place', async () => {
  const list = (key: string, ...ids: string[]) => <Staged key={key}>{parts(...ids)}</Staged>
  const { rerender } = await render(list('all', 'a', 'b'))
  await step()
  await rerender(list('one', 'b'))
  expect(shown()).toBe('b')
  await rerender(list('all', 'a', 'b'))
  expect(shown()).toBe('a')
})

it('cancels the pending frame or idle moment as it goes', async () => {
  await (await render(<Staged>{parts('a', 'b')}</Staged>)).unmount()
  expect(globalThis.cancelAnimationFrame).toHaveBeenCalledWith(1)
  expect(globalThis.cancelIdleCallback).not.toHaveBeenCalled()

  const { unmount } = await render(<Staged>{parts('a', 'b')}</Staged>)
  await runFrame()
  await runFrame()
  await unmount()
  expect(globalThis.cancelIdleCallback).toHaveBeenCalledWith(7)
})

it('draws the rest on the frames alone where there are no idle callbacks (Safari)', async () => {
  delete (globalThis as { requestIdleCallback?: unknown }).requestIdleCallback
  await render(<Staged>{parts('a', 'b')}</Staged>)
  await runFrame()
  expect(shown()).toBe('a')
  await runFrame()
  expect(shown()).toBe('ab')
})
