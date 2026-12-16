import { TOAST_MAX_WIDTH, TOAST_SIDE_CLEARANCE, TOAST_TOP, toastStackFrame } from '../toastFrame'

// The band every toast sits in: at the top, between the corner buttons, capped and centered on a wide window.
describe("the toasts' band", () => {
  const stackWidth = (width: number, frame: { left: number; right: number }) => width - frame.left - frame.right

  it('sits between the corner buttons on a phone, level with them', () => {
    expect(toastStackFrame(402, { left: 0, right: 0 })).toEqual({ left: TOAST_SIDE_CLEARANCE, marginTop: TOAST_TOP, right: TOAST_SIDE_CLEARANCE })
  })

  it('clears the corner buttons, whichever kind', () => {
    // MatchChips end 56 in (8 + 48), hud's CornerActionButtons 54 (8 + Paper's 6 margin + 40).
    expect(TOAST_SIDE_CLEARANCE).toBeGreaterThanOrEqual(56)
  })

  it('keeps clear of each side inset', () => {
    const frame = toastStackFrame(402, { left: 20, right: 10 })
    expect(frame.left).toBe(TOAST_SIDE_CLEARANCE + 20)
    expect(frame.right).toBe(TOAST_SIDE_CLEARANCE + 10)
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
    expect(frame.left - (TOAST_SIDE_CLEARANCE + 62)).toBe(frame.right - TOAST_SIDE_CLEARANCE)
  })

  it('never takes a negative width', () => {
    expect(stackWidth(100, toastStackFrame(100, { left: 0, right: 0 }))).toBe(0)
  })
})
