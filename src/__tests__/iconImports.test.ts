import { readdirSync, readFileSync, statSync } from 'fs'
import { join, relative } from 'path'

const SRC = join(__dirname, '..')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return name.startsWith('__') ? [] : sourceFiles(path)
    return /\.tsx?$/.test(name) ? [path] : []
  })
}

// @expo/vector-icons' barrel requires every icon set it has, so a pack that bundles it carries each
// one's fonts and glyph table (2.8 MB of fonts and 275 KB of JavaScript in PuckTastic's Android bundle)
// for the one set the shell loads. A set has an entry of its own.
it('imports one icon set, never the whole @expo/vector-icons barrel', () => {
  const offenders = sourceFiles(SRC)
    .filter((file) => /from '@expo\/vector-icons'/.test(readFileSync(file, 'utf8')))
    .map((file) => relative(SRC, file))
  expect(offenders).toEqual([])
})
