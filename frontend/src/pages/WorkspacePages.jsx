
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { loadWalletAgreements, AGREEMENT_STATUS, ZERO_ADDRESS } from '../lib/agreementService';

import {
  FolderKanban,
  Handshake,
  MessageCircle,
  ShieldAlert,
  Wallet as WalletIcon,
  UserRound,
  Plus,
  ArrowRight,
  Search,
  SlidersHorizontal,
  CalendarDays,
  Coins,
  RefreshCw,
  FileText,
  BriefcaseBusiness
} from 'lucide-react';

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
)
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

function WorkspaceHeader({ eyebrow, title, description, action }) {
  return (
    <div className="card-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h2>{title}</h2>
        <p className="muted">{description}</p>
      </div>
      {action}
    </div>
  );
}

function WorkspaceEmptyState({ icon: Icon, title, description }) {
  return (
    <div className="stat-card" style={{ textAlign: 'center', padding: 45 }}>
      <Icon size={38} style={{ color: 'var(--accent2)' }} />
      <h3>{title}</h3>
      <p className="muted">{description}</p>
    </div>
  );
}

function formatDate(date) {
  if (!date) return 'Not specified';

  return new Date(date).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function shortenAddress(address) {
  if (!address) return 'Not assigned';
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

function getProjectStatus(status) {
  const statusMap = {
    Created: 'Open',
    Funded: 'Funded',
    InProgress: 'In Progress',
    Submitted: 'Submitted',
    RevisionRequested: 'Revision Requested',
    Disputed: 'Disputed',
    Completed: 'Completed',
    Refunded: 'Refunded',
    Cancelled: 'Cancelled'
  };

  return statusMap[status] || status || 'Unknown';
}


export function ProjectsContracts() {
  const [activeTab, setActiveTab] = useState('projects');

  const [projects, setProjects] = useState([]);
  const [agreements, setAgreements] = useState([]);
  const [account, setAccount] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [roleFilter, setRoleFilter] = useState('All');
  const [paymentFilter, setPaymentFilter] = useState('All');
  const [sortBy, setSortBy] = useState('active');

  const fetchProjects = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/projects`);

      if (!response.ok) {
        throw new Error('Unable to load projects.');
      }

      const data = await response.json();
      setProjects(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('PROJECT FETCH ERROR:', err);
    }
  };

  const fetchAgreements = async () => {
    try {
      setLoading(true);
      setError('');

      const result = await loadWalletAgreements();

      setAccount(result.wallet);
      setAgreements(result.agreements);
    } catch (err) {
      console.error('CONTRACT FETCH ERROR:', err);
      setError(
        err.shortMessage ||
        err.reason ||
        err.message ||
        'Unable to load contracts.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  useEffect(() => {
    if (activeTab === 'contracts') {
      fetchAgreements();
    }
  }, [activeTab]);

  useEffect(() => {
    if (!window.ethereum) return;

    const refresh = () => {
      if (activeTab === 'contracts') {
        fetchAgreements();
      }
    };

    window.ethereum.on?.('accountsChanged', refresh);
    window.ethereum.on?.('chainChanged', refresh);

    return () => {
      window.ethereum.removeListener?.('accountsChanged', refresh);
      window.ethereum.removeListener?.('chainChanged', refresh);
    };
  }, [activeTab]);

  const filteredProjects = useMemo(() => {
    let result = [...projects];
    const query = search.trim().toLowerCase();

    if (query) {
      result = result.filter((project) =>
        [
          project.title,
          project.description,
          project.clientWallet,
          project._id
        ].some((value) => value?.toLowerCase().includes(query))
      );
    }

    return result;
  }, [projects, search]);

  const filteredAgreements = useMemo(() => {
    let result = [...agreements];
    const query = search.trim().toLowerCase();

    if (query) {
      result = result.filter((item) => {
        const role =
          item.buyer.toLowerCase() === account.toLowerCase()
            ? 'client'
            : item.provider.toLowerCase() === account.toLowerCase()
              ? 'freelancer'
              : 'arbiter';

        return (
          String(item.id).includes(query) ||
          `ag-${item.id}`.includes(query) ||
          item.buyer.toLowerCase().includes(query) ||
          item.provider.toLowerCase().includes(query) ||
          item.arbiter?.toLowerCase().includes(query) ||
          AGREEMENT_STATUS[item.status]?.toLowerCase().includes(query) ||
          role.includes(query)
        );
      });
    }

    if (statusFilter !== 'All') {
      result = result.filter(
        (item) => AGREEMENT_STATUS[item.status] === statusFilter
      );
    }

    if (roleFilter !== 'All') {
      result = result.filter((item) => {
        if (roleFilter === 'Client') {
          return item.buyer.toLowerCase() === account.toLowerCase();
        }

        if (roleFilter === 'Freelancer') {
          return item.provider.toLowerCase() === account.toLowerCase();
        }

        return item.arbiter?.toLowerCase() === account.toLowerCase();
      });
    }

    if (paymentFilter !== 'All') {
      result = result.filter((item) =>
        paymentFilter === 'Single Payment'
          ? item.mode === 0
          : item.mode === 1
      );
    }

    result.sort((a, b) => {
      if (sortBy === 'active') {
        const aActive = [0, 1, 2, 3].includes(a.status);
        const bActive = [0, 1, 2, 3].includes(b.status);

        if (aActive !== bActive) return bActive - aActive;
      }

      if (sortBy === 'newest') return b.id - a.id;
      if (sortBy === 'oldest') return a.id - b.id;
      if (sortBy === 'amount-high') {
        return Number(b.amount) - Number(a.amount);
      }

      if (sortBy === 'amount-low') {
        return Number(a.amount) - Number(b.amount);
      }

      return 0;
    });

    return result;
  }, [
    agreements,
    account,
    search,
    statusFilter,
    roleFilter,
    paymentFilter,
    sortBy
  ]);

  const formatDate = (timestamp) =>
    new Date(timestamp * 1000).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });

  const shortAddress = (address) =>
    address
      ? `${address.slice(0, 6)}...${address.slice(-4)}`
      : 'Not assigned';

  const getRole = (item) => {
    const wallet = account.toLowerCase();

    if (item.buyer?.toLowerCase() === wallet) return 'Client';
    if (item.provider?.toLowerCase() === wallet) return 'Freelancer';
    if (item.arbiter?.toLowerCase() === wallet) return 'Arbiter';

    return 'Participant';
  };

  const getLinkedProject = (agreement) =>
    projects.find(
      (project) =>
        Number(project.blockchainProjectId) === Number(agreement.id)
    ) || null;

  const statusCounts = {
    Active: agreements.filter((item) => item.status === 2).length,
    InProgress: agreements.filter((item) => item.status === 1 || item.status === 2).length,
    Completed: agreements.filter((item) => item.status === 4).length,
    Disputed: agreements.filter((item) => item.status === 3).length,
    Cancelled: agreements.filter((item) => item.status === 6).length
  };

  return (
    <section className="workspace-page projects-workspace">
      <WorkspaceHeader
        eyebrow="TRUSTLANE MARKETPLACE"
        title="Projects & Contracts"
        description="Discover available projects and manage your agreements."
        action={
          <Link to="/app/projects/new" className="btn btn-primary">
            <Plus size={17} />
            Create Project
          </Link>
        }
      />

      <div className="pc-tabs">
        <button
          type="button"
          className={`pc-tab ${activeTab === 'projects' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('projects');
            setSearch('');
          }}
        >
          <FolderKanban size={19} />
          <span>
            <strong>Projects</strong>
            <small>Discover and bid on open projects</small>
          </span>
          <span className="pc-tab-count">{projects.length}</span>
        </button>

        <button
          type="button"
          className={`pc-tab ${activeTab === 'contracts' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('contracts');
            setSearch('');
          }}
        >
          <FileText size={19} />
          <span>
            <strong>Contracts</strong>
            <small>All your agreements, Active on top</small>
          </span>
          <span className="pc-tab-count">{agreements.length}</span>
        </button>
      </div>

      {activeTab === 'projects' ? (
        <>
          <div className="pc-stats">
            <div className="pc-stat-card">
              <div className="pc-stat-icon"><FolderKanban size={20} /></div>
              <div>
                <span>Available Projects</span>
                <strong>{projects.length}</strong>
              </div>
            </div>

            <div className="pc-stat-card">
              <div className="pc-stat-icon"><BriefcaseBusiness size={20} /></div>
              <div>
                <span>Marketplace</span>
                <strong>Open</strong>
              </div>
            </div>

            <div className="pc-stat-card">
              <div className="pc-stat-icon"><FileText size={20} /></div>
              <div>
                <span>My Agreements</span>
                <strong>{agreements.length}</strong>
              </div>
            </div>
          </div>

          <div className="pc-toolbar">
            <div className="pc-search">
              <Search size={18} />
              <input
                placeholder="Search projects..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="pc-project-list">
            {filteredProjects.map((project) => (
              <article className="pc-project-card" key={project._id}>
                <div className="pc-project-top">
                  <div className="pc-project-title-wrap">
                    <div className="pc-project-icon"><FolderKanban size={22} /></div>
                    <div>
                      <h3>{project.title}</h3>
                      <span className="pc-project-id">Project ID: {project._id}</span>
                    </div>
                  </div>
                  <span className="pc-status">{project.status}</span>
                </div>

                <p className="pc-project-description">{project.description}</p>

                <div className="pc-project-meta">
                  <div>
                    <Coins size={17} />
                    <span><small>Budget</small><strong>{project.amount} ETH</strong></span>
                  </div>
                  <div>
                    <CalendarDays size={17} />
                    <span><small>Deadline</small><strong>{formatDate(new Date(project.deadline).getTime() / 1000)}</strong></span>
                  </div>
                  <div>
                    <UserRound size={17} />
                    <span><small>Client</small><strong>{shortAddress(project.clientWallet)}</strong></span>
                  </div>
                </div>
              </article>
            ))}

            {filteredProjects.length === 0 && (
              <WorkspaceEmptyState
                icon={FolderKanban}
                title="No projects found"
                description="No projects match your search."
              />
            )}
          </div>
        </>
      ) : (
        <>
          <div className="pc-stats">
            <div className="pc-stat-card">
              <div className="pc-stat-icon"><FileText size={20} /></div>
              <div><span>Total Agreements</span><strong>{agreements.length}</strong></div>
            </div>
            <div className="pc-stat-card">
              <div className="pc-stat-icon"><BriefcaseBusiness size={20} /></div>
              <div><span>Active</span><strong>{statusCounts.Active}</strong></div>
            </div>
            <div className="pc-stat-card">
              <div className="pc-stat-icon"><ShieldAlert size={20} /></div>
              <div><span>Disputed</span><strong>{statusCounts.Disputed}</strong></div>
            </div>
          </div>

          <div className="pc-status-tabs">
            {['All', 'Active', 'Disputed', 'Completed', 'Refunded', 'Cancelled'].map((status) => (
              <button
                key={status}
                className={statusFilter === status ? 'active' : ''}
                onClick={() => setStatusFilter(status)}
              >
                {status}
              </button>
            ))}
          </div>

          <div className="pc-toolbar">
            <div className="pc-search">
              <Search size={18} />
              <input
                placeholder="Search by Agreement ID, wallet or status..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="pc-filter">
              <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
                <option value="All">Role: All</option>
                <option value="Client">Client</option>
                <option value="Freelancer">Freelancer</option>
                <option value="Arbiter">Arbiter</option>
              </select>
            </div>

            <div className="pc-filter">
              <select value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)}>
                <option value="All">Payment Method: All</option>
                <option value="Single Payment">Single Payment</option>
                <option value="Milestone-based">Milestone-based</option>
              </select>
            </div>

            <div className="pc-filter">
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="active">Active First</option>
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="amount-high">Highest Amount</option>
                <option value="amount-low">Lowest Amount</option>
              </select>
            </div>

            <button className="pc-refresh" onClick={fetchAgreements} disabled={loading}>
              <RefreshCw size={17} />
            </button>
          </div>

          {account && (
            <p className="muted">
              Connected wallet: {shortAddress(account)}
            </p>
          )}

          {loading ? (
            <WorkspaceEmptyState
              icon={RefreshCw}
              title="Loading contracts..."
              description="Reading agreements from the blockchain."
            />
          ) : error ? (
            <div className="pc-error">
              <p>{error}</p>
              <button className="btn btn-primary" onClick={fetchAgreements}>Try Again</button>
            </div>
          ) : filteredAgreements.length === 0 ? (
            <WorkspaceEmptyState
              icon={FileText}
              title="No agreements found"
              description="No agreements match this wallet or your selected filters."
            />
          ) : (
            <div className="pc-project-list agreement-card-list">
              {filteredAgreements.map((item) => {
                const role = getRole(item);
                const linkedProject = getLinkedProject(item);
                const tokenName =
                  item.token?.toLowerCase() === ZERO_ADDRESS.toLowerCase()
                    ? 'ETH'
                    : 'Tokens';
                const status = AGREEMENT_STATUS[item.status] || 'Unknown';
                const arbiterAddress =
                  item.arbiter && item.arbiter !== ZERO_ADDRESS
                    ? item.arbiter
                    : linkedProject?.arbiterWallet;

                return (
                  <article className="pc-project-card agreement-card" key={item.id}>
                    <div className="agreement-card-heading">
                      <div className="agreement-card-identity">
                        <div className="pc-project-icon">
                          <FileText size={22} />
                        </div>

                        <div className="agreement-card-title">
                          <span className="agreement-card-id">
                            AGREEMENT ID: AG-{item.id}
                          </span>
                          <h3>{linkedProject?.title || `Agreement #${item.id}`}</h3>
                          <span className="pc-project-id">
                            Payment Method: {item.mode === 0 ? 'Single Payment' : 'Milestone-based'}
                          </span>
                        </div>
                      </div>

                      <div className="agreement-card-date-status">
                        {linkedProject?.createdAt && (
                          <span className="agreement-created-on">
                            <CalendarDays size={15} />
                            Created On: {new Date(linkedProject.createdAt).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </span>
                        )}

                        <span className={`pc-status status-${status.toLowerCase()}`}>
                          {status}
                        </span>
                      </div>
                    </div>

                    <div className="agreement-card-financials">
                      <div className="agreement-card-metric">
                        <Coins size={18} />
                        <span>
                          <small>Total Amount</small>
                          <strong>{item.amount} {tokenName}</strong>
                        </span>
                      </div>

                      <div className="agreement-card-metric">
                        <WalletIcon size={18} />
                        <span>
                          <small>Remaining Escrow</small>
                          <strong>{item.remaining} {tokenName}</strong>
                        </span>
                      </div>

                      <div className="agreement-card-metric">
                        <CalendarDays size={18} />
                        <span>
                          <small>Deadline</small>
                          <strong>{formatDate(item.deadline)}</strong>
                        </span>
                      </div>

                      <div className="agreement-card-metric agreement-card-role">
                        <UserRound size={18} />
                        <span>
                          <small>Your Role</small>
                          <strong>{role}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="agreement-card-participants">
                      <div className="agreement-card-person">
                        <UserRound size={17} />
                        <span>
                          <small>Client</small>
                          <strong title={item.buyer}>{shortAddress(item.buyer)}</strong>
                        </span>
                      </div>

                      <div className="agreement-card-person">
                        <UserRound size={17} />
                        <span>
                          <small>Freelancer</small>
                          <strong title={item.provider}>{shortAddress(item.provider)}</strong>
                        </span>
                      </div>

                      <div className="agreement-card-person">
                        <ShieldAlert size={17} />
                        <span>
                          <small>Arbiter</small>
                          <strong title={arbiterAddress || ''}>{shortAddress(arbiterAddress)}</strong>
                        </span>
                      </div>

                      <Link
                        to={`/app/messages?agreementId=${item.id}&with=${arbiterAddress || ''}`}
                        className="agreement-chat-link"
                      >
                        <MessageCircle size={16} />
                        Chat with Arbiter
                      </Link>
                    </div>

                    <div className="agreement-card-footer">
                      <span className="agreement-card-hash" title={item.hash || ''}>
                        <small>Agreement Hash</small>
                        <strong>{shortAddress(item.hash)}</strong>
                      </span>

                      <Link
                        className="agreement-view-link"
                        to={`/app/agreements/${item.id}?source=contracts`}
                      >
                        View Details <ArrowRight size={16} />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}


export function CreateProject() {
  return (
    <section className="workspace-page">
      <WorkspaceHeader
        eyebrow="NEW OPPORTUNITY"
        title="Create New Project"
        description="Post a project and receive proposals from freelancers."
      />

      <WorkspaceEmptyState
        icon={Plus}
        title="Project creation"
        description="The project form will be implemented next."
      />
    </section>
  );
}

export function Proposals() {
  return (
    <section className="workspace-page">
      <WorkspaceHeader
        eyebrow="NEGOTIATION WORKSPACE"
        title="Proposals"
        description="Manage proposals you receive and proposals you submit."
      />

      <WorkspaceEmptyState
        icon={Handshake}
        title="Your proposals"
        description="Accept, reject or negotiate proposals before creating an agreement."
      />
    </section>
  );
}

export function Messages() {
  return (
    <section className="workspace-page">
      <WorkspaceHeader
        eyebrow="COMMUNICATION"
        title="Messages"
        description="Conversations linked to your projects and agreements."
      />

      <WorkspaceEmptyState
        icon={MessageCircle}
        title="Your conversations"
        description="Project discussions and arbiter conversations will appear here."
      />
    </section>
  );
}

export function Disputes() {
  return (
    <section className="workspace-page">
      <WorkspaceHeader
        eyebrow="RESOLUTION CENTER"
        title="Disputes"
        description="Manage disputes and review assigned arbitration cases."
      />

      <WorkspaceEmptyState
        icon={ShieldAlert}
        title="Dispute management"
        description="Your raised disputes and arbiter responsibilities will appear here."
      />
    </section>
  );
}

export function Wallet() {
  return (
    <section className="workspace-page">
      <WorkspaceHeader
        eyebrow="FINANCIAL CENTER"
        title="Wallet"
        description="Manage your connected wallet and escrow funds."
      />

      <WorkspaceEmptyState
        icon={WalletIcon}
        title="Wallet overview"
        description="Wallet balance, supported tokens and transaction history will appear here."
      />
    </section>
  );
}

export function Profile() {
  return (
    <section className="workspace-page">
      <WorkspaceHeader
        eyebrow="ACCOUNT"
        title="My Profile"
        description="Manage your public profile and professional information."
      />

      <WorkspaceEmptyState
        icon={UserRound}
        title="Your public profile"
        description="Profile information and your activity as Client, Freelancer and Arbiter will appear here."
      />
    </section>
  );
}
