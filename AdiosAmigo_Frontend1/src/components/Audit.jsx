import { Card } from './ui.jsx'
export default function Audit({ c }) {
  return (
    <Card title="Audit trail" right={<span className="mute small" style={{ fontWeight: 400 }}>{c.log.length} entries · newest first</span>}>
      <ul className="log">{c.log.map((l, i) => <li key={i}><time>{l.at}</time><span>{l.t}</span></li>)}</ul>
    </Card>
  )
}
