// The periodic table, and the class rule for reading rings and valence electrons from it.
const LIST = `H Hydrogen 1.008,He Helium 4.0026,Li Lithium 6.94,Be Beryllium 9.0122,B Boron 10.81,C Carbon 12.011,N Nitrogen 14.007,O Oxygen 15.999,F Fluorine 18.998,Ne Neon 20.180,
Na Sodium 22.990,Mg Magnesium 24.305,Al Aluminum 26.982,Si Silicon 28.085,P Phosphorus 30.974,S Sulfur 32.06,Cl Chlorine 35.45,Ar Argon 39.95,K Potassium 39.098,Ca Calcium 40.078,
Sc Scandium 44.956,Ti Titanium 47.867,V Vanadium 50.942,Cr Chromium 51.996,Mn Manganese 54.938,Fe Iron 55.845,Co Cobalt 58.933,Ni Nickel 58.693,Cu Copper 63.546,Zn Zinc 65.38,
Ga Gallium 69.723,Ge Germanium 72.630,As Arsenic 74.922,Se Selenium 78.971,Br Bromine 79.904,Kr Krypton 83.798,Rb Rubidium 85.468,Sr Strontium 87.62,Y Yttrium 88.906,Zr Zirconium 91.224,
Nb Niobium 92.906,Mo Molybdenum 95.95,Tc Technetium [97],Ru Ruthenium 101.07,Rh Rhodium 102.91,Pd Palladium 106.42,Ag Silver 107.87,Cd Cadmium 112.41,In Indium 114.82,Sn Tin 118.71,
Sb Antimony 121.76,Te Tellurium 127.60,I Iodine 126.90,Xe Xenon 131.29,Cs Cesium 132.91,Ba Barium 137.33,La Lanthanum 138.91,Ce Cerium 140.12,Pr Praseodymium 140.91,Nd Neodymium 144.24,
Pm Promethium [145],Sm Samarium 150.36,Eu Europium 151.96,Gd Gadolinium 157.25,Tb Terbium 158.93,Dy Dysprosium 162.50,Ho Holmium 164.93,Er Erbium 167.26,Tm Thulium 168.93,Yb Ytterbium 173.05,
Lu Lutetium 174.97,Hf Hafnium 178.49,Ta Tantalum 180.95,W Tungsten 183.84,Re Rhenium 186.21,Os Osmium 190.23,Ir Iridium 192.22,Pt Platinum 195.08,Au Gold 196.97,Hg Mercury 200.59,
Tl Thallium 204.38,Pb Lead 207.2,Bi Bismuth 208.98,Po Polonium [209],At Astatine [210],Rn Radon [222],Fr Francium [223],Ra Radium [226],Ac Actinium [227],Th Thorium 232.04,
Pa Protactinium 231.04,U Uranium 238.03,Np Neptunium [237],Pu Plutonium [244],Am Americium [243],Cm Curium [247],Bk Berkelium [247],Cf Californium [251],Es Einsteinium [252],Fm Fermium [257],
Md Mendelevium [258],No Nobelium [259],Lr Lawrencium [262],Rf Rutherfordium [267],Db Dubnium [268],Sg Seaborgium [269],Bh Bohrium [270],Hs Hassium [269],Mt Meitnerium [277],Ds Darmstadtium [281],
Rg Roentgenium [282],Cn Copernicium [285],Nh Nihonium [286],Fl Flerovium [290],Mc Moscovium [290],Lv Livermorium [293],Ts Tennessine [294],Og Oganesson [294]`

const NOBLE = [0, 2, 10, 18, 36, 54, 86, 118]
const NONMETALS = [1, 6, 7, 8, 15, 16, 34], METALLOIDS = [5, 14, 32, 33, 51, 52], UNKNOWN = [109, 110, 111, 113, 114, 115, 116, 117, 118]
export const KINDS = { alkali: 'Alkali metals', earth: 'Alkaline earth metals', transition: 'Transition metals', other: 'Other metals', metalloid: 'Metalloids', nonmetal: 'Nonmetals', halogen: 'Halogens', noble: 'Noble gases', lanthanide: 'Rare earth metals (lanthanides)', actinide: 'Actinides', unknown: 'Not known for certain' }
const kindOf = (z, period, group, below) => UNKNOWN.includes(z) ? 'unknown' : below ? (period === 6 ? 'lanthanide' : 'actinide') : NONMETALS.includes(z) ? 'nonmetal' : METALLOIDS.includes(z) ? 'metalloid'
  : { 1: 'alkali', 2: 'earth', 17: 'halogen', 18: 'noble' }[group] || (group < 13 ? 'transition' : 'other')
export const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII']

// Electrons in each ring. These atoms don't follow the usual filling order.
const ODD = { 24: '2 8 13 1', 29: '2 8 18 1', 41: '2 8 18 12 1', 42: '2 8 18 13 1', 44: '2 8 18 15 1', 45: '2 8 18 16 1', 46: '2 8 18 18', 47: '2 8 18 18 1', 57: '2 8 18 18 9 2', 58: '2 8 18 19 9 2', 64: '2 8 18 25 9 2', 78: '2 8 18 32 17 1', 79: '2 8 18 32 18 1', 89: '2 8 18 32 18 9 2', 90: '2 8 18 32 18 10 2', 91: '2 8 18 32 20 9 2', 92: '2 8 18 32 21 9 2', 93: '2 8 18 32 22 9 2', 96: '2 8 18 32 25 9 2', 103: '2 8 18 32 32 8 3' }
const FILL = [[1, 2], [2, 2], [2, 6], [3, 2], [3, 6], [4, 2], [3, 10], [4, 6], [5, 2], [4, 10], [5, 6], [6, 2], [4, 14], [5, 10], [6, 6], [7, 2], [5, 14], [6, 10], [7, 6]]
function rings(z) {
  if (ODD[z]) return ODD[z].split(' ').map(Number)
  const r = []
  for (const [n, size] of FILL) { if (!z) break; const k = Math.min(size, z); r[n - 1] = (r[n - 1] || 0) + k; z -= k }
  return r
}

/** The class rule: 1, 2, then 3 for groups 3 to 13, then 4 to 8. */
export const columnValence = group => group <= 2 ? group : group <= 13 ? 3 : group - 10

export const elements = LIST.split(',').map((x, i) => {
  const [symbol, name, mass] = x.trim().split(' '), z = i + 1, period = NOBLE.findIndex(n => z <= n), left = z - NOBLE[period - 1], right = NOBLE[period] - z
  // The two rows below the table: elements 57 to 71 and 89 to 103.
  const below = period > 5 && left >= 3 && left <= 17
  const group = below ? 3 : right < (period === 1 ? 1 : period < 4 ? 6 : 16) ? 18 - right : left
  return { z, symbol, name, mass, period, group, below: below ? left - 3 : null, valence: z === 2 ? 2 : columnValence(group), main: group < 3 || group > 12, rings: rings(z), kind: kindOf(z, period, group, below) }
})

/** Elements that a number of rings and valence electrons points to without any doubt. */
export const findable = elements.filter(e => e.main && e.z !== 2 && e.period < 7 && !(e.valence === 3 && e.period > 3))
