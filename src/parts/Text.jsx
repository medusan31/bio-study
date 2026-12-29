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

/**
 * Whether a click in a box that opens and closes should toggle it. The whole box counts, except for links and buttons
 * inside it, and except when the student was selecting text. `head` is the box's own heading, which always counts.
 */
export function boxClick(e, head) {
  const at = e.target.closest('a,button,summary,input,select,textarea,label')
  if (at && e.currentTarget.contains(at)) return at.matches(head) && at.parentElement === e.currentTarget
  return !String(getSelection())
}
