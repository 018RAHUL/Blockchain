import { useMemo, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderKanban,
  Files,
  Handshake,
  MessageCircle,
  ShieldAlert,
  Wallet,
  UserRound,
  Activity,
  Settings,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  X,
} from 'lucide-react';

import Brand from './Brand';
import { useAuth } from '../context/AuthContext';

const NAV_LINKS = [
  ['/app/dashboard', 'Dashboard', LayoutDashboard],
  ['/app/projects', 'Projects & Contracts', FolderKanban],
  ['/app/my-agreements', 'My Agreements', Files],
  ['/app/proposals', 'Proposals', Handshake],
  ['/app/messages', 'Messages', MessageCircle],
  ['/app/disputes', 'Disputes', ShieldAlert],
  ['/app/wallet', 'Wallet', Wallet],
  ['/app/profile', 'Profile', UserRound],
  ['/app/activity', 'Activity', Activity],
];

export default function Sidebar() {
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [search, setSearch] = useState('');

  const links = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return NAV_LINKS;
    return NAV_LINKS.filter(([, label]) => label.toLowerCase().includes(query));
  }, [search]);

  const walletAddress = user?.address;
  const shortWalletAddress = walletAddress
    ? `${walletAddress.slice(0, 6)}…${walletAddress.slice(-4)}`
    : 'Wallet not connected';

  return (
    <aside className={`sidebar trustlane-sidebar${collapsed ? ' sidebar-collapsed' : ''}`}>
      <div className="sidebar-header">
        <Brand />
        <button
          type="button"
          className="sidebar-collapse-btn icon-btn"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
      </div>

      <div className="sidebar-navigation">
        {!collapsed && (
          <div className="sidebar-search-wrap">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search menu..."
              aria-label="Search navigation menu"
            />
            {search && (
              <button
                type="button"
                className="sidebar-search-clear"
                onClick={() => setSearch('')}
                aria-label="Clear menu search"
              >
                <X size={14} />
              </button>
            )}
          </div>
        )}

        {!collapsed && <div className="nav-label">WORKSPACE</div>}
        <nav aria-label="Workspace navigation">
          {links.map(([to, label, Icon]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/app/projects'}
              title={collapsed ? label : undefined}
              className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}
            >
              <Icon size={19} strokeWidth={1.9} />
              <span>{label}</span>
            </NavLink>
          ))}
          {links.length === 0 && !collapsed && (
            <p className="sidebar-no-results">No menu items found.</p>
          )}

          {user?.isAdmin && (
            <>
              {!collapsed && <div className="nav-label admin-label">ADMINISTRATION</div>}
              <NavLink
                to="/admin"
                title={collapsed ? 'Admin Console' : undefined}
                className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}
              >
                <Settings size={19} strokeWidth={1.9} />
                <span>Admin Console</span>
              </NavLink>
            </>
          )}
        </nav>
      </div>

      <div className="sidebar-bottom">
        <section className="wallet-balance-card" aria-label="Wallet balance">
          <div className="wallet-balance-heading">
            <Wallet size={19} />
            <span>Wallet Balance</span>
          </div>
          <h2>— ETH</h2>
          <p>{walletAddress ? 'Balance loading in Wallet' : 'Connect wallet to view balance'}</p>
          <NavLink to="/app/wallet" className="wallet-funds-btn">
            <span aria-hidden="true">＋</span> Add Funds
          </NavLink>
        </section>

        <div className="profile-row">
          <div className="avatar" aria-hidden="true">
            {walletAddress?.slice(2, 4).toUpperCase() || 'TL'}
          </div>
          <div className="profile-meta">
            <b>{user?.isAdmin ? 'Platform admin' : 'Connected wallet'}</b>
            <small title={walletAddress || undefined}>{shortWalletAddress}</small>
          </div>
          <button
            type="button"
            className="icon-btn sidebar-logout-btn"
            onClick={logout}
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </aside>
  );
}
