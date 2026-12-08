const express = require("express");
const router = express.Router();

const Proposal = require("../models/Proposal");
const authMiddleware = require("../middleware/authMiddleware");

router.post("/", authMiddleware, async (req, res) => {
    try {
        const {
            projectId,
            proposedAmount,
            coverLetter
        } = req.body;

        const proposal = await Proposal.create({
            projectId,
            freelancerWallet: req.walletAddress,
            proposedAmount,
            coverLetter
        });

        res.status(201).json(proposal);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

router.get("/:projectId", async (req, res) => {
    try {
        const proposals = await Proposal.find({
            projectId: req.params.projectId
        }).sort({ createdAt: -1 });

        res.json(proposals);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

module.exports = router;
