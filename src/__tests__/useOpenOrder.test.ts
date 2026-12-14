import { renderHook } from '@testing-library/react-native'

import { useOpenOrder } from '../hooks/useOpenOrder'

describe('useOpenOrder', () => {
  it('puts the menu opened last on top, a closed zone at 0, and a zone opening another menu on top again', async () => {
    const { result, rerender } = await renderHook(({ ids }: { ids: (string | null)[] }) => useOpenOrder(ids), { initialProps: { ids: [null, null, null] } })
    expect(result.current).toEqual([0, 0, 0])

    await rerender({ ids: [null, 'p2-profile', null] })
    expect(result.current).toEqual([0, 1, 0])
    await rerender({ ids: ['shell-players', 'p2-profile', null] })
    expect(result.current).toEqual([2, 1, 0])
    await rerender({ ids: ['shell-players', 'p2-profile', 'p1-profile'] })
    expect(result.current).toEqual([2, 1, 3])

    // Closing one moves the rest down, in the same order
    await rerender({ ids: ['shell-players', null, 'p1-profile'] })
    expect(result.current).toEqual([1, 0, 2])
    // Another menu in the same zone is a new opening
    await rerender({ ids: ['board', null, 'p1-profile'] })
    expect(result.current).toEqual([2, 0, 1])
  })
})
