// Draws my last 24 days on GitHub as a string of Christmas lights.
// A light is on when I contributed that day. No dependencies, Node 20+.
//
//   GITHUB_TOKEN=... node .github/luzes.mjs <login> <output-folder>

import { mkdir, writeFile } from 'node:fs/promises'

const [login, outDir = 'dist'] = process.argv.slice(2)
if (!login) throw new Error('Usage: node luzes.mjs <login> [output-folder]')

const DAYS = 24
const SWAGS = 4
const WIDTH = 840
const HEIGHT = 64
const TOP = 6
const SAG = 22
const COLORS = ['#e0564f', '#e5a93c', '#2f9e6e']
const WIRE = '#8b949e'

const swag = WIDTH / SWAGS
const perSwag = DAYS / SWAGS

function bulb(day, index) {
  const t = ((index % perSwag) + 0.5) / perSwag
  const x = (Math.floor(index / perSwag) + t) * swag
  const y = TOP + SAG * 4 * t * (1 - t)
  const tilt = (t - 0.5) * 24
  const color = COLORS[index % COLORS.length]
  const glass = 'M-3 5C-8 11-5.5 19 0 21C5.5 19 8 11 3 5Z'
  const light = day.contributionCount
    ? `<g class="on" style="animation-delay:${-(index * 1.7) % 5}s"><path d="${glass}" fill="${color}"/></g>`
    : `<path d="${glass}" fill="none" stroke="${WIRE}" stroke-width="1.2"/>`
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${tilt.toFixed(1)})">${light}<rect x="-3" width="6" height="6" rx="1.5" fill="${WIRE}"/></g>`
}

function render(days) {
  const wire = `M0 ${TOP}` + `q${swag / 2} ${SAG * 2} ${swag} 0`.repeat(SWAGS)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}" role="img" aria-label="String of Christmas lights">
<style>
@media (prefers-reduced-motion:no-preference){.on{animation:twinkle 5s ease-in-out infinite}}
@keyframes twinkle{50%{opacity:.55}}
</style>
<path d="${wire}" fill="none" stroke="${WIRE}" stroke-width="1.5"/>
${days.map(bulb).join('\n')}
</svg>
`
}

async function fetchDays() {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      query: `query($login: String!) { user(login: $login) { contributionsCollection { contributionCalendar {
        weeks { contributionDays { contributionCount } } } } } }`,
      variables: { login },
    }),
  })
  const body = await response.json()
  if (!response.ok || body.errors || !body.data?.user) {
    throw new Error(`GitHub API ${response.status}: ${JSON.stringify(body.errors ?? body)}`)
  }
  const { weeks } = body.data.user.contributionsCollection.contributionCalendar
  return weeks.flatMap((week) => week.contributionDays).slice(-DAYS)
}

const days = await fetchDays()
await mkdir(outDir, { recursive: true })
await writeFile(`${outDir}/luzes.svg`, render(days))
