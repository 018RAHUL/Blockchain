# Freelancer Escrow Platform - Temporary Backend

This is a rough temporary backend for the decentralized freelancer escrow platform.

## Stack

- Node.js
- Express.js
- MongoDB
- Mongoose
- CORS
- dotenv

## Run

```bash
npm install
```

Copy `.env.example` to `.env` and configure MongoDB.

Then:

```bash
npm run dev
```

Server:

```text
http://localhost:5000
```

## API

### Authentication
POST `/api/auth/register`

GET `/api/auth/:walletAddress`

### Projects
POST `/api/projects`

GET `/api/projects`

GET `/api/projects/:id`

PATCH `/api/projects/:id/status`

PATCH `/api/projects/:id/submission`

### Proposals
POST `/api/proposals`

GET `/api/proposals/:projectId`

### Messages
POST `/api/messages`

GET `/api/messages/:projectId`

### Disputes
POST `/api/disputes`

GET `/api/disputes/:projectId`

## Important

This backend is intentionally temporary.

The backend does NOT hold or release escrow funds.

Escrow operations remain in the Solidity smart contract:

- createProject
- fundProject
- startWork
- submitWork
- requestRevision
- approveWork
- raiseDispute
- resolveDispute
- cancelProject

The frontend will use MetaMask/Ethers.js to call those functions.

Later versions should add:

- MetaMask signed-message authentication
- JWT
- Proper authorization
- Input validation
- Pinata/IPFS upload service
- Socket.IO messaging
- Blockchain event verification
- Deadline enforcement
- Better dispute handling
- Security hardening
