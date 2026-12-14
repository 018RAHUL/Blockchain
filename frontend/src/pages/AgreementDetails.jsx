import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  BrowserProvider,
  Contract,
  formatEther
} from 'ethers';

import {
  ArrowLeft,
  CalendarDays,
  Coins,
  Wallet,
  UserRound,
  ShieldCheck,
  FileText,
  Copy,
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  Clock3,
  LockKeyhole
} from 'lucide-react';

import { CHAIN_ID, CONTRACT_ADDRESS } from '../lib/config';
import { ESCROW_ABI } from '../lib/escrowAbi';

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
)
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';

const AGREEMENT_STATUSES = [
  'Created',
  'Accepted',
  'Active',
  'Disputed',
  'Completed',
  'Refunded',
  'Cancelled'
];

const MILESTONE_STATUSES = [
  'Pending',
  'In Progress',
  'Submitted',
  'Revision Requested',
  'Disputed',
  'Released',
  'Refunded',
  'Resolved'
];

function shortenAddress(address) {
  if (!address || address === ZERO_ADDRESS) return 'Not assigned';
  return `${address.slice(0, 8)}...${address.slice(-6)}`;
}

function formatDate(timestamp) {
  if (!timestamp) return 'Not available';

  return new Date(Number(timestamp) * 1000).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function DetailItem({ icon: Icon, label, value, copyable = false }) {
  const copyValue = async () => {
    if (!value || !navigator.clipboard?.writeText) return;

    try {
      await navigator.clipboard.writeText(String(value));
    } catch (error) {
      console.error('COPY ERROR:', error);
    }
  };

  return (
    <div className="agreement-detail-item">
      <div className="agreement-detail-icon">
        <Icon size={18} />
      </div>

      <div className="agreement-detail-content">
        <span>{label}</span>
        <strong>{value || 'Not available'}</strong>
      </div>

      {copyable && value && (
        <button
          type="button"
          className="agreement-copy-btn"
          onClick={copyValue}
          title={`Copy ${label}`}
          aria-label={`Copy ${label}`}
        >
          <Copy size={15} />
        </button>
      )}
    </div>
  );
}

export default function AgreementDetails() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();

  // The source controls presentation only. It is NOT an authorization mechanism.
  const source = searchParams.get('source') === 'my-agreements'
    ? 'my-agreements'
    : 'contracts';

  const showPrivateDeliverables = source === 'my-agreements';

  const [agreement, setAgreement] = useState(null);
  const [project, setProject] = useState(null);
  const [account, setAccount] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAgreement = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      setAgreement(null);
      setProject(null);

      if (!window.ethereum) {
        throw new Error('Please install MetaMask.');
      }

      if (!CONTRACT_ADDRESS) {
        throw new Error('Contract address is not configured.');
      }

      const provider = new BrowserProvider(window.ethereum);
      const accounts = await provider.send('eth_accounts', []);

      if (!accounts.length) {
        throw new Error('Connect your MetaMask wallet first.');
      }

      const wallet = accounts[0].toLowerCase();
      setAccount(accounts[0]);

      const network = await provider.getNetwork();

      if (Number(network.chainId) !== Number(CHAIN_ID)) {
        throw new Error(
          `Please switch to the configured network (Chain ID ${CHAIN_ID}).`
        );
      }

      const agreementId = Number(id);

      if (!Number.isInteger(agreementId) || agreementId <= 0) {
        throw new Error('Invalid agreement ID.');
      }

      const contract = new Contract(
        CONTRACT_ADDRESS,
        ESCROW_ABI,
        provider
      );

      const count = Number(await contract.agreementCount());

      if (agreementId > count) {
        throw new Error('Agreement not found.');
      }

      const data = await contract.getAgreement(agreementId);

      // Load linked project metadata so its title, description and arbiter
      // can be displayed. This metadata lookup does not reveal deliverable CIDs.
      let linkedProject = null;

      try {
        const response = await fetch(`${API_BASE_URL}/api/projects`);

        if (response.ok) {
          const projects = await response.json();
          linkedProject = projects.find(
            (item) =>
              Number(item.blockchainProjectId) === agreementId
          ) || null;
        }
      } catch (projectError) {
        console.error('PROJECT DETAILS ERROR:', projectError);
      }

      const buyer = data.buyer;
      const freelancer = data.provider;
      const onChainArbiter = data.arbiter || data.arbitrator || '';

      const arbiter =
        onChainArbiter &&
        onChainArbiter !== ZERO_ADDRESS
          ? onChainArbiter
          : linkedProject?.arbiterWallet || ZERO_ADDRESS;

      const isClient = buyer?.toLowerCase() === wallet;
      const isFreelancer = freelancer?.toLowerCase() === wallet;
      const isArbiter = arbiter?.toLowerCase() === wallet;
      const isParticipant = isClient || isFreelancer || isArbiter;

      // Verify the connected wallet against agreement participants before
      // returning any confidential submission information.
      if (!isParticipant) {
        throw new Error(
          'You are not authorized to view this agreement.'
        );
      }

      const canViewDeliverables =
        showPrivateDeliverables && isParticipant;

      const milestones = await Promise.all(
        Array.from(
          { length: Number(data.milestoneCount) },
          async (_, index) => {
            const milestone = await contract.getMilestone(
              agreementId,
              index
            );

            let submissionCID = '';

            // Do not even query submission events in the public Contracts view.
            if (canViewDeliverables) {
              const events = await contract.queryFilter(
                contract.filters.MilestoneSubmitted(
                  agreementId,
                  index
                ),
                0,
                'latest'
              );

              if (events.length) {
                const latestEvent = events[events.length - 1];
                submissionCID = latestEvent.args?.submissionCID || '';
              }
            }

            return {
              id: index,
              amount: formatEther(milestone.amount),
              dueDate: Number(milestone.dueDate),
              submittedAt: Number(milestone.submittedAt),
              revisionsUsed: Number(milestone.revisionsUsed),
              status: Number(milestone.status),
              submissionHash: milestone.submissionHash,
              submissionCID
            };
          }
        )
      );

      const record = {
        id: Number(data.id),
        buyer,
        provider: freelancer,
        arbiter,
        token: data.token,
        amount: formatEther(data.totalAmount),
        remaining: formatEther(data.remainingEscrow),
        deadline: Number(data.deadline),
        reviewPeriod: Number(data.reviewPeriod),
        maxRevisions: Number(data.maxRevisions),
        status: Number(data.status),
        mode: Number(data.mode),
        hash: data.agreementHash,
        milestones
      };

      setProject(linkedProject);
      setAgreement(record);
    } catch (err) {
      console.error('AGREEMENT DETAILS ERROR:', err);

      setError(
        err.shortMessage ||
        err.reason ||
        err.message ||
        'Unable to load agreement details.'
      );
    } finally {
      setLoading(false);
    }
  }, [id, showPrivateDeliverables]);

  useEffect(() => {
    loadAgreement();
  }, [loadAgreement]);

  const getRole = () => {
    if (!agreement || !account) return '';

    const wallet = account.toLowerCase();

    if (agreement.buyer?.toLowerCase() === wallet) return 'Client';
    if (agreement.provider?.toLowerCase() === wallet) return 'Freelancer';
    if (agreement.arbiter?.toLowerCase() === wallet) return 'Arbiter';

    return 'Participant';
  };

  if (loading) {
    return (
      <div className="agreement-details-state">
        <RefreshCw size={30} />
        <h3>Loading agreement...</h3>
        <p>Reading agreement information from blockchain.</p>
      </div>
    );
  }

  if (error || !agreement) {
    return (
      <div className="agreement-details-state">
        <FileText size={35} />
        <h3>Unable to open agreement</h3>
        <p>{error || 'Agreement not found.'}</p>

        <button
          className="btn btn-primary"
          onClick={loadAgreement}
          type="button"
        >
          Try Again
        </button>

        <Link
          to={source === 'my-agreements' ? '/app/my-agreements' : '/app/projects'}
          className="btn btn-ghost"
        >
          Back
        </Link>
      </div>
    );
  }

  const status =
    AGREEMENT_STATUSES[agreement.status] || 'Unknown';

  const tokenName =
    agreement.token?.toLowerCase() === ZERO_ADDRESS
      ? 'ETH'
      : 'ERC20';

  const backTo = source === 'my-agreements'
    ? '/app/my-agreements'
    : '/app/projects';

  return (
    <section className="workspace-page agreement-details-page">
      <Link to={backTo} className="agreement-back-link">
        <ArrowLeft size={17} />
        {source === 'my-agreements' ? 'Back to My Agreements' : 'Back to Projects & Contracts'}
      </Link>

      <div className="agreement-details-card">
        <div className="agreement-details-header">
          <div>
            <span className="eyebrow">
              AGREEMENT #{agreement.id}
            </span>

            <h2>
              {project?.title || `Agreement #${agreement.id}`}
            </h2>

            <p>
              {agreement.mode === 0
                ? 'Single Payment Agreement'
                : 'Milestone-based Agreement'}
            </p>
          </div>

          <span
            className={`pc-status status-${status.toLowerCase()}`}
          >
            {status}
          </span>
        </div>

        {project?.description && (
          <div className="agreement-description">
            <span className="eyebrow">PROJECT DESCRIPTION</span>
            <p>{project.description}</p>
          </div>
        )}

        <div className="agreement-details-grid">
          <DetailItem
            icon={Coins}
            label="Total Amount"
            value={`${agreement.amount} ${tokenName}`}
          />

          <DetailItem
            icon={Wallet}
            label="Remaining Escrow"
            value={`${agreement.remaining} ${tokenName}`}
          />

          <DetailItem
            icon={CalendarDays}
            label="Deadline"
            value={formatDate(agreement.deadline)}
          />

          <DetailItem
            icon={UserRound}
            label="Your Role"
            value={getRole()}
          />

          <DetailItem
            icon={UserRound}
            label="Client"
            value={shortenAddress(agreement.buyer)}
            copyable
          />

          <DetailItem
            icon={UserRound}
            label="Freelancer"
            value={shortenAddress(agreement.provider)}
            copyable
          />

          <DetailItem
            icon={ShieldCheck}
            label="Arbiter"
            value={shortenAddress(agreement.arbiter)}
            copyable={agreement.arbiter !== ZERO_ADDRESS}
          />

          <DetailItem
            icon={FileText}
            label="Agreement Hash"
            value={shortenAddress(agreement.hash)}
            copyable
          />
        </div>

        <div className="agreement-details-extra">
          <div>
            <span>Created On</span>
            <strong>
              {project?.createdAt
                ? new Date(project.createdAt).toLocaleString('en-IN')
                : 'Creation date not linked'}
            </strong>
          </div>

          <div>
            <span>Agreement ID</span>
            <strong>AG-{agreement.id}</strong>
          </div>

          <div>
            <span>Review Period</span>
            <strong>{agreement.reviewPeriod} seconds</strong>
          </div>

          <div>
            <span>Maximum Revisions</span>
            <strong>{agreement.maxRevisions}</strong>
          </div>
        </div>

        <div className="agreement-details-actions">
          <Link
            to={`/app/messages?agreementId=${agreement.id}&with=${agreement.arbiter}`}
            className="btn btn-ghost"
          >
            Chat with Arbiter
          </Link>

          <a
            href={`https://sepolia.etherscan.io/address/${CONTRACT_ADDRESS}`}
            target="_blank"
            rel="noreferrer"
            className="btn btn-primary"
          >
            View Contract <ExternalLink size={15} />
          </a>
        </div>
      </div>

      <div className="agreement-milestones-section">
        <div className="card-heading">
          <div>
            <div className="eyebrow">WORK BREAKDOWN</div>
            <h2>Milestones</h2>
            <p className="muted">
              Progress and submissions recorded in the agreement.
            </p>
          </div>
        </div>

        {agreement.milestones.map((milestone) => (
          <div
            className="agreement-milestone-card"
            key={milestone.id}
          >
            <div className="agreement-milestone-header">
              <div>
                <h3>Milestone {milestone.id + 1}</h3>
                <span>
                  {MILESTONE_STATUSES[milestone.status] || 'Unknown'}
                </span>
              </div>

              <strong>{milestone.amount} {tokenName}</strong>
            </div>

            <div className="agreement-milestone-meta">
              <span>
                <CalendarDays size={15} />
                Due: {formatDate(milestone.dueDate)}
              </span>

              <span>
                <RefreshCw size={15} />
                Revisions: {milestone.revisionsUsed}
              </span>
            </div>

            {milestone.submittedAt > 0 && (
              <p className="muted">
                Submitted: {formatDate(milestone.submittedAt)}
              </p>
            )}

            {showPrivateDeliverables && (
              <div className="agreement-private-deliverable">
                {milestone.submissionCID ? (
                  <a
                    href={`https://gateway.pinata.cloud/ipfs/${milestone.submissionCID}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-ghost"
                  >
                    View Deliverable <ExternalLink size={14} />
                  </a>
                ) : milestone.submittedAt > 0 ? (
                  <p className="muted">No deliverable CID was found for this submission.</p>
                ) : null}
              </div>
            )}

            {milestone.status === 5 && (
              <span className="milestone-completed">
                <CheckCircle2 size={15} />
                Payment released
              </span>
            )}
          </div>
        ))}

        {agreement.milestones.length === 0 && (
          <div className="stat-card">
            <Clock3 size={25} />
            <p>No milestone information available.</p>
          </div>
        )}

        {!showPrivateDeliverables && (
          <div className="agreement-private-notice">
            <LockKeyhole size={17} />
            <span>
              Deliverable files and IPFS details are available only in My Agreements.
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
