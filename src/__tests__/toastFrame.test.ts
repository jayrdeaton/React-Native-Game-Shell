import { HEADER_BOTTOM, TOAST_GAP, TOAST_MAX_WIDTH, TOAST_SIDE_MARGIN, toastStackFrame } from '../toastFrame'

// The band every toast sits in: at the top, below the screen's header, capped and centered on a wide window.
describe("the toasts' band", () => {
  const stackWidth = (width: number, frame: { left: number; right: number }) => width - frame.left - frame.right

  it('sits under the corner buttons on a phone, across the width', () => {
    expect(toastStackFrame(375, { left: 0, right: 0 })).toEqual({ left: TOAST_SIDE_MARGIN, marginTop: HEADER_BOTTOM + TOAST_GAP, right: TOAST_SIDE_MARGIN })
  })

  it('clears the corner buttons, whichever kind', () => {
    // MatchChips end 56 down (8 + 48), hud's CornerActionButtons 54 (8 + Paper's 6 margin + 40).
    expect(HEADER_BOTTOM).toBeGreaterThanOrEqual(56)
  })

  it('sits under a header that runs lower', () => {
    expect(toastStackFrame(402, { left: 0, right: 0 }, 120).marginTop).toBe(120 + TOAST_GAP)
  })

  it('never rides up past the corner buttons, whatever a header says', () => {
    expect(toastStackFrame(402, { left: 0, right: 0 }, 10).marginTop).toBe(HEADER_BOTTOM + TOAST_GAP)
  })

  it('keeps clear of each side inset', () => {
    const frame = toastStackFrame(402, { left: 20, right: 10 })
    expect(frame.left).toBe(TOAST_SIDE_MARGIN + 20)
    expect(frame.right).toBe(TOAST_SIDE_MARGIN + 10)
  })

  it('is no wider than the cap on a wide window, centered', () => {
    const frame = toastStackFrame(1024, { left: 0, right: 0 })
    expect(stackWidth(1024, frame)).toBe(TOAST_MAX_WIDTH)
    expect(frame.left).toBe(frame.right)
  })

  it('centers between the insets, not the window, when they differ', () => {
    // A phone on its side with the notch on the left: the band's middle moves right of the window's.
    const frame = toastStackFrame(874, { left: 62, right: 0 })
    expect(stackWidth(874, frame)).toBe(TOAST_MAX_WIDTH)
    expect(frame.left - (TOAST_SIDE_MARGIN + 62)).toBe(frame.right - TOAST_SIDE_MARGIN)
  })

  it('never takes a negative width', () => {
    expect(stackWidth(10, toastStackFrame(10, { left: 0, right: 0 }))).toBe(0)
  })
})
