export const Pill = ({ c = 'grey', children }) => <span className={`pill p-${c}`}>{children}</span>
export const Check = ({ s }) => <span className={`ck ${{ done: 'g', active: 'b', warn: 'a', wait: 'e' }[s]}`}>{{ done: '✓', active: '●', warn: '!', wait: '' }[s]}</span>
export const Bar = ({ pct, green }) => <div className={`bar ${green ? 'g' : ''}`}><i style={{ width: `${pct}%` }} /></div>
export const Card = ({ title, right, children, className = '', style }) => (
  <div className={`card ${className}`} style={style}>{title && <h3><span>{title}</span>{right}</h3>}{children}</div>
)
export const STATUS = {
  done: <Pill c="green">Done</Pill>, active: <Pill c="blue">In progress</Pill>,
  wait: <Pill c="grey">Not started</Pill>, warn: <Pill c="amber">Needs attention</Pill>,
}
export const initials = (n) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('')
