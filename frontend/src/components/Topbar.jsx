import { Bell, Plus, ArrowLeftRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Topbar({ title, subtitle, onCreate }) {
  const { login } = useAuth();

  return (
    <header className="topbar">
      <div>
        <div className="eyebrow">YOUR WORKSPACE</div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>

      <div className="top-actions">
        <button
          type="button"
          className="icon-btn"
          aria-label="Notifications"
        >
          <Bell size={18} />
        </button>

        <button
          type="button"
          className="btn btn-ghost"
          onClick={login}
        >
          <ArrowLeftRight size={16} />
          Switch wallet
        </button>

        {onCreate && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={onCreate}
          >
            <Plus size={17} />
            New agreement
          </button>
        )}
      </div>
    </header>
  );
}
