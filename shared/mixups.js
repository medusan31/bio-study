import { distance, normalize } from './grade.js'
import { TWINS, alsoRight, plain } from './vocab.js'

// How to tell apart two words that are easy to mix up. Shown when a student gives one for the other.
const MIX = [
  ['Mass number', 'Atomic mass', 'Mass number is the protons plus neutrons in one atom, so it is a whole number. Atomic mass is the average for all of an element\'s isotopes, so it is usually a decimal.'],
  ['Atomic number', 'Mass number', 'Atomic number counts only the protons. Mass number counts the protons and the neutrons.'],
  ['Atomic number', 'Atomic mass', 'Atomic number counts the protons, so it is a whole number. Atomic mass is the average mass of the element\'s isotopes, so it is usually a decimal.'],
  ['Independent variable', 'Dependent variable', 'The independent variable is what you change. The dependent variable is what you measure.'],
  ['Control variable', 'Control group', 'A control variable is a condition you keep the same for every group. The control group is the group that doesn\'t get the change being tested.'],
  ['Hypothesis', 'Prediction', 'A hypothesis is a testable if/then statement. A prediction is the result you expect to see in one test.'],
  ['Data', 'Conclusion', 'Data are what you measured or observed. A conclusion says what the data show.'],
  ['Groups/Families', 'Period', 'Groups are the columns of the periodic table. Periods are the rows.'],
  ['Element', 'Compound', 'An element has only one kind of atom. A compound has two or more elements bonded together.'],
  ['Ionic bond', 'Covalent bond', 'In an ionic bond, electrons move from one atom to another. In a covalent bond, atoms share electrons.'],
  ['Cohesion', 'Adhesion', 'Cohesion is attraction between molecules of the same substance. Adhesion is attraction between different substances.'],
  ['Solute', 'Solvent', 'The solute is what gets dissolved. The solvent does the dissolving.'],
  ['Solution', 'Suspension', 'In a solution, the particles are dissolved. In a suspension, the pieces are mixed in but don\'t dissolve.'],
  ['Acid', 'Base', 'An acid has more H⁺ and a pH below 7. A base has more OH⁻ and a pH above 7.'],
  ['Monomer', 'Polymer', 'A monomer is one small unit. A polymer is a long chain of those units.'],
  ['Dehydration synthesis', 'Hydrolysis', 'Dehydration synthesis joins molecules and releases water. Hydrolysis uses water to break them apart.'],
  ['Nucleic acid', 'Nucleotide', 'A nucleotide is one unit. A nucleic acid, such as DNA, is a long chain of nucleotides.'],
  ['Protein', 'Amino acid', 'An amino acid is one unit. A protein is made of one or more chains of amino acids.'],
  ['Reactant', 'Product', 'Reactants go into a reaction. Products come out of it.'],
  ['Enzyme', 'Substrate', 'The enzyme speeds up the reaction. The substrate is the reactant that binds to it.'],
  ['Catalyst', 'Enzyme', 'A catalyst is anything that speeds up a reaction without being used up. An enzyme is a catalyst that living things make.'],
  ['Population', 'Community', 'A population is one species in an area. A community is all the different populations living there.'],
  ['Community', 'Ecosystem', 'A community is only the living things. An ecosystem also includes the nonliving parts.'],
  ['Biotic factor', 'Abiotic factor', 'Biotic factors are living or once living. Abiotic factors are nonliving, such as sunlight and water.'],
  ['Weather', 'Climate', 'Weather is what happens day to day. Climate is the usual pattern over many years.'],
  ['Greenhouse effect', 'Greenhouse gas', 'A greenhouse gas is a gas that holds in heat. The greenhouse effect is the warming those gases cause.'],
  ['Canopy', 'Understory', 'The canopy is the leafy top layer of a forest. The understory is the shaded layer below it.'],
  ['Photic zone', 'Aphotic zone', 'The photic zone gets enough sunlight for photosynthesis. The aphotic zone is below it and is dark.'],
  ['Autotroph', 'Heterotroph', 'Autotrophs/producers make their own food. Heterotrophs/consumers get food by eating other living things.'],
  ['Photosynthesis', 'Chemosynthesis', 'Photosynthesis uses energy from light. Chemosynthesis uses energy from chemicals.'],
  ['Photosynthesis', 'Cellular respiration', 'Photosynthesis uses light energy to make sugar. Cellular respiration breaks down sugar to release energy cells can use.'],
  ['Decomposer', 'Scavenger', 'A scavenger eats the bodies of dead animals. A decomposer breaks dead matter down chemically and returns nutrients to the soil.'],
  ['Food chain', 'Food web', 'A food chain is one path of energy. A food web shows all the connected paths.'],
  ['Nitrogen fixation', 'Denitrification', 'Nitrogen fixation turns nitrogen gas from the air into forms plants can use. Denitrification turns nitrates back into nitrogen gas.'],
  ['Population density', 'Population distribution', 'Density is how many individuals live in each unit of area. Distribution is how they are spaced out.'],
  ['Immigration', 'Emigration', 'Immigration is moving into an area. Emigration is moving out. Think "in" and "exit."'],
  ['Exponential growth', 'Logistic growth', 'Exponential growth keeps getting faster. Logistic growth slows down and levels off at the carrying capacity.'],
  ['Density-dependent limiting factor', 'Density-independent limiting factor', 'Density-dependent factors have a stronger effect in a crowded population. Density-independent factors have a similar effect at any density.'],
  ['Habitat', 'Niche', 'A habitat is where an organism lives. Its niche also includes how it lives there, such as what it eats.'],
  ['Mutualism', 'Commensalism', 'In mutualism, both species benefit. In commensalism, one benefits and the other isn\'t helped or harmed.'],
  ['Commensalism', 'Parasitism', 'In commensalism, the other species isn\'t harmed. In parasitism, the host is harmed.'],
  ['Mutualism', 'Parasitism', 'In mutualism, both species benefit. In parasitism, one benefits and the other is harmed.'],
  ['Primary succession', 'Secondary succession', 'Primary succession starts with no soil. Secondary succession starts where soil is still there.'],
  ['Pioneer species', 'Climax community', 'Pioneer species are the first to arrive. A climax community is the stable one that comes later.'],
  ['Species diversity', 'Genetic diversity', 'Species diversity is the variety of species in an area. Genetic diversity is the variety of genes.'],
  ['Species diversity', 'Ecosystem diversity', 'Species diversity is the variety of species in an area. Ecosystem diversity is the variety of habitats and ecosystems.'],
  ['Climate change', 'Global warming', 'Global warming is the rise in average temperature. Climate change also includes other shifts, such as in rainfall and storms.'],
  ['Renewable resource', 'Nonrenewable resource', 'A renewable resource can be replaced as fast as it is used, if people are careful. A nonrenewable one can\'t be replaced in a reasonable time.'],
]
const same = t => TWINS[t] || t

/** One or two sentences on how two words differ, if the pair is easy to mix up. */
export const differ = (a, b) => MIX.find(([x, y]) => [x, y].includes(same(a.term)) && [x, y].includes(same(b.term)) && same(a.term) !== same(b.term))?.[2]

/** The word a student typed, if it is one from the vocab bank. A small typo is okay, and of two close words, the one with the same first letter wins. */
export function meant(input, words) {
  const said = normalize(input); if (said.length < 3) return
  const names = [...words.map(w => [w, normalize(plain(w))]), ...words.flatMap(w => alsoRight(w).map(t => [w, normalize(t)]))], exact = names.find(([, t]) => t === said || t + 's' === said)
  if (exact) return exact[0]
  const near = names.map(([w, t]) => [w, distance(said, t) + (t[0] === said[0] ? 0 : .5), t.length]).sort((a, b) => a[1] - b[1])[0]
  if (Math.floor(near[1]) <= (near[2] >= 9 ? 2 : near[2] >= 6 ? 1 : 0)) return near[0]
}
export { MIX }
