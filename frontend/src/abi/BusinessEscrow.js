const tupleMilestone = 'tuple(uint256 amount,uint64 dueDate)[]';
export const escrowAbi = [
  'function admin() view returns (address)',
  'function defaultArbiter() view returns (address)',
  'function agreementCount() view returns (uint256)',
  'function createAgreement((address provider,address token,uint256 totalAmount,uint64 deadline,uint32 reviewPeriod,uint8 maxRevisions,uint8 mode,bytes32 agreementHash,'+tupleMilestone+' milestones) input) returns (uint256 agreementId)',
  'function acceptAgreement(uint256 agreementId)',
  'function fundAgreement(uint256 agreementId) payable',
  'function cancelAgreement(uint256 agreementId)',
  'function startMilestone(uint256 agreementId,uint8 milestoneId)',
  'function submitMilestone(uint256 agreementId,uint8 milestoneId,bytes32 submissionHash,string submissionCID)',
  'function requestRevision(uint256 agreementId,uint8 milestoneId)',
  'function approveMilestone(uint256 agreementId,uint8 milestoneId)',
  'function claimPaymentAfterReviewPeriod(uint256 agreementId,uint8 milestoneId)',
  'function claimRefundAfterDeadline(uint256 agreementId,uint8 milestoneId)',
  'function raiseDispute(uint256 agreementId,uint8 milestoneId,bytes32 evidenceHash,string evidenceCID)',
  'function getAgreement(uint256 agreementId) view returns ((uint256 id,address buyer,address provider,address arbiter,address token,uint256 totalAmount,uint256 remainingEscrow,uint256 totalReleased,uint256 totalRefunded,uint64 deadline,uint32 reviewPeriod,uint8 maxRevisions,uint8 milestoneCount,uint8 settledCount,uint8 mode,uint8 status,bytes32 agreementHash))',
  'function getMilestone(uint256 agreementId,uint8 milestoneId) view returns ((uint256 amount,uint64 dueDate,uint64 submittedAt,uint64 pendingDeadline,uint8 revisionsUsed,uint8 status,address extensionProposedBy,bytes32 submissionHash,bytes32 evidenceHash,bytes32 resolutionHash))',
  'event AgreementCreated(uint256 indexed agreementId,address indexed buyer,address indexed provider,address token,uint256 totalAmount,uint8 mode,bytes32 agreementHash)',
  'event AgreementFunded(uint256 indexed agreementId,address indexed token,uint256 amount)',
  'event MilestoneSubmitted(uint256 indexed agreementId,uint8 indexed milestoneId,bytes32 submissionHash,string submissionCID)',
  'event MilestoneReleased(uint256 indexed agreementId,uint8 indexed milestoneId,address indexed provider,uint256 amount)',
  'event DisputeRaised(uint256 indexed agreementId,uint8 indexed milestoneId,address indexed raisedBy,bytes32 evidenceHash,string evidenceCID)'
];
