import { Bell, Plus, Wallet } from 'lucide-react';
export default function Topbar({ title, account, onConnect, onCreate }) {
  return <header className="topbar"><div><span className="eyebrow">YOUR WORKSPACE</span><h1>{title}</h1></div><div className="topbar-actions"><button className="btn btn-outline wallet-button" onClick={onConnect}><Wallet size={16}/>{account ? `${account.slice(0,6)}…${account.slice(-4)}` : 'Connect wallet'}</button><button className="btn btn-primary" onClick={onCreate}><Plus size={17}/>New agreement</button></div></header>;
}
