// Draws my GitHub contributions as a wall of Portuguese tiles (azulejos).
// One tile per day, one column per week. No dependencies, Node 20+.
//
//   GITHUB_TOKEN=... node .github/azulejo.mjs <login> <output-folder>

import { mkdir, writeFile } from 'node:fs/promises'

const [login, outDir = 'dist'] = process.argv.slice(2)
if (!login) throw new Error('Usage: node azulejo.mjs <login> [output-folder]')

const WEEKS = 26
const TILE = 46
const GROUT = 1.6
const NAME_ROWS = 5
const WIDTH = WEEKS * TILE
const HEIGHT = (NAME_ROWS + 7) * TILE

const THEMES = {
  light: { glaze: '#eef3f9', shade: '#1f4fa3', paint: '#1f4fa3', ochre: '#f0b429' },
  dark: { glaze: '#12305f', shade: '#04102a', paint: '#dfe9fa', ochre: '#f0b429' },
}

const LEVELS = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
}

// Lettering: center lines of one-cell-thick strokes. A cell is half a tile, letters are 6 cells tall.
const GLYPHS = {
  A: [3, 'M.5 6V1.5A1 1 0 0 1 2.5 1.5V6M.5 3.5H2.5'],
  C: [3, 'M2.5 2V1.5A1 1 0 0 0 .5 1.5V4.5A1 1 0 0 0 2.5 4.5V4'],
  D: [3, 'M.5 .5H1.5A1 1 0 0 1 2.5 1.5V4.5A1 1 0 0 1 1.5 5.5H.5Z'],
  I: [1, 'M.5 0V6'],
  K: [3, 'M.5 0V6M2.5 0V2A1 1 0 0 1 1.5 3H.5M1.5 3A1 1 0 0 1 2.5 4V6'],
  L: [3, 'M.5 0V5.5H3'],
  M: [5, 'M.5 6V.5H1.5A1 1 0 0 1 2.5 1.5V6M2.5 1.5A1 1 0 0 1 4.5 1.5V6'],
  N: [3, 'M.5 6V.5H1.5A1 1 0 0 1 2.5 1.5V6'],
  O: [3, 'M.5 1.5A1 1 0 0 1 2.5 1.5V4.5A1 1 0 0 1 .5 4.5Z'],
}

function lettering(text) {
  let x = 0
  const parts = []
  for (const char of text) {
    if (char === ' ') {
      x += 3
      continue
    }
    const [width, d] = GLYPHS[char]
    parts.push(`<path transform="translate(${x})" d="${d}"/>`)
    x += width + 1
  }
  const cell = TILE / 2
  const left = (WIDTH / cell - (x - 1)) / 2
  return `<g transform="scale(${cell}) translate(${left} 2)" fill="none" stroke="var(--paint)">${parts.join('')}</g>`
}

// Each motif bleeds to the tile edge, so neighbouring days complete each other's pattern.
const T = TILE
const H = TILE / 2
const petals = [[0, 0], [T, 0], [T, T], [0, T]]
  .map(([x, y]) => `M${H} ${H}Q${x} ${H} ${x} ${y}Q${H} ${y} ${H} ${H}`)
  .join('')
const R = 9
const corners =
  `M0 0H${R}A${R} ${R} 0 0 1 0 ${R}Z` +
  `M${T} 0V${R}A${R} ${R} 0 0 1 ${T - R} 0Z` +
  `M${T} ${T}H${T - R}A${R} ${R} 0 0 1 ${T} ${T - R}Z` +
  `M0 ${T}V${T - R}A${R} ${R} 0 0 1 ${R} ${T}Z`
const sides = [[H, 0], [T, H], [H, T], [0, H]]
  .map(([x, y]) => `M${x - 6} ${y}L${x} ${y - 6}L${x + 6} ${y}L${x} ${y + 6}Z`)
  .join('')
const full = `<path fill="var(--paint)" d="M0 0H${T}V${T}H0Z"/>`
const MOTIFS = `
<clipPath id="t"><path d="M0 0H${T}V${T}H0Z"/></clipPath>
<g id="d1"><path fill="var(--paint)" d="${petals}"/></g>
<g id="d2" clip-path="url(#t)"><path fill="var(--paint)" d="${petals}${sides}"/></g>
<g id="d3">${full}<path fill="var(--glaze)" d="${petals}"/></g>
<g id="d4">${full}<path fill="var(--glaze)" d="${petals}"/><path fill="var(--ochre)" d="${corners}"/><circle cx="${H}" cy="${H}" r="7" fill="var(--ochre)"/></g>`

// Handmade tiles never leave the kiln in exactly the same tone.
const tone = (col, row) => [0, 0.015, 0.03, 0.05][(col * 7 + row * 13 + ((col * row) % 5)) % 4]

function render(weeks, theme) {
  const tiles = []
  const motifs = []
  const lay = (col, row) => {
    const at = `x="${col * TILE}" y="${row * TILE}" width="${TILE}" height="${TILE}"`
    tiles.push(`<rect ${at} fill="var(--glaze)"/>`)
    if (tone(col, row)) tiles.push(`<rect ${at} fill="var(--shade)" opacity="${tone(col, row)}"/>`)
  }

  for (let row = 0; row < NAME_ROWS; row++) for (let col = 0; col < WEEKS; col++) lay(col, row)

  weeks.forEach((week, col) => {
    const uses = week.contributionDays.map((day) => {
      const row = NAME_ROWS + day.weekday
      lay(col, row)
      const level = LEVELS[day.contributionLevel]
      return level ? `<use href="#d${level}" x="${col * TILE}" y="${row * TILE}"/>` : ''
    })
    motifs.push(`<g style="animation-delay:${col * 45}ms">${uses.join('')}</g>`)
  })

  const vars = Object.entries(THEMES[theme]).map(([key, value]) => `--${key}:${value}`).join(';')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}" role="img" aria-label="Dominick Lima">
<style>
svg{${vars}}
@media (prefers-reduced-motion:no-preference){.days g{animation:paint .7s ease-out backwards}}
@keyframes paint{from{opacity:.2}}
</style>
<defs>${MOTIFS}
<pattern id="grid" width="${TILE}" height="${TILE}" patternUnits="userSpaceOnUse"><rect x="${GROUT / 2}" y="${GROUT / 2}" width="${TILE - GROUT}" height="${TILE - GROUT}" rx="1.5" fill="#fff"/></pattern>
<mask id="grout" maskUnits="userSpaceOnUse" x="0" y="0" width="${WIDTH}" height="${HEIGHT}"><path fill="url(#grid)" d="M0 0H${WIDTH}V${HEIGHT}H0Z"/></mask>
</defs>
<g mask="url(#grout)">
${tiles.join('')}
${lettering('DOMINICK LIMA')}
<g class="days">${motifs.join('\n')}</g>
</g>
</svg>
`
}

async function fetchWeeks() {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      query: `query($login: String!) { user(login: $login) { contributionsCollection { contributionCalendar {
        weeks { contributionDays { weekday contributionLevel } } } } } }`,
      variables: { login },
    }),
  })
  const body = await response.json()
  if (!response.ok || body.errors || !body.data?.user) {
    throw new Error(`GitHub API ${response.status}: ${JSON.stringify(body.errors ?? body)}`)
  }
  return body.data.user.contributionsCollection.contributionCalendar.weeks.slice(-WEEKS)
}

const weeks = await fetchWeeks()
await mkdir(outDir, { recursive: true })
for (const theme of Object.keys(THEMES)) {
  await writeFile(`${outDir}/azulejo-${theme}.svg`, render(weeks, theme))
}
