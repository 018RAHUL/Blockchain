
import { useState } from 'react';
import {
  Wallet,
  Files,
  Clock3,
  CircleCheck,
  Plus,
  ShieldCheck,
  ArrowRight,
  Activity
} from 'lucide-react';

import { useEscrow } from '../hooks/useEscrow';
import StatCard from '../components/StatCard';
import { shortAddress } from '../lib/format';

export default function Dashboard() {
  // One shared hook instance for the dashboard and its modal.
  const chain = useEscrow();
  const [show, setShow] = useState(false);

  return (
    <>
      <section className="welcome-banner">
        <div>
          <div className="eyebrow">GOOD TO SEE YOU</div>

          <h2>
            Business deals,
            <br />
            with trust built in.
          </h2>

          <p>
            Create agreements, protect payments and keep every
            transaction transparent.
          </p>

          <div className="banner-actions">
            <button
              className="btn btn-primary"
              onClick={() => setShow(true)}
            >
              <Plus size={16} />
              Create agreement
            </button>

            <span>
              <ShieldCheck size={15} />
              Powered by smart contracts
            </span>
          </div>
        </div>

        <div className="banner-emblem">
          <ShieldCheck size={54} />
        </div>
      </section>

      <div className="stats-grid">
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

      <section className="content-card">
        <div className="card-heading">
          <div>
            <div className="eyebrow">ON-CHAIN RECORDS</div>
            <h3>Recent agreements</h3>
            <p>Agreements connected to your wallet.</p>
          </div>

          <button
            className="btn btn-ghost"
            onClick={() => chain.connect().catch(() => {})}
          >
            <Wallet size={16} />
            {chain.account
              ? shortAddress(chain.account)
              : 'Connect wallet'}
          </button>
        </div>

        <div className="empty-state">
          <span>
            <Activity size={24} />
          </span>

          <h3>Your agreements will appear here</h3>

          <p>
            Create your first agreement to start using
            protected business payments.
          </p>

          <button
            className="text-link"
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
    </>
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

      if (Number(form.amount) <= 0) {
        throw new Error('Enter a valid ETH amount.');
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

      // STEP 1: Simulate transaction first (no blockchain transaction sent)
      await activeContract.createAgreement.staticCall({
          provider: form.provider,
          token: '0x0000000000000000000000000000000000000000',
          totalAmount: amount,
          deadline: due,
          reviewPeriod: Number(form.review) * 3600,
          maxRevisions: Number(form.revisions),
          mode: 0,
          agreementHash: hash,
          milestones: [{ amount, dueDate: due }]
      });
      
      const tx = await activeContract.createAgreement({
        provider: form.provider,
        token: '0x0000000000000000000000000000000000000000',
        totalAmount: amount,
        deadline: due,
        reviewPeriod: Number(form.review) * 3600,
        maxRevisions: Number(form.revisions),
        mode: 0,
        agreementHash: hash,
        milestones: [
          {
            amount,
            dueDate: due
          }
        ]
      });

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
            JSON.stringify(err);

        setMsg(actualError);
    }
  }

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <div className="modal-head">
          <div>
            <div className="eyebrow">NEW ON-CHAIN AGREEMENT</div>
            <h2>Create an agreement</h2>
          </div>

          <button className="icon-btn" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="form-grid">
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
          <div className="notice">
            {msg}
          </div>
        )}

        <div className="modal-foot">
          <button
            className="btn btn-ghost"
            onClick={onClose}
          >
            Cancel
          </button>

          <button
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
