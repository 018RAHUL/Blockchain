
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
  BookOpen
} from 'lucide-react';

import Brand from './Brand';
import { useAuth } from '../context/AuthContext';

export default function Sidebar() {
  const { user, logout } = useAuth();

  const links = [
    ['/app/dashboard', 'Dashboard', LayoutDashboard],
    ['/app/projects', 'Projects & Contracts', FolderKanban],
    ['/app/my-agreements', 'My Agreements', Files],
    ['/app/proposals', 'Proposals', Handshake],
    ['/app/messages', 'Messages', MessageCircle],
    ['/app/disputes', 'Disputes', ShieldAlert],
    ['/app/wallet', 'Wallet', Wallet],
    ['/app/profile', 'Profile', UserRound],
    ['/app/activity', 'Activity', Activity]
  ];

  return (
    <aside className="sidebar">
      <Brand />

      <div className="nav-label">WORKSPACE</div>

      <nav>
        {links.map(([to, label, Icon]) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/app/projects'}
            className={({ isActive }) =>
              isActive ? 'nav-link active' : 'nav-link'
            }
          >
            <Icon size={18} />
            <span>{label}</span>
          </NavLink>
        ))}

        {user?.isAdmin && (
          <>
            <div className="nav-label admin-label">
              ADMINISTRATION
            </div>

            <NavLink
              to="/admin"
              className={({ isActive }) =>
                isActive ? 'nav-link active' : 'nav-link'
              }
            >
              <Settings size={18} />
              <span>Admin Console</span>
            </NavLink>
          </>
        )}
      </nav>

      <div className="sidebar-bottom">

        <div className="wallet-balance-card">
            <div className="wallet-balance-heading">
                <Wallet size={19} />
                <span>Wallet Balance</span>
            </div>

            <h2>2.43 ETH</h2>
            <p>≈ $4,782.10</p>

            <NavLink to="/app/wallet" className="wallet-funds-btn">
                + Add Funds
            </NavLink>
        </div>


        <div className="profile-row">
          <div className="avatar">
            {user?.address?.slice(2, 4).toUpperCase() || 'TL'}
          </div>

          <div className="profile-meta">
            <b>
              {user?.isAdmin ? 'Platform admin' : 'Connected wallet'}
            </b>

            <small>
              {user?.address?.slice(0, 6)}…
              {user?.address?.slice(-4)}
            </small>
          </div>

          <button
            className="icon-btn"
            onClick={logout}
            title="Sign out"
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </aside>
  );
}
