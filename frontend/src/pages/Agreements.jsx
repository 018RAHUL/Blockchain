
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BrowserProvider,
  Contract,
  formatEther,
  keccak256,
  toUtf8Bytes
} from 'ethers';

import {
  Files,
  Search,
  RefreshCw,
  Wallet,
  CheckCircle2,
  LockKeyhole,
  Play,
  Upload,
  RotateCcw,
  ExternalLink,
  Download,
  MessageCircle,
  CalendarDays,
  Coins,
  ShieldAlert,
  UserRound,
  ArrowRight
} from 'lucide-react';

import { CHAIN_ID, CONTRACT_ADDRESS } from '../lib/config';
import { ESCROW_ABI } from '../lib/escrowAbi';
import { shortAddress } from '../lib/format';

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
)
  .replace(/\\/+$/, '')
  .replace(/\\/api$/, '');

const STATUS = [
  'Created',
  'Accepted',
  'Active',
  'Disputed',
  'Completed',
  'Refunded',
  'Cancelled'
];

const MILESTONE_STATUS = [
  'Pending',
  'In Progress',
  'Submitted',
  'Revision Requested',
  'Disputed',
  'Released',
  'Refunded',
  'Resolved'
];

const ZERO_ADDRESS =
  '0x0000000000000000000000000000000000000000';

export default function Agreements() {
  const [agreements, setAgreements] = useState([]);
  const [projects, setProjects] = useState([]);
  const [account, setAccount] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [selectedFiles, setSelectedFiles] = useState({});

  const loadAgreements = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      if (!window.ethereum) {
        throw new Error('Please install MetaMask.');
      }

      if (!CONTRACT_ADDRESS) {
        throw new Error('Contract address is not configured.');
      }

      const provider = new BrowserProvider(window.ethereum);
      const accounts = await provider.send('eth_accounts', []);

      // Load linked project metadata for title, description, creation date and arbiter.
      try {
        const response = await fetch(`${API_BASE_URL}/api/projects`);
        if (response.ok) {
          const projectData = await response.json();
          setProjects(Array.isArray(projectData) ? projectData : []);
        } else {
          setProjects([]);
        }
      } catch (projectError) {
        console.error('PROJECT METADATA FETCH ERROR:', projectError);
        setProjects([]);
      }

      if (!accounts.length) {
        setAccount('');
        setAgreements([]);
        throw new Error('Connect your MetaMask wallet first.');
      }

      const wallet = accounts[0];
      setAccount(wallet);

      const network = await provider.getNetwork();

      if (Number(network.chainId) !== Number(CHAIN_ID)) {
        setAgreements([]);

        throw new Error(
          `Wrong network. Switch to the configured network (Chain ID ${CHAIN_ID}).`
        );
      }

      const contract = new Contract(
        CONTRACT_ADDRESS,
        ESCROW_ABI,
        provider
      );

      const count = Number(await contract.agreementCount());

      const records = await Promise.all(
        Array.from({ length: count }, async (_, index) => {
          const agreementId = index + 1;
          const agreement = await contract.getAgreement(agreementId);

          const milestoneRecords = await Promise.all(
            Array.from(
              { length: Number(agreement.milestoneCount) },
              async (_, milestoneIndex) => {
                const milestone = await contract.getMilestone(
                  agreementId,
                  milestoneIndex
                );

                let submissionCID = '';

                // Read the latest submission CID from blockchain events.
                const submissionEvents = await contract.queryFilter(
                  contract.filters.MilestoneSubmitted(
                    agreementId,
                    milestoneIndex
                  ),
                  0,
                  'latest'
                );

                if (submissionEvents.length > 0) {
                  submissionCID =
                    submissionEvents[submissionEvents.length - 1]
                      .args.submissionCID;
                }

                return {
                  id: milestoneIndex,
                  amount: formatEther(milestone.amount),
                  dueDate: Number(milestone.dueDate),
                  submittedAt: Number(milestone.submittedAt),
                  revisionsUsed: Number(milestone.revisionsUsed),
                  status: Number(milestone.status),
                  submissionHash: milestone.submissionHash,
                  submissionCID,
                  evidenceHash: milestone.evidenceHash
                };
              }
            )
          );

          return {
            id: Number(agreement.id),
            buyer: agreement.buyer,
            provider: agreement.provider,
            arbiter: agreement.arbiter || agreement.arbitrator || ZERO_ADDRESS,
            token: agreement.token,
            amount: formatEther(agreement.totalAmount),
            amountWei: agreement.totalAmount.toString(),
            remaining: formatEther(agreement.remainingEscrow),
            deadline: Number(agreement.deadline),
            reviewPeriod: Number(agreement.reviewPeriod),
            maxRevisions: Number(agreement.maxRevisions),
            status: Number(agreement.status),
            mode: Number(agreement.mode),
            hash: agreement.agreementHash,
            milestones: milestoneRecords
          };
        })
      );

      const walletAgreements = records.filter(
        (item) =>
          item.buyer.toLowerCase() === wallet.toLowerCase() ||
          item.provider.toLowerCase() === wallet.toLowerCase() ||
          (
            item.arbiter &&
            item.arbiter.toLowerCase() === wallet.toLowerCase()
          )
      );

      setAgreements(walletAgreements.reverse());

    } catch (err) {
      console.error('AGREEMENTS FETCH ERROR:', err);

      setError(
        err.shortMessage ||
        err.reason ||
        err.message ||
        'Unable to load agreements.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAgreements();

    if (!window.ethereum) return;

    const refresh = () => {
      setNotice('');
      loadAgreements();
    };

    window.ethereum.on?.('accountsChanged', refresh);
    window.ethereum.on?.('chainChanged', refresh);

    return () => {
      window.ethereum.removeListener?.('accountsChanged', refresh);
      window.ethereum.removeListener?.('chainChanged', refresh);
    };
  }, [loadAgreements]);

  async function handleAction(item, action, milestoneId = null) {
    try {
      setBusyId(item.id);
      setError('');
      setNotice('');

      if (!window.ethereum) {
        throw new Error('MetaMask is not available.');
      }

      const provider = new BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const signerAddress = await signer.getAddress();

      const network = await provider.getNetwork();

      if (Number(network.chainId) !== Number(CHAIN_ID)) {
        throw new Error(`Switch MetaMask to Chain ID ${CHAIN_ID}.`);
      }

      const contract = new Contract(
        CONTRACT_ADDRESS,
        ESCROW_ABI,
        signer
      );

      const isBuyer =
        signerAddress.toLowerCase() === item.buyer.toLowerCase();

      const isProvider =
        signerAddress.toLowerCase() === item.provider.toLowerCase();

      const milestone =
        milestoneId !== null
          ? item.milestones[milestoneId]
          : null;

      let tx;

      // PROVIDER ACCEPTS AGREEMENT
      if (action === 'accept') {
        if (!isProvider) {
          throw new Error(
            'Only the designated provider can accept this agreement.'
          );
        }

        if (item.status !== 0) {
          throw new Error(
            'Agreement is no longer awaiting acceptance.'
          );
        }

        setNotice(`Accepting agreement #${item.id}...`);

        tx = await contract.acceptAgreement(item.id);
      }

      // BUYER FUNDS ESCROW
      if (action === 'fund') {
        if (!isBuyer) {
          throw new Error('Only the buyer can fund this agreement.');
        }

        if (item.status !== 1) {
          throw new Error(
            'The provider must accept the agreement first.'
          );
        }

        if (item.token.toLowerCase() !== ZERO_ADDRESS.toLowerCase()) {
          throw new Error(
            'This Fund button currently supports ETH agreements only.'
          );
        }

        setNotice(`Funding agreement #${item.id}...`);

        tx = await contract.fundAgreement(item.id, {
          value: BigInt(item.amountWei)
        });
      }

      // PROVIDER STARTS WORK
      if (action === 'start') {
        if (!isProvider) {
          throw new Error('Only the provider can start work.');
        }

        if (item.status !== 2 || milestone.status !== 0) {
          throw new Error('This milestone cannot be started.');
        }

        setNotice(`Starting milestone ${milestoneId + 1}...`);

        tx = await contract.startMilestone(
          item.id,
          milestoneId
        );
      }

      // PROVIDER UPLOADS FILE TO PINATA AND SUBMITS CID
      if (action === 'submit') {
        if (!isProvider) {
          throw new Error('Only the provider can submit work.');
        }

        if (
          item.status !== 2 ||
          ![1, 3].includes(milestone.status)
        ) {
          throw new Error(
            'This milestone is not ready for submission.'
          );
        }

        const file =
          selectedFiles[`${item.id}-${milestoneId}`];

        if (!file) {
          throw new Error('Please select a file first.');
        }

        const allowedTypes = [
          'application/pdf',
          'image/jpeg',
          'image/png',
          'image/webp',
          'application/zip',
          'application/x-zip-compressed',
          'text/plain',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        ];

        if (!allowedTypes.includes(file.type)) {
          throw new Error('Unsupported file type.');
        }

        if (file.size > 20 * 1024 * 1024) {
          throw new Error('File size must not exceed 20 MB.');
        }

        const formData = new FormData();
        formData.append('file', file);

        setNotice('Uploading file to Pinata IPFS...');

        const uploadResponse = await fetch(
          `${API_BASE_URL}/api/ipfs/upload`,
          {
            method: 'POST',
            body: formData
          }
        );

        const uploadResult = await uploadResponse.json();

        if (!uploadResponse.ok || !uploadResult.success) {
          throw new Error(
            uploadResult.message || 'IPFS upload failed.'
          );
        }

        const cid = uploadResult.file.cid;

        if (!cid) {
          throw new Error('IPFS did not return a valid CID.');
        }

        const submissionHash = keccak256(
          toUtf8Bytes(cid)
        );

        setNotice(
          'File uploaded successfully. Waiting for blockchain confirmation...'
        );

        tx = await contract.submitMilestone(
          item.id,
          milestoneId,
          submissionHash,
          cid
        );
      }

      // BUYER APPROVES WORK
      if (action === 'approve') {
        if (!isBuyer) {
          throw new Error(
            'Only the buyer can approve submitted work.'
          );
        }

        if (item.status !== 2 || milestone.status !== 2) {
          throw new Error(
            'This milestone is not awaiting approval.'
          );
        }

        setNotice(
          `Approving milestone ${milestoneId + 1}...`
        );

        tx = await contract.approveMilestone(
          item.id,
          milestoneId
        );
      }

      // BUYER REQUESTS REVISION
      if (action === 'revision') {
        if (!isBuyer) {
          throw new Error(
            'Only the buyer can request revisions.'
          );
        }

        if (item.status !== 2 || milestone.status !== 2) {
          throw new Error(
            'This milestone is not awaiting review.'
          );
        }

        setNotice(
          `Requesting revision for milestone ${milestoneId + 1}...`
        );

        tx = await contract.requestRevision(
          item.id,
          milestoneId
        );
      }

      // PROVIDER CLAIMS PAYMENT AFTER REVIEW PERIOD
      if (action === 'claim') {
        if (!isProvider) {
          throw new Error(
            'Only the provider can claim this payment.'
          );
        }

        if (item.status !== 2 || milestone.status !== 2) {
          throw new Error(
            'This milestone is not eligible for payment.'
          );
        }

        const reviewEnd =
          milestone.submittedAt + item.reviewPeriod;

        if (Math.floor(Date.now() / 1000) < reviewEnd) {
          throw new Error(
            'The buyer review period has not ended yet.'
          );
        }

        setNotice(
          `Claiming payment for milestone ${milestoneId + 1}...`
        );

        tx = await contract.claimPaymentAfterReviewPeriod(
          item.id,
          milestoneId
        );
      }

      if (!tx) {
        throw new Error('Unknown agreement action.');
      }

      setNotice(
        'Transaction submitted. Waiting for confirmation...'
      );

      await tx.wait();

      setNotice(
        action === 'submit'
          ? 'Work uploaded to IPFS and submitted successfully!'
          : 'Transaction confirmed successfully.'
      );

      if (action === 'submit') {
        setSelectedFiles((previous) => ({
          ...previous,
          [`${item.id}-${milestoneId}`]: null
        }));
      }

      await loadAgreements();

    } catch (err) {
      console.error('AGREEMENT ACTION ERROR:', err);

      setError(
        err.shortMessage ||
        err.reason ||
        err.info?.error?.message ||
        err.error?.message ||
        err.message ||
        'Transaction failed.'
      );

      setNotice('');
    } finally {
      setBusyId(null);
    }
  }

  const filtered = agreements.filter((item) => {
    const query = search.toLowerCase().trim();

    return (
      String(item.id).includes(query) ||
      item.buyer.toLowerCase().includes(query) ||
      item.provider.toLowerCase().includes(query) ||
      item.arbiter?.toLowerCase().includes(query) ||
      STATUS[item.status]?.toLowerCase().includes(query) ||
      projects.some((project) =>
        Number(project.blockchainProjectId) === Number(item.id) &&
        project.title?.toLowerCase().includes(query)
      )
    );
  });

  const getLinkedProject = (agreement) =>
    projects.find(
      (project) =>
        Number(project.blockchainProjectId) === Number(agreement.id)
    ) || null;

  return (
    <section className="content-card agreements-page">

      <div className="agreements-heading">
        <div className="agreements-heading-copy">
          <div className="eyebrow">YOUR DEALS</div>

          <h2>All agreements</h2>

          <p>
            Track agreements where you are the client, freelancer, or arbiter.
          </p>

          {account && (
            <div className="agreements-wallet">
              <span className="wallet-indicator" />
              Connected wallet: {shortAddress(account)}
            </div>
          )}
        </div>

        <button
          className="btn btn-ghost agreements-refresh"
          onClick={loadAgreements}
          disabled={loading || busyId !== null}
        >
          <RefreshCw size={16} />
          {loading ? 'Loading...' : 'Refresh'}
        </button>
      </div>

      <div className="agreements-toolbar">
        <div className="agreements-search">
          <Search size={19} />

          <input
            type="search"
            placeholder="Search by agreement ID, wallet or status..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {search && (
            <button
              type="button"
              className="search-clear"
              onClick={() => setSearch('')}
            >
              ×
            </button>
          )}
        </div>

        <div className="agreements-count">
          <span>{filtered.length}</span>
          {filtered.length === 1 ? ' agreement' : ' agreements'}
        </div>
      </div>

      {notice && (
        <div className="notice">
          {notice}
        </div>
      )}

      {error && (
        <div className="notice">
          {error}
        </div>
      )}

      {loading ? (
        <div className="empty-state">
          <RefreshCw size={24} />
          <h3>Loading agreements...</h3>
          <p>Reading records from the blockchain.</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <span>
            <Files size={24} />
          </span>

          <h3>No agreements found</h3>

          <p>
            No agreements are associated with this wallet on the selected network.
          </p>
        </div>
      ) : (
        <div className="agreements-list">
          {filtered.map((item) => {
            const isBuyer =
              account.toLowerCase() === item.buyer.toLowerCase();

            const isProvider =
              account.toLowerCase() === item.provider.toLowerCase();

            const isArbiter =
              Boolean(item.arbiter) &&
              item.arbiter.toLowerCase() === account.toLowerCase();

            const userRole = isBuyer
              ? 'Client'
              : isProvider
                ? 'Freelancer'
                : isArbiter
                  ? 'Arbiter'
                  : 'Participant';

            const canAccept =
              isProvider && item.status === 0;

            const canFund =
              isBuyer && item.status === 1;

            const linkedProject = getLinkedProject(item);
            const arbiterAddress =
              item.arbiter && item.arbiter !== ZERO_ADDRESS
                ? item.arbiter
                : linkedProject?.arbiterWallet;
            const tokenName =
              item.token.toLowerCase() === ZERO_ADDRESS.toLowerCase()
                ? 'ETH'
                : 'Tokens';

            return (
              <article
                className="agreement-item"
                key={item.id}
              >

                <div className="agreement-card-heading">
                  <div className="agreement-card-identity">
                    <div className="pc-project-icon">
                      <Files size={22} />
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

                    <span className={`pc-status status-${STATUS[item.status]?.toLowerCase()}`}>
                      {STATUS[item.status] || 'Unknown'}
                    </span>
                  </div>
                </div>

                {linkedProject?.description && (
                  <p className="agreement-card-description">
                    {linkedProject.description}
                  </p>
                )}

                <div className="agreement-card-financials">
                  <div className="agreement-card-metric">
                    <Coins size={18} />
                    <span><small>Total Amount</small><strong>{item.amount} {tokenName}</strong></span>
                  </div>

                  <div className="agreement-card-metric">
                    <Wallet size={18} />
                    <span><small>Remaining Escrow</small><strong>{item.remaining} {tokenName}</strong></span>
                  </div>

                  <div className="agreement-card-metric">
                    <CalendarDays size={18} />
                    <span><small>Deadline</small><strong>{new Date(item.deadline * 1000).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric'
                    })}</strong></span>
                  </div>

                  <div className="agreement-card-metric agreement-card-role">
                    <UserRound size={18} />
                    <span><small>Your Role</small><strong>{userRole}</strong></span>
                  </div>
                </div>

                <div className="agreement-card-participants">
                  <div className="agreement-card-person">
                    <UserRound size={17} />
                    <span><small>Client</small><strong title={item.buyer}>{shortAddress(item.buyer)}</strong></span>
                  </div>

                  <div className="agreement-card-person">
                    <UserRound size={17} />
                    <span><small>Freelancer</small><strong title={item.provider}>{shortAddress(item.provider)}</strong></span>
                  </div>

                  <div className="agreement-card-person">
                    <ShieldAlert size={17} />
                    <span><small>Arbiter</small><strong title={arbiterAddress || ''}>{shortAddress(arbiterAddress)}</strong></span>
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
                  <span className="agreement-card-hash" title={item.hash}>
                    <small>Agreement Hash</small>
                    <strong>{shortAddress(item.hash)}</strong>
                  </span>

                  <Link
                    className="agreement-view-link"
                    to={`/app/agreements/${item.id}?source=my-agreements`}
                  >
                    View Details <ArrowRight size={16} />
                  </Link>
                </div>

                {(canAccept || canFund) && (
                  <div className="agreement-actions">

                    {canAccept && (
                      <button
                        className="btn btn-primary"
                        disabled={busyId !== null}
                        onClick={() =>
                          handleAction(item, 'accept')
                        }
                      >
                        <CheckCircle2 size={16} />

                        {busyId === item.id
                          ? 'Processing...'
                          : 'Accept Agreement'}
                      </button>
                    )}

                    {canFund && (
                      <button
                        className="btn btn-primary"
                        disabled={busyId !== null}
                        onClick={() =>
                          handleAction(item, 'fund')
                        }
                      >
                        <LockKeyhole size={16} />

                        {busyId === item.id
                          ? 'Processing...'
                          : `Fund Escrow (${item.amount} ETH)`}
                      </button>
                    )}

                  </div>
                )}

                {item.status === 0 && isBuyer && (
                  <div className="agreement-pending">
                    <Wallet size={15} />
                    Waiting for the provider to accept this agreement.
                  </div>
                )}

                {item.status === 1 && isProvider && (
                  <div className="agreement-pending">
                    <LockKeyhole size={15} />
                    You accepted this agreement. Waiting for buyer funding.
                  </div>
                )}

                {item.status === 2 && (
                  <div className="milestones-section">

                    <h3>Milestones & Work Progress</h3>

                    {item.milestones.map((milestone) => {
                      const milestoneId = milestone.id;

                      const fileKey =
                        `${item.id}-${milestoneId}`;

                      const canStart =
                        isProvider && milestone.status === 0;

                      const canSubmit =
                        isProvider &&
                        [1, 3].includes(milestone.status);

                      const canApprove =
                        isBuyer && milestone.status === 2;

                      const canRequestRevision =
                        isBuyer &&
                        milestone.status === 2 &&
                        milestone.revisionsUsed < item.maxRevisions;

                      const reviewEnded =
                        milestone.submittedAt > 0 &&
                        Math.floor(Date.now() / 1000) >=
                          milestone.submittedAt + item.reviewPeriod;

                      const canClaim =
                        isProvider &&
                        milestone.status === 2 &&
                        reviewEnded;

                      const gatewayUrl = milestone.submissionCID
                        ? `https://gateway.pinata.cloud/ipfs/${milestone.submissionCID}`
                        : '';

                      return (
                        <div
                          className="milestone-item"
                          key={milestoneId}
                        >

                          <div className="agreement-item-top">
                            <div>
                              <div className="eyebrow">
                                MILESTONE #{milestoneId + 1}
                              </div>

                              <h4>
                                {milestone.amount}{' '}
                                {item.token.toLowerCase() === ZERO_ADDRESS.toLowerCase()
                                  ? 'ETH'
                                  : 'Tokens'}
                              </h4>
                            </div>

                            <span className="status">
                              <span className="status-dot" />
                              {MILESTONE_STATUS[milestone.status] || 'Unknown'}
                            </span>
                          </div>

                          <div className="agreement-details">
                            <div>
                              <span>Due date</span>

                              <strong>
                                {new Date(
                                  milestone.dueDate * 1000
                                ).toLocaleDateString()}
                              </strong>
                            </div>

                            <div>
                              <span>Revisions used</span>

                              <strong>
                                {milestone.revisionsUsed} / {item.maxRevisions}
                              </strong>
                            </div>

                            {milestone.submittedAt > 0 && (
                              <div>
                                <span>Submitted on</span>

                                <strong>
                                  {new Date(
                                    milestone.submittedAt * 1000
                                  ).toLocaleDateString()}
                                </strong>
                              </div>
                            )}
                          </div>

                          {/* PROVIDER START WORK */}

                          {canStart && (
                            <div className="agreement-actions">
                              <button
                                className="btn btn-primary"
                                disabled={busyId !== null}
                                onClick={() =>
                                  handleAction(item, 'start', milestoneId)
                                }
                              >
                                <Play size={16} />

                                {busyId === item.id
                                  ? 'Processing...'
                                  : 'Start Work'}
                              </button>
                            </div>
                          )}

                          {/* PROVIDER UPLOAD WORK */}

                          {canSubmit && (
                            <div className="milestone-submit">
                              <label>
                                Upload Work / Deliverable
                              </label>

                              <input
                                type="file"
                                accept=".pdf,.png,.jpg,.jpeg,.webp,.zip,.txt,.doc,.docx"
                                onChange={(e) => {
                                  const file =
                                    e.target.files?.[0] || null;

                                  setSelectedFiles((previous) => ({
                                    ...previous,
                                    [fileKey]: file
                                  }));
                                }}
                              />

                              {selectedFiles[fileKey] && (
                                <div className="agreement-pending">
                                  <Files size={15} />
                                  {selectedFiles[fileKey].name}
                                </div>
                              )}

                              <div className="agreement-actions">
                                <button
                                  className="btn btn-primary"
                                  disabled={
                                    busyId !== null ||
                                    !selectedFiles[fileKey]
                                  }
                                  onClick={() =>
                                    handleAction(item, 'submit', milestoneId)
                                  }
                                >
                                  <Upload size={16} />

                                  {busyId === item.id
                                    ? 'Uploading...'
                                    : 'Upload & Submit Work'}
                                </button>
                              </div>
                            </div>
                          )}

                          {/* IPFS SUBMISSION DISPLAY */}

                          {milestone.submissionCID && (
                            <div className="agreement-hash">
                              <div>
                                <span>Submitted Work (IPFS)</span>

                                <code title={milestone.submissionCID}>
                                  {milestone.submissionCID}
                                </code>
                              </div>

                              <div className="agreement-actions">
                                <a
                                  className="btn btn-ghost"
                                  href={gatewayUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  <ExternalLink size={16} />
                                  View Work
                                </a>

                                <a
                                  className="btn btn-ghost"
                                  href={gatewayUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  download
                                >
                                  <Download size={16} />
                                  Download
                                </a>
                              </div>
                            </div>
                          )}

                          {/* BUYER APPROVAL AND REVISION */}

                          {canApprove && (
                            <div className="agreement-actions">
                              <button
                                className="btn btn-primary"
                                disabled={busyId !== null}
                                onClick={() =>
                                  handleAction(item, 'approve', milestoneId)
                                }
                              >
                                <CheckCircle2 size={16} />

                                {busyId === item.id
                                  ? 'Processing...'
                                  : 'Approve & Release'}
                              </button>

                              {canRequestRevision && (
                                <button
                                  className="btn btn-ghost"
                                  disabled={busyId !== null}
                                  onClick={() =>
                                    handleAction(item, 'revision', milestoneId)
                                  }
                                >
                                  <RotateCcw size={16} />
                                  Request Revision
                                </button>
                              )}
                            </div>
                          )}

                          {/* PROVIDER CLAIM AFTER REVIEW PERIOD */}

                          {canClaim && (
                            <div className="agreement-actions">
                              <button
                                className="btn btn-primary"
                                disabled={busyId !== null}
                                onClick={() =>
                                  handleAction(item, 'claim', milestoneId)
                                }
                              >
                                <LockKeyhole size={16} />
                                Claim Payment
                              </button>
                            </div>
                          )}

                          {milestone.status === 2 && isBuyer && (
                            <div className="agreement-pending">
                              {milestone.submissionCID
                                ? 'Review the submitted work before approving payment.'
                                : 'Submission CID could not be found. Check blockchain events.'}
                            </div>
                          )}

                          {milestone.status === 2 && isProvider && !canClaim && (
                            <div className="agreement-pending">
                              Waiting for buyer approval or expiry of the review period.
                            </div>
                          )}

                        </div>
                      );
                    })}

                  </div>
                )}

              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
