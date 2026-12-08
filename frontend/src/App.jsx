import { useMemo, useState } from 'react';
import { Activity, ArrowDownLeft, ArrowUpRight, BriefcaseBusiness, CircleDollarSign, Clock3, ShieldCheck } from 'lucide-react';
import Sidebar from './components/layout/Sidebar';
import Topbar from './components/layout/Topbar';
import StatCard from './components/dashboard/StatCard';
import AgreementTable from './components/agreements/AgreementTable';
import AgreementDetails from './components/agreements/AgreementDetails';
import CreateAgreementModal from './components/modals/CreateAgreementModal';
import HelpModal from './components/modals/HelpModal';
import { useEscrow } from './hooks/useEscrow';
import { formatEth, hashText } from './lib/formatters';
import './styles.css';

export default function App() {
  const { account, agreements, loading, busy, notice, setNotice, walletReady, connect, contract, transact, refresh } = useEscrow();
  const [page, setPage] = useState('Overview'); const [filter, setFilter] = useState('All');
  const [selected, setSelected] = useState(null); const [createOpen, setCreateOpen] = useState(false); const [helpOpen, setHelpOpen] = useState(false);
  const stats = useMemo(() => ({
    total: agreements.length,
    active: agreements.filter(({a}) => [1,2,3].includes(Number(a.status))).length,
    locked: agreements.reduce((sum, {a}) => sum + BigInt(a.remainingEscrow), 0n),
    completed: agreements.filter(({a}) => Number(a.status) === 4).length,
  }), [agreements]);
  const selectedRow = agreements.find(({id}) => id === selected);

  const createAgreement = async (form) => {
    if (!walletReady) { setNotice('Connect MetaMask before creating an agreement.'); return false; }
    if (!/^0x[a-fA-F0-9]{40}$/.test(form.provider)) { setNotice('Enter a valid provider wallet address.'); return false; }
    if (form.provider.toLowerCase() === account.toLowerCase()) { setNotice('Provider must be a different wallet.'); return false; }
    const deadline = Math.floor(new Date(form.deadline).getTime() / 1000);
    if (!deadline || deadline <= Math.floor(Date.now()/1000)) { setNotice('Choose a future deadline.'); return false; }
    try {
      const { ethers } = await import('ethers');
      const amount = ethers.parseEther(form.amount);
      const terms = JSON.stringify({ title: form.title, description: form.description, buyer: account, provider: form.provider, amount: form.amount, deadline, reviewPeriod: Number(form.reviewPeriod)*3600, maxRevisions: Number(form.maxRevisions) });
      const input = { provider: form.provider, token: ethers.ZeroAddress, totalAmount: amount, deadline, reviewPeriod: Number(form.reviewPeriod)*3600, maxRevisions: Number(form.maxRevisions), mode: 0, agreementHash: hashText(terms), milestones: [{ amount, dueDate: deadline }] };
      const succeeded = await transact('Create agreement', () => contract.createAgreement(input));
      if (!succeeded) return false;
      const id = Number(await contract.agreementCount());
      localStorage.setItem(`agreement-${id}`, JSON.stringify({ title: form.title, description: form.description, terms }));
      return true;
    } catch (error) { setNotice(error.shortMessage || error.reason || error.message || 'Could not create agreement.'); return false; }
  };

  const pageTitle = selectedRow ? 'Agreement details' : page;
  return <div className="app-shell">
    <Sidebar page={page} setPage={(next) => { setPage(next); setSelected(null); }} account={account} count={agreements.length} onHelp={() => setHelpOpen(true)}/>
    <main className="main"><Topbar title={pageTitle} account={account} onConnect={connect} onCreate={() => setCreateOpen(true)}/>
      {notice && <div className="notice-bar"><span>{notice}</span><button onClick={() => setNotice('')}>Dismiss</button></div>}
      {selectedRow ? <AgreementDetails row={selectedRow} account={account} busy={busy} transact={transact} contract={contract} onBack={() => setSelected(null)}/> : <>
        {page === 'Overview' && <>
          <section className="welcome-strip"><div><span className="eyebrow">GOOD TO SEE YOU</span><h2>Business deals, with trust built in.</h2><p>Create agreements, protect payments and keep every transaction transparent.</p></div><div className="welcome-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="shield-illustration"><ShieldCheck size={42}/></div></div></section>
          <div className="stats-grid"><StatCard label="Total agreements" value={stats.total} hint="All on-chain agreements" icon={BriefcaseBusiness}/><StatCard label="In progress" value={stats.active} hint="Awaiting the next action" icon={Activity} tone="blue"/><StatCard label="Funds in escrow" value={formatEth(stats.locked)} hint="Currently locked in contracts" icon={CircleDollarSign} tone="green"/><StatCard label="Completed" value={stats.completed} hint="Successfully settled" icon={ArrowUpRight} tone="amber"/></div>
        </>}
        {page === 'Activity' && <section className="panel activity-intro"><div className="stat-icon blue"><Clock3 size={20}/></div><div><h2>On-chain activity</h2><p>Activity is reflected through the agreement records below. Select an agreement to inspect its current state and available actions.</p></div></section>}
        <AgreementTable agreements={agreements} onSelect={setSelected} filter={filter} setFilter={setFilter}/>
        {loading && <div className="loading-line">Refreshing on-chain agreements…</div>}
      </>}
      <footer>Trustlane prototype <span>•</span> Smart-contract state is authoritative <span>•</span> Use test funds only</footer>
    </main>
    <CreateAgreementModal open={createOpen} onClose={() => setCreateOpen(false)} onSubmit={createAgreement} busy={busy} walletReady={walletReady}/>
    <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)}/>
  </div>;
}
