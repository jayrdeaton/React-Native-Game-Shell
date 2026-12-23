import { getColorRoles, isDarkColor } from '@rific/auto-paper'

// Ready over a game's own backdrop (GameLoadout.backdrop), where one person's controls rest on the frosted sheet: a pill
// filled with the seat's color (Jay, 2026-12-22, of AtlasTastic: "its outlined in the loadout and hardly readable as
// yellow on light mode"). Its label is white where that reads on the color and black where it doesn't, by the theme's own
// `onPrimary` rule (auto-paper's getColorRoles; isDarkColor alone puts white on orange, 2.2:1). hud's ReadyButton draws
// its pill on `surfaceColor`, so the color is that surface, and `dark` says which label it takes. One press starts the
// round there, so it has no waiting look to tell from a ready one, as each half's Ready does with two or more people.
export const readyFill = (color: string): { surfaceColor: string; dark: boolean } => ({ surfaceColor: color, dark: !isDarkColor(getColorRoles(color, color).onColor) })
