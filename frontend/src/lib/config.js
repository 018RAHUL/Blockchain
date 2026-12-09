export const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";
export const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS || "";
export const CHAIN_ID = Number(import.meta.env.VITE_CHAIN_ID || 31337);
export const ADMIN_WALLET = (
  import.meta.env.VITE_ADMIN_WALLET_ADDRESS || ""
).toLowerCase();
