
import {
  BrowserProvider,
  Contract,
  formatEther
} from 'ethers';

import { CHAIN_ID, CONTRACT_ADDRESS } from './config';
import { ESCROW_ABI } from './escrowAbi';

export const ZERO_ADDRESS =
  '0x0000000000000000000000000000000000000000';

export const AGREEMENT_STATUS = [
  'Created',
  'Accepted',
  'Active',
  'Disputed',
  'Completed',
  'Refunded',
  'Cancelled'
];

export async function loadWalletAgreements() {
  if (!window.ethereum) {
    throw new Error('Please install MetaMask.');
  }

  if (!CONTRACT_ADDRESS) {
    throw new Error('Contract address is not configured.');
  }

  const provider = new BrowserProvider(window.ethereum);
  const accounts = await provider.send('eth_accounts', []);

  if (!accounts.length) {
    throw new Error('Connect your MetaMask wallet first.');
  }

  const wallet = accounts[0];
  const network = await provider.getNetwork();

  if (Number(network.chainId) !== Number(CHAIN_ID)) {
    throw new Error(
      `Wrong network. Switch to Chain ID ${CHAIN_ID}.`
    );
  }

  const contract = new Contract(
    CONTRACT_ADDRESS,
    ESCROW_ABI,
    provider
  );

  const count = Number(await contract.agreementCount());

  const records = await Promise.all(
    Array.from({ length: count }, async (_, index) => {
      const id = index + 1;
      const agreement = await contract.getAgreement(id);

      const milestones = await Promise.all(
        Array.from(
          { length: Number(agreement.milestoneCount) },
          async (_, milestoneIndex) => {
            const milestone = await contract.getMilestone(
              id,
              milestoneIndex
            );

            let submissionCID = '';

            const events = await contract.queryFilter(
              contract.filters.MilestoneSubmitted(
                id,
                milestoneIndex
              ),
              0,
              'latest'
            );

            if (events.length) {
              submissionCID =
                events[events.length - 1].args.submissionCID;
            }

            return {
              id: milestoneIndex,
              amount: formatEther(milestone.amount),
              dueDate: Number(milestone.dueDate),
              submittedAt: Number(milestone.submittedAt),
              revisionsUsed: Number(milestone.revisionsUsed),
              status: Number(milestone.status),
              submissionHash: milestone.submissionHash,
              submissionCID,
              evidenceHash: milestone.evidenceHash
            };
          }
        )
      );

      return {
        id: Number(agreement.id),
        buyer: agreement.buyer,
        provider: agreement.provider,
        arbiter: agreement.arbiter || agreement.arbitrator || '',
        token: agreement.token,
        amount: formatEther(agreement.totalAmount),
        amountWei: agreement.totalAmount.toString(),
        remaining: formatEther(agreement.remainingEscrow),
        deadline: Number(agreement.deadline),
        reviewPeriod: Number(agreement.reviewPeriod),
        maxRevisions: Number(agreement.maxRevisions),
        status: Number(agreement.status),
        mode: Number(agreement.mode),
        hash: agreement.agreementHash,
        milestones
      };
    })
  );

  const normalizedWallet = wallet.toLowerCase();

  const walletAgreements = records.filter((item) => {
    const isBuyer = item.buyer.toLowerCase() === normalizedWallet;
    const isProvider = item.provider.toLowerCase() === normalizedWallet;
    const isArbiter =
      item.arbiter &&
      item.arbiter.toLowerCase() === normalizedWallet;

    return isBuyer || isProvider || isArbiter;
  });

  return {
    wallet,
    agreements: walletAgreements.reverse()
  };
}
