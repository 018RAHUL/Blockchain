
import { useCallback, useEffect, useState } from 'react';
import { BrowserProvider, Contract } from 'ethers';
import { CHAIN_ID, CONTRACT_ADDRESS } from '../lib/config';
import { ESCROW_ABI } from '../lib/escrowAbi';

export function useEscrow() {
  const [account, setAccount] = useState('');
  const [contract, setContract] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const connect = useCallback(async () => {
    try {
      if (!window.ethereum) {
        throw new Error('MetaMask not found. Please install or unlock MetaMask.');
      }

      const provider = new BrowserProvider(window.ethereum);
      await provider.send('eth_requestAccounts', []);

      const signer = await provider.getSigner();
      const network = await provider.getNetwork();
      const address = await signer.getAddress();

      setAccount(address);

      if (Number(network.chainId) !== CHAIN_ID) {
        setContract(null);

        throw new Error(
          `Wrong network. Please switch to the configured network (Chain ID: ${CHAIN_ID}).`
        );
      }

      if (!CONTRACT_ADDRESS) {
        setContract(null);

        throw new Error(
          'Contract address missing. Configure VITE_CONTRACT_ADDRESS in frontend/.env.local.'
        );
      }

      const instance = new Contract(
        CONTRACT_ADDRESS,
        ESCROW_ABI,
        signer
      );

      setContract(instance);
      setError('');

      return instance;
    } catch (err) {
      const message =
        err.shortMessage ||
        err.reason ||
        err.message ||
        'Wallet connection failed.';

      setError(message);
      throw new Error(message);
    }
  }, []);

  useEffect(() => {
    if (!window.ethereum) return;

    const onAccountsChanged = (accounts) => {
      setAccount(accounts[0] || '');
      setContract(null);
    };

    const onChainChanged = () => {
      setContract(null);
    };

    window.ethereum.on?.('accountsChanged', onAccountsChanged);
    window.ethereum.on?.('chainChanged', onChainChanged);

    return () => {
      window.ethereum.removeListener?.(
        'accountsChanged',
        onAccountsChanged
      );

      window.ethereum.removeListener?.(
        'chainChanged',
        onChainChanged
      );
    };
  }, []);

  const act = useCallback(async (fn) => {
    if (!contract) {
      throw new Error(
        'Connect your wallet to the configured blockchain network first.'
      );
    }

    setBusy(true);

    try {
      const tx = await fn(contract);
      await tx.wait();
      return tx.hash;
    } catch (err) {
      throw new Error(
        err.shortMessage ||
        err.reason ||
        err.message ||
        'Transaction failed.'
      );
    } finally {
      setBusy(false);
    }
  }, [contract]);

  return {
    account,
    contract,
    error,
    busy,
    connect,
    act
  };
}
