import biomes from '../data/biomes.json'
import { BiomeGraph } from './Chart.jsx'
import { Popup } from './Popup.jsx'

/** One climate graph for each land biome, for questions and lessons that ask students to name one. */
export const BiomeButton = ({ about }) => <Popup name="Biome graphs" about={about}>
  <p className="hint">The pink line is the usual temperature, and the band around it shows cooler and warmer places. Solid bars are the precipitation that drier places get each month. Faded bars show how much more wetter places get. You don't need to memorize any numbers.</p>
  <div className="biomes">{biomes.map(b => <BiomeGraph key={b.name} {...b} />)}</div></Popup>
