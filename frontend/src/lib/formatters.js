import { ethers } from 'ethers';
export const shortAddress = (value = '') => value ? `${value.slice(0, 6)}…${value.slice(-4)}` : '—';
export const formatDate = (value) => new Date(Number(value) * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
export const formatEth = (value) => `${Number(ethers.formatEther(value ?? 0n)).toLocaleString(undefined, { maximumFractionDigits: 4 })} ETH`;
export const hashText = (value) => ethers.keccak256(ethers.toUtf8Bytes(value));
export const AGREEMENT_STATUS = ['Created', 'Accepted', 'Active', 'Disputed', 'Completed', 'Refunded', 'Cancelled'];
export const MILESTONE_STATUS = ['Pending', 'In Progress', 'Submitted', 'Revision Requested', 'Disputed', 'Released', 'Refunded', 'Resolved'];
