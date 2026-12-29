// Two species that share a place, for the species interactions simulator. The numbers are made up to show each pattern clearly.
export const YEARS = 60

/**
 * `names` are plural, and `effects` says what the relationship does to each species. `full` is a crowded population of each one, and `most` is where its slider ends.
 * `grow` gives the change per year for populations a and b.
 */
export const KINDS = {
  predation: {
    title: 'Predator and prey', names: ['hares', 'lynx'], effects: ['Harmed', 'Benefits'], about: 'Lynx hunt hares for food.', start: [40, 12], full: [60, 25], most: [100, 40],
    grow: (a, b) => { const eaten = .06 * a / (1 + .018 * a); return [a * (.9 * (1 - a / 120) - (a && eaten * b / a)), b * (.38 * eaten - .45)] },
  },
  competition: {
    title: 'Competition', names: ['gray squirrels', 'red squirrels'], effects: ['Harmed', 'Harmed'], about: 'Both need the same nuts and seeds, and there aren\'t enough for everyone.', start: [15, 60], full: [100, 80], most: [100, 100],
    grow: (a, b) => [.5 * a * (1 - (a + .5 * b) / 100), .5 * b * (1 - (b + 1.1 * a) / 80)],
  },
  mutualism: {
    title: 'Mutualism', names: ['clownfish', 'sea anemones'], effects: ['Benefits', 'Benefits'], about: 'Each one protects the other.', start: [10, 15], full: [100, 85], most: [100, 100],
    grow: (a, b) => [.45 * a * (1 - a / (49 + .6 * b)), .4 * b * (1 - b / (45 + .4 * a))],
  },
  commensalism: {
    title: 'Commensalism', names: ['egrets', 'cattle'], effects: ['Benefits', 'Not affected'], about: 'Egrets are birds that eat the insects cattle stir up. The cattle aren\'t helped or harmed.', start: [10, 20], full: [80, 100], most: [100, 100],
    grow: (a, b) => [.5 * a * (1 - a / (20 + .6 * b)), .35 * b * (1 - b / 100)],
  },
  parasitism: {
    title: 'Parasitism', names: ['ticks', 'deer'], effects: ['Benefits', 'Harmed'], about: 'Ticks live on deer and drink their blood.', start: [10, 60], full: [75, 100], most: [100, 100], times: [100, 1],
    grow: (a, b) => [a * (.012 * b - .4 - .006 * a), .5 * b * (1 - b / 100) - .002 * a * b],
  },
}

/** Each factor says what share of a population dies. `crowd` is how full the area is, from 0 to 1. */
export const DEPENDENT = {
  disease: { name: 'Disease', share: crowd => .8 * Math.min(1, crowd), did: 'The disease killed' },
  food: { name: 'Food shortage', share: crowd => crowd > .4 ? 1 - .4 / crowd : 0, did: 'The food shortage killed' },
}
export const INDEPENDENT = {
  freeze: { name: 'Hard freeze', share: () => .6, did: 'The freeze killed' },
  fire: { name: 'Wildfire', share: () => .75, did: 'The wildfire killed' },
}

/**
 * Run the years. `dep` is a density-dependent factor that hits one species (`who`), and `ind` is a density-independent one that hits both.
 * Returns the points to draw, what each factor did, and the year each species died out (or null).
 */
export function run({ kind, start, dep, depYear, who, ind, indYear }) {
  const { grow, full } = KINDS[kind], STEP = 50, pts = [[[0, start[0]]], [[0, start[1]]]], hits = [], gone = [null, null]
  let n = [...start]
  const hit = (i, factor, type, year) => {
    if (!n[i]) return
    const share = factor.share(n[i] / full[i]), before = n[i]
    n[i] = before * (1 - share); pts[i].push([year, before], [year, n[i]]); hits.push({ i, type, factor, before, share, crowd: before / full[i], year })
  }
  for (let t = 0; t <= YEARS * STEP; t++) {
    const year = t / STEP
    if (dep && year === depYear) hit(who, DEPENDENT[dep], 'dep', year)
    if (ind && year === indYear) [0, 1].forEach(i => hit(i, INDEPENDENT[ind], 'ind', year))
    if (t && t % 25 === 0) [0, 1].forEach(i => pts[i].push([year, n[i]]))
    const d = grow(...n)
    n = n.map((x, i) => { const y = Math.max(0, x + d[i] / STEP); if (y < .5) { if (x && gone[i] === null) gone[i] = year; return 0 } return y })
  }
  return { pts, hits, gone, end: n }
}
