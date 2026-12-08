# Trustlane — React Frontend V1

A component-based React + Vite + JavaScript frontend for the Business Escrow Platform.

## Included
- Responsive dashboard and agreement list
- MetaMask wallet connection with local chain ID validation
- Create single-payment ETH agreements
- Provider acceptance and buyer funding
- Provider work start/submission
- Buyer approval/revision request
- Review-period payment claim and deadline refund action
- Dispute raising
- Agreement details, status and quick-start guide

## Stack
- React 18 + Vite
- JavaScript / JSX (no TypeScript)
- ethers.js v6
- lucide-react

## Setup

1. Start your local Hardhat node in the `blockchain` folder:

   ```bash
   npx hardhat node
   ```

2. In another terminal, deploy the contract:

   ```bash
   npx hardhat run scripts/deploy.js --network localhost
   ```

3. Copy `.env.example` to `.env.local` and set the deployed contract address:

   ```env
   VITE_CONTRACT_ADDRESS=0xYourLocalDeploymentAddress
   VITE_CHAIN_ID=31337
   ```

4. Install and run the frontend:

   ```bash
   npm install
   npm run dev
   ```

5. Open the Vite URL and connect MetaMask to `http://127.0.0.1:8545`, chain ID `31337`.

## Project structure

```text
src/
├── abi/BusinessEscrow.js
├── components/
│   ├── agreements/AgreementDetails.jsx
│   ├── agreements/AgreementTable.jsx
│   ├── dashboard/StatCard.jsx
│   ├── layout/Sidebar.jsx
│   ├── layout/Topbar.jsx
│   ├── modals/CreateAgreementModal.jsx
│   ├── modals/HelpModal.jsx
│   └── StatusBadge.jsx
├── hooks/useEscrow.js
├── lib/formatters.js
├── App.jsx
├── main.jsx
└── styles.css
```

## V1 limitations
- The UI currently creates single-payment native ETH agreements. The contract supports milestone-based agreements and ERC-20 tokens, but those flows are not exposed in this UI yet.
- Agreement title and description are stored in browser `localStorage`; they are not encrypted or shared with another browser/account. Only the terms hash and escrow state are on-chain.
- Deliverable/evidence CID input is a demo reference field. Actual IPFS upload and access control are not implemented.
- Arbiter resolution UI, chat, backend authentication and persistent shared metadata are not included.
- This is a prototype, not an audited production payment application. Use test ETH only.
