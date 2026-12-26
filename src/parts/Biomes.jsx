import { Popup } from './Popup.jsx'
import { Table } from './Text.jsx'

// Typical values. Real places vary, so each row also has a feature that sets the biome apart.
const BIOMES = [
  ['Biome', 'Temperature', 'Yearly precipitation', 'Look for'],
  ['**Tropical rain forest**', 'About 25 °C all year', '200 cm or more, in every season', 'Tall canopy, more species than anywhere else'],
  ['**Tropical dry forest**', 'About 25 °C all year', '50 to 200 cm, nearly all in one wet season', 'Many trees that store water or drop their leaves'],
  ['**Tropical grassland (savanna)**', '24 to 29 °C all year', '50 to 130 cm, with a long dry season', 'Grasses with only a few scattered trees'],
  ['**Desert**', 'Often very hot days and cool nights', 'Under 25 cm', 'Living things that save water and avoid heat'],
  ['**Temperate grassland**', 'Warm summers, cold winters', '25 to 90 cm', 'Grasses, deep fertile soil, few trees'],
  ['**Temperate woodland and shrubland**', 'Hot summers, mild winters', '30 to 90 cm, mostly in winter', 'Shrubs that survive fire and dry summers'],
  ['**Temperate forest**', 'Warm summers, cold winters', '75 to 150 cm, spread through the year', 'Trees that drop their leaves in fall, soil rich in humus'],
  ['**Northwestern coniferous forest**', 'Mild all year', '150 cm or more', 'Giant conifers, such as redwoods'],
  ['**Boreal forest (taiga)**', 'Long, very cold winters and short, mild summers', '40 to 100 cm', 'Evergreen conifers'],
  ['**Tundra**', 'About −30 °C in winter, 3 to 12 °C in summer', '15 to 25 cm', 'Soil that stays frozen (permafrost), no tall trees'],
]

/** The reference chart on questions that ask students to name a biome. */
export const BiomeButton = ({ about }) => <Popup name="Biome chart" about={about}><p className="hint">These are typical values. You don't need to memorize the numbers.</p><Table rows={BIOMES} /></Popup>
