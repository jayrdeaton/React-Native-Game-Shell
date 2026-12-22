import { useOptionalPack } from '../PackContext'

// Whether the pack's Stage is dark whatever the theme (PackDefinition.stageDark: AtlasTastic's globe in space), so what
// a screen draws straight on it is light in light mode too. False without a Stage, or over a Backdrop, which wins over
// one and has the pack's own `foreground`. Read with no pack too: a game's own tests draw MatchChips outside one.
export function useStageDark(): boolean {
  const pack = useOptionalPack()
  return !!pack?.stageDark && !!pack.Stage && !pack.Backdrop
}
