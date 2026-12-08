import { useCallback, useEffect, useState } from 'react';
import { BrowserProvider, Contract, ethers } from 'ethers';
import { escrowAbi } from '../abi/BusinessEscrow';

const ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS || '';
const TARGET_CHAIN = Number(import.meta.env.VITE_CHAIN_ID || 31337);

export function useEscrow() {
  const [account, setAccount] = useState('');
  const [chainId, setChainId] = useState(0);
  const [contract, setContract] = useState(null);
  const [agreements, setAgreements] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const configured = ethers.isAddress(ADDRESS) && ADDRESS !== ethers.ZeroAddress;
  const walletReady = Boolean(account && contract);

  const connect = useCallback(async () => {
    try {
      if (!window.ethereum) throw new Error('MetaMask was not found. Please install the extension.');
      const provider = new BrowserProvider(window.ethereum);
      await provider.send('eth_requestAccounts', []);
      const signer = await provider.getSigner();
      const network = await provider.getNetwork();
      const activeChain = Number(network.chainId);
      setAccount(await signer.getAddress()); setChainId(activeChain);
      if (!configured) throw new Error('Add VITE_CONTRACT_ADDRESS to frontend/.env.local after deploying the contract.');
      if (activeChain !== TARGET_CHAIN) throw new Error(`Wrong network. Please switch MetaMask to chain ID ${TARGET_CHAIN}.`);
      setContract(new Contract(ADDRESS, escrowAbi, signer));
      setNotice('Wallet connected successfully.');
    } catch (error) { setNotice(error.shortMessage || error.message || 'Wallet connection failed.'); }
  }, [configured]);

  const refresh = useCallback(async () => {
    if (!contract) return;
    setLoading(true);
    try {
      const count = Number(await contract.agreementCount());
      const rows = await Promise.all(Array.from({ length: count }, (_, index) => index + 1).map(async (id) => {
        const [agreement, milestone] = await Promise.all([contract.getAgreement(id), contract.getMilestone(id, 0)]);
        return { id, a: agreement, m: milestone };
      }));
      setAgreements(rows.reverse());
    } catch (error) { setNotice(error.shortMessage || error.message || 'Unable to load agreements.'); }
    finally { setLoading(false); }
  }, [contract]);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    if (!window.ethereum) return undefined;
    const onAccounts = () => { setContract(null); setAccount(''); };
    const onChain = () => { setContract(null); setAccount(''); setNotice('Network changed. Reconnect your wallet.'); };
    window.ethereum.on?.('accountsChanged', onAccounts); window.ethereum.on?.('chainChanged', onChain);
    return () => { window.ethereum.removeListener?.('accountsChanged', onAccounts); window.ethereum.removeListener?.('chainChanged', onChain); };
  }, []);

  const transact = async (label, action) => {
    try {
      setBusy(true); setNotice(`${label}: confirm the transaction in MetaMask.`);
      const tx = await action(); await tx.wait(); setNotice(`${label} completed successfully.`); await refresh(); return true;
    } catch (error) { setNotice(error.shortMessage || error.reason || error.message || `${label} failed.`); return false; }
    finally { setBusy(false); }
  };
  return { account, chainId, contract, agreements, loading, busy, notice, setNotice, walletReady, connect, refresh, transact };
}
