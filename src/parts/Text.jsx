import { Fragment } from 'react'

/** Shows **bold** and *italic* from the study content. */
export function Rich({ children }) {
  return String(children).split(/(\*\*.+?\*\*|\*.+?\*)/g).map((s, i) =>
    s.startsWith('**') ? <strong key={i}>{s.slice(2, -2)}</strong> : s.length > 2 && s.startsWith('*') && s.endsWith('*') ? <em key={i}>{s.slice(1, -1)}</em> : <Fragment key={i}>{s}</Fragment>)
}

/** "Autotroph/producer" can wrap after the slash, so it fits in a narrow button. */
export const Slash = ({ children }) => children.split('/').map((s, i) => <Fragment key={i}>{i > 0 && <>/<wbr /></>}{s}</Fragment>)

export function Table({ rows }) {
  return <div className="scroll"><table className={rows[0].length > 3 ? 'stack' : ''}>
    <thead><tr>{rows[0].map((x, i) => <th key={i} scope="col"><Rich>{x}</Rich></th>)}</tr></thead>
    <tbody>{rows.slice(1).map((r, i) => <tr key={i}>{r.map((x, j) => <td key={j} data-l={rows[0][j]}><Rich>{x}</Rich></td>)}</tr>)}</tbody>
  </table></div>
}
