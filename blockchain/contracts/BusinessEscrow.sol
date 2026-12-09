// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/**
 * @title BusinessEscrow
 * @notice Generic ETH/ERC20 escrow for domestic and international business agreements.
 * @dev Negotiation and documents stay off-chain. The agreed terms hash is anchored on-chain.
 *      A zero token address means native ETH. ERC20 tokens must be allowlisted by the admin.
 */
contract BusinessEscrow is ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint8 public constant MAX_MILESTONES = 20;
    uint8 public constant MAX_ALLOWED_REVISIONS = 10;
    uint16 public constant BPS_DENOMINATOR = 10_000;
    uint32 public constant MIN_REVIEW_PERIOD = 1 hours;
    uint32 public constant MAX_REVIEW_PERIOD = 30 days;

    address public immutable admin;
    address public defaultArbiter;

    uint256 public agreementCount;

    enum AgreementMode {
        SinglePayment,
        MilestoneBased
    }

    enum AgreementStatus {
        Created,
        Accepted,
        Active,
        Disputed,
        Completed,
        Refunded,
        Cancelled
    }

    enum MilestoneStatus {
        Pending,
        InProgress,
        Submitted,
        RevisionRequested,
        Disputed,
        Released,
        Refunded,
        Resolved
    }

    struct MilestoneInput {
        uint256 amount;
        uint64 dueDate;
    }

    struct AgreementInput {
        address provider;
        address token;
        uint256 totalAmount;
        uint64 deadline;
        uint32 reviewPeriod;
        uint8 maxRevisions;
        AgreementMode mode;
        bytes32 agreementHash;
        MilestoneInput[] milestones;
    }

    struct Agreement {
        uint256 id;
        address buyer;
        address provider;
        address arbiter;
        address token; // address(0) = native ETH
        uint256 totalAmount;
        uint256 remainingEscrow;
        uint256 totalReleased;
        uint256 totalRefunded;
        uint64 deadline;
        uint32 reviewPeriod;
        uint8 maxRevisions;
        uint8 milestoneCount;
        uint8 settledCount;
        AgreementMode mode;
        AgreementStatus status;
        bytes32 agreementHash;
    }

    struct Milestone {
        uint256 amount;
        uint64 dueDate;
        uint64 submittedAt;
        uint64 pendingDeadline;
        uint8 revisionsUsed;
        MilestoneStatus status;
        address extensionProposedBy;
        bytes32 submissionHash;
        bytes32 evidenceHash;
        bytes32 resolutionHash;
    }

    mapping(uint256 => Agreement) private agreements;
    mapping(uint256 => mapping(uint8 => Milestone)) private milestones;
    mapping(address => bool) public supportedTokens;

    // Aggregate accounting by asset. Zero address represents ETH.
    mapping(address => uint256) public totalEscrowedByAsset;
    mapping(address => uint256) public totalReleasedByAsset;
    mapping(address => uint256) public totalRefundedByAsset;

    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin");
        _;
    }

    modifier agreementExists(uint256 agreementId) {
        require(
            agreementId > 0 && agreementId <= agreementCount,
            "Agreement does not exist"
        );
        _;
    }

    modifier onlyBuyer(uint256 agreementId) {
        require(
            msg.sender == agreements[agreementId].buyer,
            "Only buyer"
        );
        _;
    }

    modifier onlyProvider(uint256 agreementId) {
        require(
            msg.sender == agreements[agreementId].provider,
            "Only provider"
        );
        _;
    }

    modifier onlyParticipant(uint256 agreementId) {
        Agreement storage agreement = agreements[agreementId];
        require(
            msg.sender == agreement.buyer || msg.sender == agreement.provider,
            "Only agreement participants"
        );
        _;
    }

    modifier onlyArbiter(uint256 agreementId) {
        require(
            msg.sender == agreements[agreementId].arbiter,
            "Only assigned arbiter"
        );
        _;
    }

    event SupportedTokenUpdated(address indexed token, bool supported);
    event DefaultArbiterUpdated(address indexed previousArbiter, address indexed newArbiter);

    event AgreementCreated(
        uint256 indexed agreementId,
        address indexed buyer,
        address indexed provider,
        address token,
        uint256 totalAmount,
        AgreementMode mode,
        bytes32 agreementHash
    );
    event AgreementAccepted(uint256 indexed agreementId, address indexed provider);
    event AgreementFunded(uint256 indexed agreementId, address indexed token, uint256 amount);
    event AgreementCancelled(uint256 indexed agreementId);

    event MilestoneStarted(uint256 indexed agreementId, uint8 indexed milestoneId);
    event MilestoneSubmitted(
        uint256 indexed agreementId,
        uint8 indexed milestoneId,
        bytes32 submissionHash,
        string submissionCID
    );
    event RevisionRequested(
        uint256 indexed agreementId,
        uint8 indexed milestoneId,
        uint8 revisionsUsed
    );
    event MilestoneReleased(
        uint256 indexed agreementId,
        uint8 indexed milestoneId,
        address indexed provider,
        uint256 amount
    );
    event DeadlineRefundClaimed(
        uint256 indexed agreementId,
        uint8 indexed milestoneId,
        address indexed buyer,
        uint256 amount
    );
    event ReviewPeriodPaymentClaimed(
        uint256 indexed agreementId,
        uint8 indexed milestoneId,
        address indexed provider,
        uint256 amount
    );

    event DeadlineExtensionProposed(
        uint256 indexed agreementId,
        uint8 indexed milestoneId,
        address indexed proposedBy,
        uint64 proposedDeadline
    );
    event DeadlineExtensionApproved(
        uint256 indexed agreementId,
        uint8 indexed milestoneId,
        uint64 oldDeadline,
        uint64 newDeadline
    );

    event DisputeRaised(
        uint256 indexed agreementId,
        uint8 indexed milestoneId,
        address indexed raisedBy,
        bytes32 evidenceHash,
        string evidenceCID
    );
    event DisputeResolved(
        uint256 indexed agreementId,
        uint8 indexed milestoneId,
        uint16 providerShareBps,
        uint256 providerAmount,
        uint256 buyerAmount,
        bytes32 resolutionHash,
        string resolutionCID
    );

    event AgreementSettled(
        uint256 indexed agreementId,
        AgreementStatus finalStatus,
        uint256 totalReleased,
        uint256 totalRefunded
    );

    constructor(address initialArbiter) {
        require(initialArbiter != address(0), "Invalid initial arbiter");
        admin = msg.sender;
        defaultArbiter = initialArbiter;
    }

    // -------------------- Admin configuration --------------------

    function setDefaultArbiter(address newArbiter) external onlyAdmin {
        require(newArbiter != address(0), "Invalid arbiter");
        address previous = defaultArbiter;
        defaultArbiter = newArbiter;
        emit DefaultArbiterUpdated(previous, newArbiter);
    }

    function setSupportedToken(address token, bool supported) external onlyAdmin {
        require(token != address(0), "Use zero address for ETH");
        require(token.code.length > 0, "Token must be a contract");
        supportedTokens[token] = supported;
        emit SupportedTokenUpdated(token, supported);
    }

    // -------------------- Agreement lifecycle --------------------

    /**
     * @notice Create an agreed business contract. Negotiation happens off-chain.
     * @param input Final negotiated terms, payment asset, and milestone schedule.
     */
    function createAgreement(AgreementInput calldata input)
        external
        returns (uint256 agreementId)
    {
        require(
            input.provider != address(0) && input.provider != msg.sender,
            "Invalid provider"
        );
        require(
            input.token == address(0) || supportedTokens[input.token],
            "Unsupported token"
        );
        require(input.totalAmount > 0, "Amount must be positive");
        require(input.deadline > block.timestamp, "Deadline must be in future");
        require(input.reviewPeriod >= MIN_REVIEW_PERIOD, "Review period too short");
        require(input.reviewPeriod <= MAX_REVIEW_PERIOD, "Review period too long");
        require(input.maxRevisions <= MAX_ALLOWED_REVISIONS, "Too many revisions");
        require(input.agreementHash != bytes32(0), "Agreement hash required");
        require(
            input.milestones.length > 0 &&
            input.milestones.length <= MAX_MILESTONES,
            "Invalid milestone count"
        );

        if (input.mode == AgreementMode.SinglePayment) {
            require(input.milestones.length == 1, "Single payment needs one milestone");
        } else {
            require(input.milestones.length >= 2, "Milestone agreement needs multiple milestones");
        }

        uint256 sum;
        uint64 previousDueDate;
        for (uint256 i = 0; i < input.milestones.length; i++) {
            MilestoneInput calldata milestoneInput = input.milestones[i];
            require(milestoneInput.amount > 0, "Milestone amount must be positive");
            require(milestoneInput.dueDate > block.timestamp, "Milestone deadline must be future");
            require(milestoneInput.dueDate <= input.deadline, "Milestone exceeds agreement deadline");
            require(
                i == 0 || milestoneInput.dueDate >= previousDueDate,
                "Milestone dates must be ordered"
            );
            sum += milestoneInput.amount;
            previousDueDate = milestoneInput.dueDate;
        }
        require(sum == input.totalAmount, "Milestone amounts must equal total");

        agreementId = ++agreementCount;

        Agreement storage agreement = agreements[agreementId];
        agreement.id = agreementId;
        agreement.buyer = msg.sender;
        agreement.provider = input.provider;
        agreement.arbiter = defaultArbiter;
        agreement.token = input.token;
        agreement.totalAmount = input.totalAmount;
        agreement.deadline = input.deadline;
        agreement.reviewPeriod = input.reviewPeriod;
        agreement.maxRevisions = input.maxRevisions;
        agreement.milestoneCount = uint8(input.milestones.length);
        agreement.mode = input.mode;
        agreement.status = AgreementStatus.Created;
        agreement.agreementHash = input.agreementHash;

        for (uint8 j = 0; j < input.milestones.length; j++) {
            milestones[agreementId][j] = Milestone({
                amount: input.milestones[j].amount,
                dueDate: input.milestones[j].dueDate,
                submittedAt: 0,
                pendingDeadline: 0,
                revisionsUsed: 0,
                status: MilestoneStatus.Pending,
                extensionProposedBy: address(0),
                submissionHash: bytes32(0),
                evidenceHash: bytes32(0),
                resolutionHash: bytes32(0)
            });
        }

        emit AgreementCreated(
            agreementId,
            msg.sender,
            input.provider,
            input.token,
            input.totalAmount,
            input.mode,
            input.agreementHash
        );
    }

    function acceptAgreement(uint256 agreementId)
        external
        agreementExists(agreementId)
        onlyProvider(agreementId)
    {
        Agreement storage agreement = agreements[agreementId];
        require(agreement.status == AgreementStatus.Created, "Agreement not awaiting acceptance");
        require(block.timestamp <= agreement.deadline, "Agreement deadline passed");
        agreement.status = AgreementStatus.Accepted;
        emit AgreementAccepted(agreementId, msg.sender);
    }

    function fundAgreement(uint256 agreementId)
        external
        payable
        nonReentrant
        agreementExists(agreementId)
        onlyBuyer(agreementId)
    {
        Agreement storage agreement = agreements[agreementId];
        require(agreement.status == AgreementStatus.Accepted, "Provider must accept first");
        require(block.timestamp <= agreement.deadline, "Agreement deadline passed");

        if (agreement.token == address(0)) {
            require(msg.value == agreement.totalAmount, "Incorrect ETH amount");
        } else {
            require(msg.value == 0, "Do not send ETH with token funding");

            // Reject fee-on-transfer / deflationary tokens so accounting stays exact.
            uint256 balanceBefore = IERC20(agreement.token).balanceOf(address(this));
            IERC20(agreement.token).safeTransferFrom(
                msg.sender,
                address(this),
                agreement.totalAmount
            );
            uint256 received = IERC20(agreement.token).balanceOf(address(this)) - balanceBefore;
            require(received == agreement.totalAmount, "Incorrect token amount received");
        }

        agreement.remainingEscrow = agreement.totalAmount;
        agreement.status = AgreementStatus.Active;
        totalEscrowedByAsset[agreement.token] += agreement.totalAmount;

        emit AgreementFunded(agreementId, agreement.token, agreement.totalAmount);
    }

    function cancelAgreement(uint256 agreementId)
        external
        agreementExists(agreementId)
        onlyBuyer(agreementId)
    {
        Agreement storage agreement = agreements[agreementId];
        require(
            agreement.status == AgreementStatus.Created ||
            agreement.status == AgreementStatus.Accepted,
            "Only unfunded agreements can be cancelled"
        );
        agreement.status = AgreementStatus.Cancelled;
        emit AgreementCancelled(agreementId);
    }

    // -------------------- Milestone work and review --------------------

    function startMilestone(uint256 agreementId, uint8 milestoneId)
        external
        agreementExists(agreementId)
        onlyProvider(agreementId)
    {
        Agreement storage agreement = agreements[agreementId];
        Milestone storage milestone = _getMilestone(agreementId, milestoneId);
        require(agreement.status == AgreementStatus.Active, "Agreement not active");
        require(milestone.status == MilestoneStatus.Pending, "Milestone not pending");
        require(block.timestamp <= milestone.dueDate, "Milestone deadline passed");

        milestone.status = MilestoneStatus.InProgress;
        emit MilestoneStarted(agreementId, milestoneId);
    }

    function submitMilestone(
        uint256 agreementId,
        uint8 milestoneId,
        bytes32 submissionHash,
        string calldata submissionCID
    )
        external
        agreementExists(agreementId)
        onlyProvider(agreementId)
    {
        Agreement storage agreement = agreements[agreementId];
        Milestone storage milestone = _getMilestone(agreementId, milestoneId);

        require(agreement.status == AgreementStatus.Active, "Agreement not active");
        require(
            milestone.status == MilestoneStatus.InProgress ||
            milestone.status == MilestoneStatus.RevisionRequested,
            "Milestone cannot be submitted"
        );
        require(block.timestamp <= milestone.dueDate, "Milestone deadline passed");
        require(submissionHash != bytes32(0), "Submission hash required");
        require(bytes(submissionCID).length > 0, "Submission CID required");

        milestone.submissionHash = submissionHash;
        milestone.submittedAt = uint64(block.timestamp);
        milestone.status = MilestoneStatus.Submitted;

        emit MilestoneSubmitted(
            agreementId,
            milestoneId,
            submissionHash,
            submissionCID
        );
    }

    function requestRevision(uint256 agreementId, uint8 milestoneId)
        external
        agreementExists(agreementId)
        onlyBuyer(agreementId)
    {
        Agreement storage agreement = agreements[agreementId];
        Milestone storage milestone = _getMilestone(agreementId, milestoneId);

        require(agreement.status == AgreementStatus.Active, "Agreement not active");
        require(milestone.status == MilestoneStatus.Submitted, "No submission to review");
        require(block.timestamp <= milestone.dueDate, "Revision must be requested before deadline");
        require(milestone.revisionsUsed < agreement.maxRevisions, "Revision limit reached");

        milestone.revisionsUsed++;
        milestone.status = MilestoneStatus.RevisionRequested;

        emit RevisionRequested(agreementId, milestoneId, milestone.revisionsUsed);
    }

    function approveMilestone(uint256 agreementId, uint8 milestoneId)
        external
        nonReentrant
        agreementExists(agreementId)
        onlyBuyer(agreementId)
    {
        Agreement storage agreement = agreements[agreementId];
        Milestone storage milestone = _getMilestone(agreementId, milestoneId);

        require(agreement.status == AgreementStatus.Active, "Agreement not active");
        require(milestone.status == MilestoneStatus.Submitted, "Milestone not submitted");

        _payProvider(agreement, milestone, agreementId, milestoneId, false);
    }

    /**
     * @notice Provider can claim payment if buyer does not review within reviewPeriod.
     *         A dispute raised during the review window blocks this path.
     */
    function claimPaymentAfterReviewPeriod(uint256 agreementId, uint8 milestoneId)
        external
        nonReentrant
        agreementExists(agreementId)
        onlyProvider(agreementId)
    {
        Agreement storage agreement = agreements[agreementId];
        Milestone storage milestone = _getMilestone(agreementId, milestoneId);

        require(agreement.status == AgreementStatus.Active, "Agreement not active");
        require(milestone.status == MilestoneStatus.Submitted, "Milestone not submitted");
        require(
            block.timestamp >= uint256(milestone.submittedAt) + agreement.reviewPeriod,
            "Review period not over"
        );

        _payProvider(agreement, milestone, agreementId, milestoneId, true);
    }

    // -------------------- Deadlines and extensions --------------------

    function proposeDeadlineExtension(
        uint256 agreementId,
        uint8 milestoneId,
        uint64 newDeadline
    )
        external
        agreementExists(agreementId)
        onlyParticipant(agreementId)
    {
        Agreement storage agreement = agreements[agreementId];
        Milestone storage milestone = _getMilestone(agreementId, milestoneId);

        require(agreement.status == AgreementStatus.Active, "Agreement not active");
        require(
            milestone.status == MilestoneStatus.Pending ||
            milestone.status == MilestoneStatus.InProgress ||
            milestone.status == MilestoneStatus.RevisionRequested,
            "Milestone cannot be extended now"
        );
        require(newDeadline > milestone.dueDate, "New deadline must be later");
        require(newDeadline > block.timestamp, "New deadline must be future");

        if (milestoneId + 1 < agreement.milestoneCount) {
            require(
                newDeadline <= milestones[agreementId][milestoneId + 1].dueDate,
                "Extension overlaps next milestone"
            );
        }

        milestone.pendingDeadline = newDeadline;
        milestone.extensionProposedBy = msg.sender;

        emit DeadlineExtensionProposed(
            agreementId,
            milestoneId,
            msg.sender,
            newDeadline
        );
    }

    function approveDeadlineExtension(uint256 agreementId, uint8 milestoneId)
        external
        agreementExists(agreementId)
        onlyParticipant(agreementId)
    {
        Agreement storage agreement = agreements[agreementId];
        Milestone storage milestone = _getMilestone(agreementId, milestoneId);

        require(agreement.status == AgreementStatus.Active, "Agreement not active");
        require(milestone.pendingDeadline > milestone.dueDate, "No pending extension");
        require(
            milestone.status == MilestoneStatus.Pending ||
            milestone.status == MilestoneStatus.InProgress ||
            milestone.status == MilestoneStatus.RevisionRequested,
            "Milestone cannot be extended now"
        );
        require(msg.sender != milestone.extensionProposedBy, "Proposer cannot approve");
        require(
            msg.sender == agreement.buyer || msg.sender == agreement.provider,
            "Only agreement participants"
        );

        uint64 oldDeadline = milestone.dueDate;
        uint64 newDeadline = milestone.pendingDeadline;

        milestone.dueDate = newDeadline;
        milestone.pendingDeadline = 0;
        milestone.extensionProposedBy = address(0);

        if (newDeadline > agreement.deadline) {
            agreement.deadline = newDeadline;
        }

        emit DeadlineExtensionApproved(
            agreementId,
            milestoneId,
            oldDeadline,
            newDeadline
        );
    }

    /**
     * @notice Buyer can reclaim an unsubmitted milestone after its deadline.
     *         The agreement must not be frozen by a dispute.
     */
    function claimRefundAfterDeadline(uint256 agreementId, uint8 milestoneId)
        external
        nonReentrant
        agreementExists(agreementId)
        onlyBuyer(agreementId)
    {
        Agreement storage agreement = agreements[agreementId];
        Milestone storage milestone = _getMilestone(agreementId, milestoneId);

        require(agreement.status == AgreementStatus.Active, "Agreement not active");
        require(
            milestone.status == MilestoneStatus.Pending ||
            milestone.status == MilestoneStatus.InProgress ||
            milestone.status == MilestoneStatus.RevisionRequested,
            "Milestone not eligible for deadline refund"
        );
        require(block.timestamp > milestone.dueDate, "Deadline has not passed");

        uint256 refundAmount = milestone.amount;
        milestone.status = MilestoneStatus.Refunded;
        agreement.remainingEscrow -= refundAmount;
        agreement.totalRefunded += refundAmount;
        agreement.settledCount++;

        totalEscrowedByAsset[agreement.token] -= refundAmount;
        totalRefundedByAsset[agreement.token] += refundAmount;

        _transferAsset(agreement.token, agreement.buyer, refundAmount);
        emit DeadlineRefundClaimed(agreementId, milestoneId, agreement.buyer, refundAmount);

        _refreshAgreementStatus(agreementId, agreement);
    }

    // -------------------- Disputes and arbitration --------------------

    function raiseDispute(
        uint256 agreementId,
        uint8 milestoneId,
        bytes32 evidenceHash,
        string calldata evidenceCID
    )
        external
        agreementExists(agreementId)
        onlyParticipant(agreementId)
    {
        Agreement storage agreement = agreements[agreementId];
        Milestone storage milestone = _getMilestone(agreementId, milestoneId);

        require(agreement.status == AgreementStatus.Active, "Agreement not active");
        require(
            milestone.status == MilestoneStatus.InProgress ||
            milestone.status == MilestoneStatus.Submitted ||
            milestone.status == MilestoneStatus.RevisionRequested,
            "Milestone cannot be disputed"
        );
        if (milestone.status == MilestoneStatus.Submitted) {
            require(
                block.timestamp < uint256(milestone.submittedAt) + agreement.reviewPeriod,
                "Review period has expired"
            );
        }
        require(evidenceHash != bytes32(0), "Evidence hash required");
        require(bytes(evidenceCID).length > 0, "Evidence CID required");

        milestone.evidenceHash = evidenceHash;
        milestone.status = MilestoneStatus.Disputed;
        agreement.status = AgreementStatus.Disputed;

        emit DisputeRaised(
            agreementId,
            milestoneId,
            msg.sender,
            evidenceHash,
            evidenceCID
        );
    }

    /**
     * @notice Initial version: one assigned arbiter can allocate 0-100% to provider.
     *         0 = full buyer refund, 10000 = full provider payment, intermediate = split.
     */
    function resolveDispute(
        uint256 agreementId,
        uint8 milestoneId,
        uint16 providerShareBps,
        bytes32 resolutionHash,
        string calldata resolutionCID
    )
        external
        nonReentrant
        agreementExists(agreementId)
        onlyArbiter(agreementId)
    {
        Agreement storage agreement = agreements[agreementId];
        Milestone storage milestone = _getMilestone(agreementId, milestoneId);

        require(agreement.status == AgreementStatus.Disputed, "Agreement not disputed");
        require(milestone.status == MilestoneStatus.Disputed, "Milestone not disputed");
        require(providerShareBps <= BPS_DENOMINATOR, "Invalid provider share");
        require(resolutionHash != bytes32(0), "Resolution hash required");
        require(bytes(resolutionCID).length > 0, "Resolution CID required");

        uint256 amount = milestone.amount;
        uint256 providerAmount = (amount * providerShareBps) / BPS_DENOMINATOR;
        uint256 buyerAmount = amount - providerAmount;

        milestone.status = MilestoneStatus.Resolved;
        milestone.resolutionHash = resolutionHash;

        agreement.remainingEscrow -= amount;
        agreement.totalReleased += providerAmount;
        agreement.totalRefunded += buyerAmount;
        agreement.settledCount++;

        totalEscrowedByAsset[agreement.token] -= amount;
        totalReleasedByAsset[agreement.token] += providerAmount;
        totalRefundedByAsset[agreement.token] += buyerAmount;

        if (providerAmount > 0) {
            _transferAsset(agreement.token, agreement.provider, providerAmount);
        }
        if (buyerAmount > 0) {
            _transferAsset(agreement.token, agreement.buyer, buyerAmount);
        }

        emit DisputeResolved(
            agreementId,
            milestoneId,
            providerShareBps,
            providerAmount,
            buyerAmount,
            resolutionHash,
            resolutionCID
        );

        _refreshAgreementStatus(agreementId, agreement);
    }

    // -------------------- Read functions --------------------

    function getAgreement(uint256 agreementId)
        external
        view
        agreementExists(agreementId)
        returns (Agreement memory)
    {
        return agreements[agreementId];
    }

    function getMilestone(uint256 agreementId, uint8 milestoneId)
        external
        view
        agreementExists(agreementId)
        returns (Milestone memory)
    {
        return _getMilestone(agreementId, milestoneId);
    }

    function getContractBalance(address token) external view returns (uint256) {
        if (token == address(0)) {
            return address(this).balance;
        }
        return IERC20(token).balanceOf(address(this));
    }

    // -------------------- Internal helpers --------------------

    function _getMilestone(uint256 agreementId, uint8 milestoneId)
        internal
        view
        returns (Milestone storage)
    {
        Agreement storage agreement = agreements[agreementId];
        require(milestoneId < agreement.milestoneCount, "Invalid milestone");
        return milestones[agreementId][milestoneId];
    }

    function _payProvider(
        Agreement storage agreement,
        Milestone storage milestone,
        uint256 agreementId,
        uint8 milestoneId,
        bool afterReview
    ) internal {
        uint256 payment = milestone.amount;

        milestone.status = MilestoneStatus.Released;
        agreement.remainingEscrow -= payment;
        agreement.totalReleased += payment;
        agreement.settledCount++;

        totalEscrowedByAsset[agreement.token] -= payment;
        totalReleasedByAsset[agreement.token] += payment;

        _transferAsset(agreement.token, agreement.provider, payment);

        if (afterReview) {
            emit ReviewPeriodPaymentClaimed(
                agreementId,
                milestoneId,
                agreement.provider,
                payment
            );
        } else {
            emit MilestoneReleased(
                agreementId,
                milestoneId,
                agreement.provider,
                payment
            );
        }

        _refreshAgreementStatus(agreementId, agreement);
    }

    function _refreshAgreementStatus(
        uint256 agreementId,
        Agreement storage agreement
    ) internal {
        bool hasDispute;

        for (uint8 i = 0; i < agreement.milestoneCount; i++) {
            if (milestones[agreementId][i].status == MilestoneStatus.Disputed) {
                hasDispute = true;
                break;
            }
        }

        if (hasDispute) {
            agreement.status = AgreementStatus.Disputed;
            return;
        }

        if (agreement.settledCount == agreement.milestoneCount) {
            agreement.status = agreement.totalReleased == 0
                ? AgreementStatus.Refunded
                : AgreementStatus.Completed;

            emit AgreementSettled(
                agreementId,
                agreement.status,
                agreement.totalReleased,
                agreement.totalRefunded
            );
        } else {
            agreement.status = AgreementStatus.Active;
        }
    }

    function _transferAsset(address token, address recipient, uint256 amount) internal {
        if (token == address(0)) {
            (bool success, ) = payable(recipient).call{value: amount}("");
            require(success, "ETH transfer failed");
        } else {
            IERC20(token).safeTransfer(recipient, amount);
        }
    }

    receive() external payable {
        revert("Use fundAgreement");
    }
}
