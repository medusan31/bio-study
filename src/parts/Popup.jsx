import { useEffect, useRef, useState } from 'react'

/** A button that opens a reference panel over the page. The question can be repeated inside, because the panel may cover it. */
export function Popup({ name, about, children }) {
  const [open, setOpen] = useState(false), box = useRef(), opener = useRef()
  useEffect(() => { if (open) box.current?.focus({ preventScroll: true }) }, [open])
  const close = () => { setOpen(false); opener.current?.focus({ preventScroll: true }) }
  return <><button ref={opener} className="btn alt table-open" aria-expanded={open} onClick={() => setOpen(!open)}>{name}</button>{open && <section className="table-pop" ref={box} tabIndex="-1" role="dialog" aria-label={name} onKeyDown={e => e.key === 'Escape' && close()}>
    <div className="bar"><b>{name}</b><button className="link" onClick={close}>Close</button></div>
    {about && <p className="about">{about}</p>}{children}</section>}</>
}
