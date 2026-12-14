
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Topbar from '../components/Topbar';

const PAGE_INFO = {
  '/app/dashboard': {
    title: 'Dashboard',
    subtitle: 'Your Trustlane workspace overview.'
  },
  '/app/projects': {
    title: 'Projects & Contracts',
    subtitle: 'Discover projects and manage business opportunities.'
  },
  '/app/projects/new': {
    title: 'Create Project',
    subtitle: 'Publish a new business opportunity.'
  },
  '/app/my-agreements': {
    title: 'My Agreements',
    subtitle: 'All agreements where you are a Client, Freelancer or Arbiter.'
  },
  '/app/proposals': {
    title: 'Proposals',
    subtitle: 'Manage submitted and received proposals.'
  },
  '/app/messages': {
    title: 'Messages',
    subtitle: 'Your project and agreement conversations.'
  },
  '/app/disputes': {
    title: 'Disputes',
    subtitle: 'Manage dispute resolution.'
  },
  '/app/wallet': {
    title: 'Wallet',
    subtitle: 'Manage your wallet and escrow funds.'
  },
  '/app/profile': {
    title: 'Profile',
    subtitle: 'Your public profile and account information.'
  },
  '/app/activity': {
    title: 'Activity',
    subtitle: 'Recent platform activity.'
  },
  '/admin': {
    title: 'Admin',
    subtitle: 'Platform administration.'
  }
};

export default function AppLayout() {
  const location = useLocation();

  const page =
    PAGE_INFO[location.pathname] || PAGE_INFO['/app/dashboard'];

  return (
    <div className="app-shell">
      <Sidebar />

      <main className="main-area">
        <Topbar
          title={page.title}
          subtitle={page.subtitle}
        />

        <div className="page-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
