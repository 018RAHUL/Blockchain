import { Activity, BookOpenText, BriefcaseBusiness, LayoutDashboard, ShieldCheck } from 'lucide-react';
import { shortAddress } from '../../lib/formatters';
export default function Sidebar({ page, setPage, account, count, onHelp }) {
  const links = [['Overview', LayoutDashboard], ['Agreements', BriefcaseBusiness], ['Activity', Activity]];
  return <aside className="sidebar">
    <div className="brand"><div className="brand-mark"><ShieldCheck size={21}/></div><div><b>trustlane</b><span>BUSINESS ESCROW</span></div></div>
    <div className="workspace-label">WORKSPACE</div>
    <nav>{links.map(([name, Icon]) => <button key={name} className={`nav-item ${page === name ? 'active' : ''}`} onClick={() => setPage(name)}><Icon size={18}/>{name}{name === 'Agreements' && <span className="nav-count">{count}</span>}</button>)}</nav>
    <div className="sidebar-bottom"><div className="security-card"><div className="security-icon"><ShieldCheck size={17}/></div><b>Funds stay protected</b><p>Escrow funds are held by the smart contract until the agreed conditions are met.</p></div>
      <button className="nav-item" onClick={onHelp}><BookOpenText size={18}/>Help & guide</button>
      <div className="profile-mini"><div className="avatar">{account ? account.slice(2,4).toUpperCase() : '—'}</div><div><b>{account ? shortAddress(account) : 'Wallet not connected'}</b><small>Connected account</small></div></div>
    </div>
  </aside>;
}
