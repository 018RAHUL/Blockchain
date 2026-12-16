import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Wallet, BriefcaseBusiness, FileText, ShieldCheck, Clock3, CircleCheck,
  ArrowUpRight, RefreshCw, Activity, LockKeyhole, ArrowRight,
  AlertCircle, MessageSquareText, Plus, FolderKanban, Users, Coins,
  Search, Code2, Layers3, ChevronRight, ExternalLink
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatEther } from 'ethers';

import { useEscrow } from '../hooks/useEscrow';
import { shortAddress } from '../lib/format';

const STATUS_LABELS = ['Created', 'Accepted', 'Active', 'Disputed', 'Completed', 'Refunded', 'Cancelled'];
const ACTIVE_PROJECT_STATUSES = new Set(['Created', 'Funded', 'InProgress', 'Submitted', 'RevisionRequested', 'Disputed']);
const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000')
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

function readField(value, ...keys) {
  for (const key of keys) {
    if (value?.[key] !== undefined && value?.[key] !== null) return value[key];
  }
  return undefined;
}

function asNumber(value) {
  try { return Number(value ?? 0); } catch { return 0; }
}

function formatAmount(value) {
  try {
    return `${Number(formatEther(value ?? 0n)).toLocaleString(undefined, { maximumFractionDigits: 4 })} ETH`;
  } catch {
    return '—';
  }
}

function formatProjectAmount(value) {
  if (value === undefined || value === null || value === '') return 'Amount not set';
  const amount = Number(value);
  return Number.isFinite(amount) ? `${amount.toLocaleString()} ETH` : String(value);
}

function formatDate(value) {
  if (!value) return 'Date not available';
  const date = typeof value === 'number' || typeof value === 'bigint'
    ? new Date(Number(value) * 1000)
    : new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date not available';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function projectStatusLabel(status) {
  return String(status || 'Created').replace(/([a-z])([A-Z])/g, '$1 $2');
}

export default function Dashboard() {
  const chain = useEscrow();
  const [agreements, setAgreements] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loadingAgreements, setLoadingAgreements] = useState(false);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [agreementError, setAgreementError] = useState('');
  const [projectError, setProjectError] = useState('');
  const [projectTab, setProjectTab] = useState('Active');

  const loadAgreements = useCallback(async () => {
    if (!chain.contract || !chain.account) {
      setAgreements([]);
      return;
    }

    setLoadingAgreements(true);
    setAgreementError('');
    try {
      const countValue = await chain.contract.agreementCount();
      const count = Math.min(asNumber(countValue), 500);
      const records = [];
      const account = chain.account.toLowerCase();

      for (let id = count; id >= 1 && records.length < 100; id -= 1) {
        try {
          const raw = await chain.contract.getAgreement(id);
          const buyer = readField(raw, 'buyer');
          const provider = readField(raw, 'provider');
          const arbiter = readField(raw, 'arbiter', 'arbitrator');

          if (![buyer, provider, arbiter].some((address) =>
            typeof address === 'string' && address.toLowerCase() === account
          )) continue;

          const status = asNumber(readField(raw, 'status'));
          records.push({
            id,
            title: `Agreement #${id}`,
            buyer,
            provider,
            arbiter,
            amount: readField(raw, 'totalAmount'),
            remaining: readField(raw, 'remainingEscrow'),
            deadline: readField(raw, 'deadline'),
            status,
            statusLabel: STATUS_LABELS[status] || 'Unknown',
            mode: asNumber(readField(raw, 'mode'))
          });
        } catch (error) {
          console.warn(`Could not load agreement ${id}`, error);
        }
      }
      setAgreements(records);
    } catch (error) {
      console.error('Dashboard agreement loading failed:', error);
      setAgreementError(error.shortMessage || error.message || 'Could not load on-chain agreements.');
    } finally {
      setLoadingAgreements(false);
    }
  }, [chain.contract, chain.account]);

  const loadProjects = useCallback(async () => {
    if (!chain.account) {
      setProjects([]);
      return;
    }
    setLoadingProjects(true);
    setProjectError('');
    try {
      const response = await fetch(`${API_BASE_URL}/api/projects`);
      if (!response.ok) throw new Error(`Projects request failed (${response.status}).`);
      const payload = await response.json();
      const rows = Array.isArray(payload) ? payload : (payload.projects || payload.data || []);
      const wallet = chain.account.toLowerCase();
      const mine = rows.filter((project) =>
        [project.clientWallet, project.freelancerWallet, project.arbiterWallet]
          .some((address) => typeof address === 'string' && address.toLowerCase() === wallet)
      );
      setProjects(mine);
    } catch (error) {
      console.error('Dashboard project loading failed:', error);
      setProjectError(error.message || 'Could not load your projects.');
      setProjects([]);
    } finally {
      setLoadingProjects(false);
    }
  }, [chain.account]);

  const refreshDashboard = useCallback(() => {
    loadAgreements();
    loadProjects();
  }, [loadAgreements, loadProjects]);

  useEffect(() => {
    refreshDashboard();
  }, [refreshDashboard]);

  const stats = useMemo(() => {
    const activeAgreements = agreements.filter((item) => item.status === 1 || item.status === 2 || item.status === 3);
    const escrowWei = activeAgreements.reduce((sum, item) => sum + BigInt(item.remaining ?? 0n), 0n);
    const activeProjects = projects.filter((project) => ACTIVE_PROJECT_STATUSES.has(project.status));
    return {
      activeProjects: activeProjects.length,
      activeEscrows: activeAgreements.length,
      escrow: formatAmount(escrowWei)
    };
  }, [agreements, projects]);

  const visibleProjects = useMemo(() => {
    if (projectTab === 'Active') return projects.filter((project) => ACTIVE_PROJECT_STATUSES.has(project.status));
    if (projectTab === 'In Review') return projects.filter((project) => ['Submitted', 'RevisionRequested'].includes(project.status));
    return projects.filter((project) => ['Completed', 'Refunded', 'Cancelled'].includes(project.status));
  }, [projects, projectTab]);

  const activeAgreements = agreements.filter((item) => item.status === 1 || item.status === 2 || item.status === 3);
  const featuredAgreement = activeAgreements[0];
  const recentAgreements = agreements.slice(0, 4);
  const isLoading = loadingAgreements || loadingProjects;

  return (
    <main className="workspace-page trustlane-dashboard dashboard-reference-layout">
      <section className="dashboard-welcome dashboard-reference-welcome">
        <div className="dashboard-welcome-copy">
          <span className="dashboard-kicker"><ShieldCheck size={15} /> DECENTRALIZED ESCROW PLATFORM</span>
          <h2>Welcome back<span>.</span></h2>
          <p>Build projects, collaborate with trusted people, and secure every payment with blockchain-powered escrow.</p>
          <div className="dashboard-welcome-actions">
            <Link to="/app/projects/new" className="btn btn-primary"><Plus size={16} /> Create New Project</Link>
            <Link to="/app/projects" className="btn btn-secondary"><BriefcaseBusiness size={16} /> Explore Projects</Link>
          </div>
        </div>
        <div className="dashboard-welcome-art dashboard-reference-art" aria-hidden="true">
          <div className="dashboard-art-ring dashboard-art-ring-one" />
          <div className="dashboard-art-ring dashboard-art-ring-two" />
          <div className="dashboard-art-shield"><LockKeyhole size={43} /></div>
          <span className="dashboard-art-caption">SMART CONTRACT · SECURE ESCROW</span>
        </div>
      </section>

      <section className="dashboard-kpi-grid dashboard-reference-kpis">
        <DashboardStat icon={FolderKanban} label="Active Projects" value={loadingProjects ? '…' : stats.activeProjects} note="Your ongoing projects" to="/app/projects" />
        <DashboardStat icon={Layers3} label="Total Proposals" value="—" note="Proposal summary not connected" to="/app/proposals" />
        <DashboardStat icon={ShieldCheck} label="Active Escrows" value={loadingAgreements ? '…' : stats.activeEscrows} note="Accepted, active or disputed" to="/app/my-agreements" />
        <DashboardStat icon={Coins} label="Total Escrow Balance" value={loadingAgreements ? '…' : stats.escrow} note="Remaining funds in active escrow" to="/app/wallet" />
      </section>

      <section className="dashboard-reference-grid">
          <section className="content-card dashboard-active-card dashboard-reference-panel dashboard-grid-active">
            <div className="dashboard-card-heading">
              <div>
                <span className="eyebrow">ON-CHAIN OVERVIEW</span>
                <h3>Active Escrow</h3>
                <p>Track your agreement and milestone progress.</p>
              </div>
              <Link to="/app/my-agreements" className="dashboard-view-all">View Agreement <ArrowUpRight size={15} /></Link>
            </div>
            {agreementError ? (
              <div className="dashboard-inline-state"><AlertCircle size={18} /><span>{agreementError}</span></div>
            ) : featuredAgreement ? (
              <div className="dashboard-featured-escrow">
                <div className="dashboard-featured-escrow-top">
                  <span className="dashboard-featured-icon"><Code2 size={21} /></span>
                  <div className="dashboard-featured-title">
                    <strong>{featuredAgreement.title}</strong>
                    <small>Agreement #TL-{featuredAgreement.id} · {featuredAgreement.buyer ? `Client: ${shortAddress(featuredAgreement.buyer)}` : 'Client not available'}</small>
                  </div>
                  <div className="dashboard-featured-amount"><strong>{formatAmount(featuredAgreement.amount)}</strong><small>Total amount</small></div>
                </div>
                <div className="dashboard-escrow-facts">
                  <span><small>Remaining escrow</small><strong>{formatAmount(featuredAgreement.remaining)}</strong></span>
                  <span><small>Your role</small><strong>{chain.account?.toLowerCase() === featuredAgreement.buyer?.toLowerCase() ? 'Client' : chain.account?.toLowerCase() === featuredAgreement.provider?.toLowerCase() ? 'Freelancer' : 'Arbiter'}</strong></span>
                  <span><small>Deadline</small><strong>{formatDate(featuredAgreement.deadline)}</strong></span>
                  <span><small>Status</small><strong className={`dashboard-status status-${featuredAgreement.statusLabel.toLowerCase()}`}>{featuredAgreement.statusLabel}</strong></span>
                </div>
                <div className="dashboard-featured-actions">
                  <Link to={`/app/agreements/${featuredAgreement.id}?source=my-agreements`} className="btn btn-primary">Open Agreement <ArrowRight size={15} /></Link>
                  <Link to={`/app/messages?agreementId=${featuredAgreement.id}`} className="btn btn-secondary"><MessageSquareText size={15} /> Open Conversation</Link>
                </div>
              </div>
            ) : (
              <div className="dashboard-empty dashboard-reference-empty">
                <span className="dashboard-empty-icon"><ShieldCheck size={23} /></span>
                <strong>{chain.account ? 'No active escrow agreements' : 'Connect your wallet to view escrow'}</strong>
                <p>{chain.account ? 'Once an agreement is accepted and funded, its escrow status will appear here.' : 'Your agreement and escrow information will appear after connecting your wallet.'}</p>
                {!chain.account && <button type="button" className="btn btn-primary" onClick={() => chain.connect().catch(() => {})}><Wallet size={15} /> Connect wallet</button>}
                {chain.account && <Link to="/app/projects" className="dashboard-empty-link">Explore projects <ArrowRight size={15} /></Link>}
              </div>
            )}
          </section>

          <section className="content-card dashboard-projects-panel dashboard-grid-projects">
            <div className="dashboard-card-heading">
              <div><span className="eyebrow">PROJECT SPACE</span><h3>My Projects</h3><p>Projects where your connected wallet is a participant.</p></div>
              <Link to="/app/projects" className="dashboard-view-all">View All <ArrowUpRight size={15} /></Link>
            </div>
            <div className="dashboard-project-tabs" role="tablist" aria-label="Project status">
              {['Active', 'In Review', 'Completed'].map((tab) => (
                <button key={tab} type="button" role="tab" aria-selected={projectTab === tab} className={projectTab === tab ? 'active' : ''} onClick={() => setProjectTab(tab)}>
                  {tab}{tab === 'Active' ? ` (${projects.filter((p) => ACTIVE_PROJECT_STATUSES.has(p.status)).length})` : ''}
                </button>
              ))}
            </div>
            {projectError ? (
              <div className="dashboard-inline-state"><AlertCircle size={18} /><span>{projectError}</span></div>
            ) : loadingProjects ? (
              <div className="dashboard-list-placeholder">Loading your projects…</div>
            ) : visibleProjects.length ? (
              <div className="dashboard-project-list">
                {visibleProjects.slice(0, 4).map((project) => (
                  <Link to="/app/projects" className="dashboard-project-row" key={project._id || project.id}>
                    <span className="dashboard-project-icon"><FolderKanban size={19} /></span>
                    <span className="dashboard-project-info"><strong>{project.title || 'Untitled project'}</strong><small>{project.description || 'No project description available.'}</small></span>
                    <strong className="dashboard-project-amount">{formatProjectAmount(project.amount)}</strong>
                    <span className={`dashboard-project-status status-${String(project.status || 'created').toLowerCase()}`}>{projectStatusLabel(project.status)}</span>
                    <ChevronRight size={16} />
                  </Link>
                ))}
              </div>
            ) : (
              <div className="dashboard-list-placeholder">
                <FolderKanban size={22} />
                <strong>No {projectTab.toLowerCase()} projects found</strong>
                <span>Projects you create or join will appear here.</span>
                <Link to="/app/projects/new" className="dashboard-empty-link">Create a project <ArrowRight size={15} /></Link>
              </div>
            )}
          </section>

          <section className="content-card dashboard-messages-panel dashboard-grid-messages">
            <div className="dashboard-card-heading">
              <div><span className="eyebrow">COMMUNICATION</span><h3>Messages</h3></div>
              <Link to="/app/messages" className="dashboard-view-all">View All <ArrowUpRight size={15} /></Link>
            </div>
            <div className="dashboard-messages-empty">
              <span className="dashboard-message-icon"><MessageSquareText size={21} /></span>
              <strong>Your conversations</strong>
              <p>Open your project conversations to discuss terms, milestones and deliverables.</p>
              <Link to="/app/messages" className="btn btn-secondary">Go to Messages <ArrowRight size={14} /></Link>
            </div>
          </section>

          <section className="content-card dashboard-activity-panel dashboard-grid-activity">
            <div className="dashboard-card-heading">
              <div><span className="eyebrow">LATEST UPDATES</span><h3>Recent Activity</h3></div>
              <Link to="/app/activity" className="dashboard-view-all">View All <ArrowUpRight size={15} /></Link>
            </div>
            {agreementError ? (
              <div className="dashboard-list-placeholder">Activity is unavailable until the blockchain connection is restored.</div>
            ) : recentAgreements.length ? (
              <div className="dashboard-activity-list">
                {recentAgreements.slice(0, 3).map((item) => (
                  <Link to={`/app/agreements/${item.id}?source=my-agreements`} className="dashboard-activity-row" key={item.id}>
                    <span className="dashboard-activity-icon"><Activity size={16} /></span>
                    <span><strong>Agreement #{item.id}</strong><small>Status: {item.statusLabel} · {formatAmount(item.amount)}</small></span>
                    <ArrowUpRight size={14} />
                  </Link>
                ))}
              </div>
            ) : (
              <div className="dashboard-list-placeholder">Your agreement updates will appear here.</div>
            )}
          </section>
      </section>

      <section className="content-card dashboard-workflow-panel">
        <div className="dashboard-workflow-heading"><span className="eyebrow">HOW TRUSTLANE WORKS</span><h3>Project to Contract Workflow</h3><p>From posting a project to starting a protected payment.</p></div>
        <div className="dashboard-workflow-steps">
          <WorkflowStep icon={BriefcaseBusiness} title="Post Project" role="CLIENT" />
          <WorkflowStep icon={Users} title="Receive Proposals" role="FREELANCERS" />
          <WorkflowStep icon={MessageSquareText} title="Accept / Negotiate" role="BOTH" />
          <WorkflowStep icon={FileText} title="Create Contract" role="SMART CONTRACT" />
          <WorkflowStep icon={Wallet} title="Fund Escrow & Start" role="BLOCKCHAIN" />
        </div>
      </section>

      <section className="dashboard-activity-footer">
        <div><LockKeyhole size={16} /><span>Escrow figures are calculated from the connected smart contract. Project records are loaded from the backend.</span></div>
        <div className="dashboard-footer-actions">
          <button type="button" className="dashboard-refresh" onClick={refreshDashboard} disabled={isLoading}>
            <RefreshCw size={15} className={isLoading ? 'is-spinning' : ''} /> Refresh
          </button>
          <span className={`dashboard-connection ${chain.account ? 'connected' : ''}`}><i />{chain.account ? `Connected · ${shortAddress(chain.account)}` : 'Wallet not connected'}</span>
        </div>
      </section>
    </main>
  );
}

function DashboardStat({ icon: Icon, label, value, note, to }) {
  return (
    <Link to={to} className="dashboard-kpi-card dashboard-reference-kpi">
      <div className="dashboard-kpi-top"><span>{label}</span><i><Icon size={19} /></i></div>
      <strong>{value}</strong>
      <small>{note}</small>
    </Link>
  );
}

function WorkflowStep({ icon: Icon, title, role }) {
  return (
    <div className="dashboard-workflow-step">
      <span className="dashboard-workflow-icon"><Icon size={20} /></span>
      <strong>{title}</strong>
      <small>{role}</small>
    </div>
  );
}
