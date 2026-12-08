import { CheckCircle2, CircleDashed, Clock3, AlertTriangle, XCircle } from 'lucide-react';
const styles = [ ['Created','neutral',CircleDashed], ['Accepted','info',CheckCircle2], ['Active','info',Clock3], ['Disputed','warning',AlertTriangle], ['Completed','success',CheckCircle2], ['Refunded','neutral',CheckCircle2], ['Cancelled','danger',XCircle] ];
export default function StatusBadge({ status = 0 }) {
  const [label, tone, Icon] = styles[Number(status)] || styles[0];
  return <span className={`status-badge ${tone}`}><Icon size={13}/>{label}</span>;
}
