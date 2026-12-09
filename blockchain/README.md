# BusinessEscrow - Blockchain Module (Redesign v2)

This module replaces the initial freelancer-only ETH escrow prototype with a general-purpose business agreement escrow.

## Supported features

- Native ETH escrow.
- Allowlisted ERC-20 escrow (e.g. a verified USDC contract on the target network).
- Single-payment agreements.
- Milestone-based agreements.
- Provider acceptance before funding.
- Agreement hash anchoring.
- Submission hash and IPFS CID events.
- Configurable review period.
- Permissionless provider payment claim after the review period.
- Revision limits.
- Mutual deadline extensions.
- Buyer refund claim for unsubmitted milestones after deadline.
- Disputes with evidence hash/CID.
- Initial single-arbiter resolution with a provider allocation from 0% to 100%.
- Per-token aggregate accounting for escrowed, released and refunded amounts.

## Important model

Negotiation, user profiles, chat, agreement documents and files are handled off-chain by the backend/frontend. The parties finalize the agreement off-chain, and the hash of the final terms is anchored on-chain. The provider then accepts the on-chain agreement. The buyer funds it only after that acceptance.

The contract does not interpret natural-language acceptance criteria. It enforces the agreed workflow and payment rules. The client reviews submissions; the arbiter resolves disputes.

## Setup

From this folder:

```bash
npm install
```

Compile:

```bash
npm run compile
```

Run tests:

```bash
npm test
```

## Environment

Copy `.env.example` to `.env` and fill values locally. Never commit `.env`.

- `SEPOLIA_RPC_URL`: Sepolia RPC endpoint.
- `DEPLOYER_PRIVATE_KEY`: private key for a dedicated test wallet only.
- `INITIAL_ARBITER_ADDRESS`: your public arbiter wallet address. If omitted, deployer address is used.

Deploy locally:

```bash
npm run deploy:local
```

Deploy to Sepolia:

```bash
npm run deploy:sepolia
```

Do not deploy to Sepolia until tests pass and the token address has been independently verified.

## ERC-20 setup

ETH uses `address(0)` as the asset identifier.

ERC-20 tokens must be enabled by the admin with `setSupportedToken(tokenAddress, true)`. The buyer must approve the escrow contract before calling `fundAgreement`. Token amounts are in the token's smallest unit (USDC normally uses 6 decimals, but always verify the actual token).

The contract does not hardcode a USDC address. Use a verified token address for the specific network.

## Agreement lifecycle

1. Buyer creates an agreement after off-chain negotiation.
2. Provider accepts on-chain.
3. Buyer funds the escrow.
4. Provider starts and submits milestones.
5. Buyer approves, requests a limited revision, or raises a dispute.
6. If buyer does not review before the configured review period, provider may claim payment.
7. If a milestone is not submitted by its deadline, buyer may claim that milestone's refund.
8. Either party may propose a deadline extension; the other party must approve.
9. The assigned arbiter may resolve a disputed milestone with a provider share from 0 to 100%.

## Known limitations before production

- This is a development implementation, not an audited financial contract.
- Initial arbitration is a single trusted arbiter. Multi-arbiter voting is a later upgrade.
- No native fiat or bank settlement is implemented.
- Cross-border legal enforceability, sanctions, KYC/AML, tax, and consumer protection requirements need jurisdiction-specific review.
- IPFS CIDs are not access controls. Encrypt confidential documents before uploading.
- A dispute freezes agreement-wide work/payment operations until the disputed milestone is resolved.
- ERC-20 tokens are allowlisted by admin; only audited, trusted tokens should be enabled.
- No fee collection, upgradeability, or admin withdrawal path is included.
- A milestone deadline refund applies only before submission; a submitted milestone follows the review/dispute path.
