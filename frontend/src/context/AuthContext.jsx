
import { createContext, useContext, useEffect, useState } from 'react';
import { BrowserProvider } from 'ethers';
import { ADMIN_WALLET } from '../lib/config';

const C = createContext(null);
const KEY = 'trustlane-session-v2';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY));
    } catch {
      return null;
    }
  });

  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!window.ethereum) return;

    const handleAccountsChanged = (accounts) => {
      const currentUser = JSON.parse(
        localStorage.getItem(KEY) || 'null'
      );

      if (!accounts.length) {
        logout();
        return;
      }

      // A changed wallet must sign in again.
      if (
        currentUser &&
        currentUser.address.toLowerCase() !== accounts[0].toLowerCase()
      ) {
        logout();
      }
    };

    window.ethereum.on?.('accountsChanged', handleAccountsChanged);

    return () => {
      window.ethereum.removeListener?.(
        'accountsChanged',
        handleAccountsChanged
      );
    };
  }, []);

  async function login() {
    setBusy(true);

    try {
      if (!window.ethereum) {
        throw new Error('Please install MetaMask to continue.');
      }

      const provider = new BrowserProvider(window.ethereum);

      // Ask MetaMask to show its account permission/selection prompt.
      try {
        await window.ethereum.request({
          method: 'wallet_requestPermissions',
          params: [{ eth_accounts: {} }]
        });
      } catch (permissionError) {
        // Fallback for wallets that do not support this method.
        if (
          permissionError.code === -32601 ||
          permissionError.code === 4200
        ) {
          await provider.send('eth_requestAccounts', []);
        } else {
          throw permissionError;
        }
      }

      const accounts = await provider.send('eth_accounts', []);

      if (!accounts.length) {
        throw new Error('No wallet account selected.');
      }

      const signer = await provider.getSigner(accounts[0]);
      const address = await signer.getAddress();

      const message = `Sign in to Trustlane
Wallet: ${address}
Purpose: Authenticate this browser session.
This signature does not approve a blockchain transaction.`;

      const signature = await signer.signMessage(message);

      const isAdmin =
        !!ADMIN_WALLET &&
        address.toLowerCase() === ADMIN_WALLET.toLowerCase();

      const session = {
        address,
        signature,
        role: isAdmin ? 'admin' : 'member',
        isAdmin,
        issuedAt: Date.now()
      };

      localStorage.setItem(KEY, JSON.stringify(session));
      setUser(session);

      return session;
    } catch (error) {
      throw new Error(
        error.shortMessage ||
        error.message ||
        'Wallet sign-in failed.'
      );
    } finally {
      setBusy(false);
    }
  }

  function logout() {
    localStorage.removeItem(KEY);
    setUser(null);
  }

  return (
    <C.Provider value={{ user, busy, login, logout }}>
      {children}
    </C.Provider>
  );
}

export const useAuth = () => useContext(C);
