import { useState } from 'react';
import {
  Wallet,
  Files,
  Clock3,
  CircleCheck,
  Plus,
  ShieldCheck,
  ArrowRight,
  Activity,
  Sparkles,
  LockKeyhole
} from 'lucide-react';

import { useEscrow } from '../hooks/useEscrow';
import StatCard from '../components/StatCard';
import { shortAddress } from '../lib/format';

export default function Dashboard() {
  // One shared hook instance for the dashboard and its modal.
  const chain = useEscrow();
  const [show, setShow] = useState(false);

  return (
    <main className="workspace-page trustlane-dashboard">
      <section className="dashboard-hero">
        <div className="dashboard-hero-content">
          <div className="dashboard-kicker">
            <Sparkles size={14} />
            YOUR TRUSTLANE OVERVIEW
          </div>

          <h1>
            Business deals,
            <br />
            <span>with trust built in.</span>
          </h1>

          <p>
            Create agreements, protect payments and keep every
            transaction transparent — all from one workspace.
          </p>

          <div className="dashboard-hero-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShow(true)}
            >
              <Plus size={17} />
              Create agreement
            </button>

            <div className="dashboard-security-note">
              <ShieldCheck size={16} />
              <span>Powered by smart contracts</span>
            </div>
          </div>
        </div>

        <div className="dashboard-hero-visual" aria-hidden="true">
          <div className="dashboard-orbit dashboard-orbit-one" />
          <div className="dashboard-orbit dashboard-orbit-two" />
          <div className="dashboard-hero-emblem">
            <ShieldCheck size={58} strokeWidth={1.5} />
            <span className="dashboard-emblem-pulse" />
          </div>
          <div className="dashboard-hero-caption">
            <LockKeyhole size={14} />
            SECURE ESCROW
          </div>
        </div>
      </section>

      <section className="dashboard-section">
        <div className="dashboard-section-heading">
          <div>
            <div className="eyebrow">AT A GLANCE</div>
            <h2>Workspace overview</h2>
            <p className="muted">
              A quick look at your on-chain agreement activity.
            </p>
          </div>

          <div className="dashboard-network-indicator">
            <span />
            Blockchain connected
          </div>
        </div>

        <div className="stats-grid dashboard-stats-grid">
          <StatCard
            icon={Files}
            label="Total agreements"
            value="—"
            sub="On-chain records"
          />

          <StatCard
            icon={Clock3}
            label="In progress"
            value="—"
            sub="Awaiting next action"
          />

          <StatCard
            icon={Wallet}
            label="Funds in escrow"
            value="— ETH"
            sub="Currently locked"
          />

          <StatCard
            icon={CircleCheck}
            label="Completed"
            value="—"
            sub="Successfully settled"
          />
        </div>
      </section>

      <section className="content-card dashboard-recent-card">
        <div className="dashboard-recent-heading">
          <div>
            <div className="eyebrow">ON-CHAIN RECORDS</div>
            <h2>Recent agreements</h2>
            <p className="muted">
              Agreements connected to your wallet.
            </p>
          </div>

          <button
            type="button"
            className="btn btn-ghost dashboard-wallet-button"
            onClick={() => chain.connect().catch(() => {})}
          >
            <Wallet size={16} />
            {chain.account
              ? shortAddress(chain.account)
              : 'Connect wallet'}
          </button>
        </div>

        <div className="dashboard-empty-state">
          <div className="dashboard-empty-icon">
            <Activity size={26} />
          </div>

          <h3>Your agreements will appear here</h3>

          <p>
            Create your first agreement to start using
            protected business payments.
          </p>

          <button
            type="button"
            className="dashboard-text-link"
            onClick={() => setShow(true)}
          >
            Create an agreement
            <ArrowRight size={16} />
          </button>
        </div>
      </section>

      {show && (
        <CreateModal
          chain={chain}
          onClose={() => setShow(false)}
        />
      )}
    </main>
  );
}

function CreateModal({ chain, onClose }) {
  const { contract, connect, busy } = chain;

  const [form, setForm] = useState({
    title: '',
    description: '',
    provider: '',
    amount: '0.1',
    deadline: '',
    review: '24',
    revisions: '2'
  });

  const [msg, setMsg] = useState('');

  async function submit() {
    try {
      // Use existing contract or connect and get the new instance.
      const activeContract = contract || await connect();

      const {
        keccak256,
        toUtf8Bytes,
        parseEther,
        isAddress
      } = await import('ethers');

      if (!form.title.trim()) {
        throw new Error('Enter an agreement title.');
      }

      if (!form.description.trim()) {
        throw new Error('Enter the agreement description.');
      }

      if (!isAddress(form.provider)) {
        throw new Error('Enter a valid provider wallet address.');
      }

      if (!form.deadline) {
        throw new Error('Select an agreement deadline.');
      }

      if (Number(form.amount) <= 0 || !Number.isFinite(Number(form.amount))) {
        throw new Error('Enter a valid ETH amount.');
      }

      if (Number(form.review) < 1 || Number(form.review) > 720) {
        throw new Error('Review period must be between 1 and 720 hours.');
      }

      if (
        !Number.isInteger(Number(form.revisions)) ||
        Number(form.revisions) < 0 ||
        Number(form.revisions) > 10
      ) {
        throw new Error('Maximum revisions must be between 0 and 10.');
      }

      const due = Math.floor(
        new Date(form.deadline).getTime() / 1000
      );

      if (due <= Math.floor(Date.now() / 1000)) {
        throw new Error('Deadline must be in the future.');
      }

      const amount = parseEther(form.amount);

      const hash = keccak256(
        toUtf8Bytes(
          `${form.title}|${form.description}|${form.amount}|${due}`
        )
      );

      const agreementParams = {
        provider: form.provider,
        token: '0x0000000000000000000000000000000000000000',
        totalAmount: amount,
        deadline: due,
        reviewPeriod: Number(form.review) * 3600,
        maxRevisions: Number(form.revisions),
        mode: 0,
        agreementHash: hash,
        milestones: [{ amount, dueDate: due }]
      };

      // Simulate first so a revert can be caught before sending the transaction.
      await activeContract.createAgreement.staticCall(agreementParams);

      const tx = await activeContract.createAgreement(agreementParams);

      setMsg('Transaction submitted. Waiting for confirmation...');

      await tx.wait();

      setMsg('Agreement created successfully on blockchain!');
    } catch (err) {
      console.error('TRUSTLANE TRANSACTION ERROR:', err);

      const actualError =
        err.info?.error?.message ||
        err.error?.message ||
        err.data?.message ||
        err.shortMessage ||
        err.reason ||
        err.message ||
        'Transaction failed.';

      setMsg(actualError);
    }
  }

  return (
    <div className="modal-backdrop dashboard-modal-backdrop">
      <div className="modal dashboard-create-modal">
        <div className="modal-head dashboard-modal-head">
          <div>
            <div className="eyebrow">NEW ON-CHAIN AGREEMENT</div>
            <h2>Create an agreement</h2>
            <p className="muted">
              Define the deal terms before creating the blockchain record.
            </p>
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close create agreement modal"
          >
            ×
          </button>
        </div>

        <div className="form-grid dashboard-form-grid">
          <label className="full">
            Agreement title
            <input
              value={form.title}
              onChange={(e) =>
                setForm({ ...form, title: e.target.value })
              }
              placeholder="e.g. Website redesign"
            />
          </label>

          <label className="full">
            Description & deliverables
            <textarea
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              placeholder="Describe what will be delivered..."
            />
          </label>

          <label className="full">
            Provider wallet address
            <input
              value={form.provider}
              onChange={(e) =>
                setForm({ ...form, provider: e.target.value })
              }
              placeholder="0x..."
            />
          </label>

          <label>
            Amount (ETH)
            <input
              type="number"
              min="0.0001"
              step="0.0001"
              value={form.amount}
              onChange={(e) =>
                setForm({ ...form, amount: e.target.value })
              }
            />
          </label>

          <label>
            Deadline
            <input
              type="date"
              value={form.deadline}
              onChange={(e) =>
                setForm({ ...form, deadline: e.target.value })
              }
            />
          </label>

          <label>
            Review period (hours)
            <input
              type="number"
              min="1"
              max="720"
              value={form.review}
              onChange={(e) =>
                setForm({ ...form, review: e.target.value })
              }
            />
          </label>

          <label>
            Maximum revisions
            <input
              type="number"
              min="0"
              max="10"
              value={form.revisions}
              onChange={(e) =>
                setForm({ ...form, revisions: e.target.value })
              }
            />
          </label>
        </div>

        {msg && (
          <div className="notice dashboard-modal-notice" role="status">
            {msg}
          </div>
        )}

        <div className="modal-foot dashboard-modal-foot">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onClose}
          >
            Cancel
          </button>

          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={submit}
          >
            {busy ? 'Processing...' : 'Create on blockchain'}
          </button>
        </div>
      </div>
    </div>
  );
}
