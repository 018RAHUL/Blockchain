import { ArrowLeft, ArrowUpRight, Check, Clock3, LockKeyhole, RefreshCw, ShieldCheck } from 'lucide-react';
import StatusBadge from '../StatusBadge';
import { formatDate, formatEth, shortAddress, MILESTONE_STATUS, hashText } from '../../lib/formatters';
export default function AgreementDetails({ row, account, busy, transact, contract, onBack }) {
  if (!row) return null;
  const { id, a, m } = row; const meta = JSON.parse(localStorage.getItem(`agreement-${id}`) || '{}');
  const buyer = a.buyer.toLowerCase() === account.toLowerCase(); const provider = a.provider.toLowerCase() === account.toLowerCase();
  const status = Number(a.status); const milestone = Number(m.status);
  const action = (label, fn) => () => transact(label, fn);
  const submitWork = () => { const cid = window.prompt('Deliverable CID or URL', 'ipfs://demo-deliverable'); if (cid) transact('Submit deliverable', () => contract.submitMilestone(id, 0, hashText(cid), cid)); };
  const raiseDispute = () => { const cid = window.prompt('Evidence CID or URL', 'ipfs://demo-evidence'); if (cid) transact('Raise dispute', () => contract.raiseDispute(id, 0, hashText(cid), cid)); };
  return <div className="detail-layout"><section className="panel detail-main"><button className="back-link" onClick={onBack}><ArrowLeft size={15}/>All agreements</button><div className="detail-heading"><div><span className="muted-id">AG-{String(id).padStart(5,'0')}</span><h2>{meta.title || `Business agreement #${id}`}</h2><p>{meta.description || 'Agreement terms are anchored on-chain by their cryptographic hash.'}</p></div><StatusBadge status={status}/></div>
    <div className="detail-stats"><div><small>AGREEMENT VALUE</small><b>{formatEth(a.totalAmount)}</b></div><div><small>REMAINING IN ESCROW</small><b>{formatEth(a.remainingEscrow)}</b></div><div><small>DEADLINE</small><b>{formatDate(a.deadline)}</b></div></div><div className="section-divider"/><h3>Milestone · Full payment</h3><div className="milestone-card"><div className="milestone-top"><div><b>{formatEth(m.amount)}</b><small>Due {formatDate(m.dueDate)}</small></div><span className="status-badge info">{MILESTONE_STATUS[milestone] || 'Unknown'}</span></div><div className="progress-track"><div style={{width: [5,6,7].includes(milestone) ? '100%' : milestone === 2 ? '68%' : '20%'}}/></div><div className="milestone-foot"><span>Single-payment agreement</span><span>{Number(m.revisionsUsed)} / {Number(a.maxRevisions)} revisions used</span></div></div>
    <div className="action-area"><h3>Available actions</h3>{!account ? <p className="muted">Connect your wallet to interact.</p> : <div className="action-buttons">
      {status === 0 && provider && <button className="btn btn-primary" disabled={busy} onClick={action('Accept agreement', () => contract.acceptAgreement(id))}><Check size={16}/>Accept agreement</button>}
      {status === 1 && buyer && <button className="btn btn-primary" disabled={busy} onClick={action('Fund escrow', () => contract.fundAgreement(id, { value: a.totalAmount }))}><LockKeyhole size={16}/>Fund {formatEth(a.totalAmount)}</button>}
      {status === 2 && provider && milestone === 0 && <button className="btn btn-primary" disabled={busy} onClick={action('Start work', () => contract.startMilestone(id, 0))}>Start work</button>}
      {status === 2 && provider && [1,3].includes(milestone) && <button className="btn btn-primary" disabled={busy} onClick={submitWork}><ArrowUpRight size={16}/>Submit deliverable</button>}
      {status === 2 && buyer && milestone === 2 && <><button className="btn btn-primary" disabled={busy} onClick={action('Approve and release', () => contract.approveMilestone(id, 0))}><Check size={16}/>Approve & release</button><button className="btn btn-outline" disabled={busy} onClick={action('Request revision', () => contract.requestRevision(id, 0))}><RefreshCw size={16}/>Request revision</button></>}
      {status === 2 && milestone === 2 && <button className="btn btn-outline" disabled={busy} onClick={raiseDispute}><ShieldCheck size={16}/>Raise dispute</button>}
      {status === 2 && provider && milestone === 2 && <button className="btn btn-outline" disabled={busy} onClick={action('Claim after review period', () => contract.claimPaymentAfterReviewPeriod(id, 0))}><Clock3 size={16}/>Claim after review period</button>}
      {status === 2 && buyer && [0,1,3].includes(milestone) && <button className="btn btn-outline danger" disabled={busy} onClick={action('Claim deadline refund', () => contract.claimRefundAfterDeadline(id, 0))}>Claim deadline refund</button>}
      {status === 0 && buyer && <button className="btn btn-outline danger" disabled={busy} onClick={action('Cancel agreement', () => contract.cancelAgreement(id))}>Cancel agreement</button>}
      {!((status === 0 && (buyer || provider)) || (status === 1 && buyer) || (status === 2 && (buyer || provider))) && <p className="muted">No actions available for this wallet at the current agreement stage.</p>}
    </div>}</div></section>
    <aside className="panel side-info"><h3>Agreement details</h3><Info label="Buyer" value={shortAddress(a.buyer)}/><Info label="Provider" value={shortAddress(a.provider)}/><Info label="Assigned arbiter" value={shortAddress(a.arbiter)}/><Info label="Payment asset" value="Native ETH"/><Info label="Review period" value={`${Number(a.reviewPeriod)/3600} hours`}/><Info label="On-chain ID" value={`Agreement #${id}`}/><div className="hash-box"><small>AGREEMENT TERMS HASH</small><code>{a.agreementHash}</code></div></aside>
  </div>;
}
function Info({ label, value }) { return <div className="info-row"><span>{label}</span><b>{value}</b></div>; }
