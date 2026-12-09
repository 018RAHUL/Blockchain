const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("BusinessEscrow", function () {
    let escrow;
    let admin;
    let buyer;
    let provider;
    let arbiter;
    let outsider;
    let token;

    const ethAmount = ethers.parseEther("1");
    const reviewPeriod = 3600;
    const agreementHash = ethers.keccak256(ethers.toUtf8Bytes("final-agreement-v1"));
    const submissionHash = ethers.keccak256(ethers.toUtf8Bytes("deliverable-v1"));
    const evidenceHash = ethers.keccak256(ethers.toUtf8Bytes("evidence-v1"));
    const resolutionHash = ethers.keccak256(ethers.toUtf8Bytes("resolution-v1"));

    async function future(seconds = 86400) {
        return (await time.latest()) + seconds;
    }

    async function createSingleEthAgreement(overrides = {}) {
        const due = await future();
        const values = {
            provider: provider.address,
            token: ethers.ZeroAddress,
            totalAmount: ethAmount,
            deadline: due,
            reviewPeriod,
            maxRevisions: 2,
            mode: 0,
            agreementHash,
            milestones: [{ amount: ethAmount, dueDate: due }],
            ...overrides
        };

        await escrow.connect(buyer).createAgreement({
            provider: values.provider,
            token: values.token,
            totalAmount: values.totalAmount,
            deadline: values.deadline,
            reviewPeriod: values.reviewPeriod,
            maxRevisions: values.maxRevisions,
            mode: values.mode,
            agreementHash: values.agreementHash,
            milestones: values.milestones
        });
        return 1;
    }

    async function acceptAndFundEth(agreementId = 1, amount = ethAmount) {
        await escrow.connect(provider).acceptAgreement(agreementId);
        await escrow.connect(buyer).fundAgreement(agreementId, { value: amount });
    }

    async function submitSingleEth(agreementId = 1) {
        await escrow.connect(provider).startMilestone(agreementId, 0);
        await escrow.connect(provider).submitMilestone(
            agreementId, 0, submissionHash, "ipfs://submission-cid"
        );
    }

    beforeEach(async function () {
        [admin, buyer, provider, arbiter, outsider] = await ethers.getSigners();

        const BusinessEscrow = await ethers.getContractFactory("BusinessEscrow");
        escrow = await BusinessEscrow.deploy(arbiter.address);
        await escrow.waitForDeployment();

        const MockUSDC = await ethers.getContractFactory("MockUSDC");
        token = await MockUSDC.deploy();
        await token.waitForDeployment();

        await escrow.connect(admin).setSupportedToken(await token.getAddress(), true);
    });

    it("creates a single-payment agreement and assigns the configured arbiter", async function () {
        await createSingleEthAgreement();

        const agreement = await escrow.getAgreement(1);
        expect(agreement.buyer).to.equal(buyer.address);
        expect(agreement.provider).to.equal(provider.address);
        expect(agreement.arbiter).to.equal(arbiter.address);
        expect(agreement.mode).to.equal(0);
        expect(agreement.status).to.equal(0);
    });

    it("requires provider acceptance before buyer funding", async function () {
        await createSingleEthAgreement();

        await expect(
            escrow.connect(buyer).fundAgreement(1, { value: ethAmount })
        ).to.be.revertedWith("Provider must accept first");

        await escrow.connect(provider).acceptAgreement(1);
        await escrow.connect(buyer).fundAgreement(1, { value: ethAmount });

        expect((await escrow.getAgreement(1)).status).to.equal(2);
        expect(await escrow.totalEscrowedByAsset(ethers.ZeroAddress)).to.equal(ethAmount);
    });

    it("releases ETH after buyer approves the submitted milestone", async function () {
        await createSingleEthAgreement();
        await acceptAndFundEth();
        await submitSingleEth();

        const before = await ethers.provider.getBalance(provider.address);
        await escrow.connect(buyer).approveMilestone(1, 0);
        const after = await ethers.provider.getBalance(provider.address);

        expect(after - before).to.equal(ethAmount);
        expect((await escrow.getAgreement(1)).status).to.equal(4);
        expect(await escrow.getContractBalance(ethers.ZeroAddress)).to.equal(0);
    });

    it("allows provider to claim payment after the review period expires", async function () {
        await createSingleEthAgreement();
        await acceptAndFundEth();
        await submitSingleEth();

        await time.increase(reviewPeriod);

        await expect(escrow.connect(provider).claimPaymentAfterReviewPeriod(1, 0))
            .to.emit(escrow, "ReviewPeriodPaymentClaimed");

        expect((await escrow.getAgreement(1)).status).to.equal(4);
    });

    it("does not allow payment claim before the review period ends", async function () {
        await createSingleEthAgreement();
        await acceptAndFundEth();
        await submitSingleEth();

        await expect(
            escrow.connect(provider).claimPaymentAfterReviewPeriod(1, 0)
        ).to.be.revertedWith("Review period not over");
    });

    it("enforces the configured revision limit", async function () {
        await createSingleEthAgreement({ maxRevisions: 1 });
        await acceptAndFundEth();
        await submitSingleEth();

        await escrow.connect(buyer).requestRevision(1, 0);
        await escrow.connect(provider).submitMilestone(
            1, 0, ethers.keccak256(ethers.toUtf8Bytes("v2")), "ipfs://v2"
        );
        await expect(
            escrow.connect(buyer).requestRevision(1, 0)
        ).to.be.revertedWith("Revision limit reached");
    });

    it("refunds an unsubmitted milestone after its deadline", async function () {
        const due = await future(3600);
        await createSingleEthAgreement({ deadline: due, milestones: [{ amount: ethAmount, dueDate: due }] });
        await acceptAndFundEth();

        await time.increaseTo(due + 1);

        const before = await ethers.provider.getBalance(buyer.address);
        const tx = await escrow.connect(buyer).claimRefundAfterDeadline(1, 0);
        const receipt = await tx.wait();
        const gas = receipt.gasUsed * receipt.gasPrice;
        const after = await ethers.provider.getBalance(buyer.address);

        expect(after - before + gas).to.equal(ethAmount);
        expect((await escrow.getAgreement(1)).status).to.equal(5);
    });

    it("requires both parties to approve a deadline extension", async function () {
        const due = await future(3600);
        await createSingleEthAgreement({ deadline: due, milestones: [{ amount: ethAmount, dueDate: due }] });
        await acceptAndFundEth();

        const extended = due + 3600;
        await escrow.connect(provider).startMilestone(1, 0);
        await escrow.connect(provider).proposeDeadlineExtension(1, 0, extended);

        await expect(
            escrow.connect(provider).approveDeadlineExtension(1, 0)
        ).to.be.revertedWith("Proposer cannot approve");

        await escrow.connect(buyer).approveDeadlineExtension(1, 0);
        expect((await escrow.getMilestone(1, 0)).dueDate).to.equal(extended);
    });

    it("allows only the assigned arbiter to resolve a dispute and supports a split", async function () {
        await createSingleEthAgreement();
        await acceptAndFundEth();
        await escrow.connect(provider).startMilestone(1, 0);
        await escrow.connect(buyer).raiseDispute(1, 0, evidenceHash, "ipfs://evidence");

        await expect(
            escrow.connect(outsider).resolveDispute(1, 0, 5000, resolutionHash, "ipfs://resolution")
        ).to.be.revertedWith("Only assigned arbiter");

        await escrow.connect(arbiter).resolveDispute(
            1, 0, 5000, resolutionHash, "ipfs://resolution"
        );

        const agreement = await escrow.getAgreement(1);
        expect(agreement.totalReleased).to.equal(ethAmount / 2n);
        expect(agreement.totalRefunded).to.equal(ethAmount / 2n);
        expect(agreement.status).to.equal(4);
    });

    it("supports ERC20 funding and payout", async function () {
        const tokenAddress = await token.getAddress();
        const amount = 100n * 10n ** 6n;
        const due = await future();

        await escrow.connect(buyer).createAgreement({
            provider: provider.address,
            token: tokenAddress,
            totalAmount: amount,
            deadline: due,
            reviewPeriod,
            maxRevisions: 2,
            mode: 0,
            agreementHash,
            milestones: [{ amount, dueDate: due }]
        });

        await escrow.connect(provider).acceptAgreement(1);
        await token.mint(buyer.address, amount);
        await token.connect(buyer).approve(await escrow.getAddress(), amount);
        await escrow.connect(buyer).fundAgreement(1);

        await escrow.connect(provider).startMilestone(1, 0);
        await escrow.connect(provider).submitMilestone(
            1, 0, submissionHash, "ipfs://token-deliverable"
        );

        const before = await token.balanceOf(provider.address);
        await escrow.connect(buyer).approveMilestone(1, 0);
        const after = await token.balanceOf(provider.address);

        expect(after - before).to.equal(amount);
        expect(await escrow.totalEscrowedByAsset(tokenAddress)).to.equal(0);
    });

    it("rejects ERC20 tokens that are not allowlisted", async function () {
        const due = await future();
        await escrow.connect(admin).setSupportedToken(await token.getAddress(), false);

        await expect(
            escrow.connect(buyer).createAgreement({
                provider: provider.address,
                token: await token.getAddress(),
                totalAmount: 100,
                deadline: due,
                reviewPeriod,
                maxRevisions: 1,
                mode: 0,
                agreementHash,
                milestones: [{ amount: 100, dueDate: due }]
            })
        ).to.be.revertedWith("Unsupported token");
    });

    it("supports milestone-based escrow with separate releases", async function () {
        const due1 = await future(3600);
        const due2 = due1 + 3600;
        const first = ethers.parseEther("0.4");
        const second = ethers.parseEther("0.6");
        const total = first + second;

        await escrow.connect(buyer).createAgreement({
            provider: provider.address,
            token: ethers.ZeroAddress,
            totalAmount: total,
            deadline: due2,
            reviewPeriod,
            maxRevisions: 2,
            mode: 1,
            agreementHash,
            milestones: [
                { amount: first, dueDate: due1 },
                { amount: second, dueDate: due2 }
            ]
        });

        await escrow.connect(provider).acceptAgreement(1);
        await escrow.connect(buyer).fundAgreement(1, { value: total });

        await escrow.connect(provider).startMilestone(1, 0);
        await escrow.connect(provider).submitMilestone(
            1, 0, submissionHash, "ipfs://milestone-one"
        );
        await escrow.connect(buyer).approveMilestone(1, 0);

        const agreement = await escrow.getAgreement(1);
        expect(agreement.remainingEscrow).to.equal(second);
        expect(agreement.status).to.equal(2);
    });

    it("allows cancellation only before funding", async function () {
        await createSingleEthAgreement();
        await escrow.connect(buyer).cancelAgreement(1);
        expect((await escrow.getAgreement(1)).status).to.equal(6);
    });

    it("does not allow a participant to resolve their own dispute", async function () {
        await createSingleEthAgreement();
        await acceptAndFundEth();
        await escrow.connect(provider).startMilestone(1, 0);
        await escrow.connect(buyer).raiseDispute(1, 0, evidenceHash, "ipfs://evidence");

        await expect(
            escrow.connect(buyer).resolveDispute(1, 0, 0, resolutionHash, "ipfs://resolution")
        ).to.be.revertedWith("Only assigned arbiter");
    });

    it("allows admin to change the default arbiter for future agreements only", async function () {
        await escrow.connect(admin).setDefaultArbiter(outsider.address);
        await createSingleEthAgreement();

        expect((await escrow.getAgreement(1)).arbiter).to.equal(outsider.address);
    });

    it("rejects incorrect ETH funding", async function () {
        await createSingleEthAgreement();
        await escrow.connect(provider).acceptAgreement(1);

        await expect(
            escrow.connect(buyer).fundAgreement(1, { value: ethers.parseEther("0.5") })
        ).to.be.revertedWith("Incorrect ETH amount");
    });

    it("does not let the buyer convert an on-time submission into a deadline refund", async function () {
        const due = await future(3600);
        await createSingleEthAgreement({
            deadline: due,
            milestones: [{ amount: ethAmount, dueDate: due }]
        });
        await acceptAndFundEth();
        await submitSingleEth();

        await time.increaseTo(due + 1);

        await expect(
            escrow.connect(buyer).requestRevision(1, 0)
        ).to.be.revertedWith("Revision must be requested before deadline");

        // A timely submission remains reviewable; provider can claim after review timeout.
        await time.increase(reviewPeriod);
        await escrow.connect(provider).claimPaymentAfterReviewPeriod(1, 0);
        expect((await escrow.getAgreement(1)).status).to.equal(4);
    });

    it("refunds only an expired milestone while keeping the remaining agreement active", async function () {
        const due1 = await future(3600);
        const due2 = due1 + 3600;
        const first = ethers.parseEther("0.4");
        const second = ethers.parseEther("0.6");
        const total = first + second;

        await escrow.connect(buyer).createAgreement({
            provider: provider.address,
            token: ethers.ZeroAddress,
            totalAmount: total,
            deadline: due2,
            reviewPeriod,
            maxRevisions: 2,
            mode: 1,
            agreementHash,
            milestones: [
                { amount: first, dueDate: due1 },
                { amount: second, dueDate: due2 }
            ]
        });
        await escrow.connect(provider).acceptAgreement(1);
        await escrow.connect(buyer).fundAgreement(1, { value: total });

        await time.increaseTo(due1 + 1);
        await escrow.connect(buyer).claimRefundAfterDeadline(1, 0);

        let agreement = await escrow.getAgreement(1);
        expect(agreement.status).to.equal(2); // still Active
        expect(agreement.remainingEscrow).to.equal(second);
        expect(agreement.totalRefunded).to.equal(first);

        await escrow.connect(provider).startMilestone(1, 1);
        await escrow.connect(provider).submitMilestone(
            1, 1, submissionHash, "ipfs://milestone-two"
        );
        await escrow.connect(buyer).approveMilestone(1, 1);

        agreement = await escrow.getAgreement(1);
        expect(agreement.status).to.equal(4); // Completed / settled
        expect(agreement.remainingEscrow).to.equal(0);
    });
});
