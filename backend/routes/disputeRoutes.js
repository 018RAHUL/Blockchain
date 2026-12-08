const express = require("express");
const router = express.Router();

const Dispute = require("../models/Dispute");
const authMiddleware = require("../middleware/authMiddleware");

router.post("/", authMiddleware, async (req, res) => {
    try {
        const {
            projectId,
            reason
        } = req.body;

        const dispute = await Dispute.create({
            projectId,
            raisedBy: req.walletAddress,
            reason
        });

        res.status(201).json(dispute);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

router.get("/:projectId", async (req, res) => {
    try {
        const disputes = await Dispute.find({
            projectId: req.params.projectId
        });

        res.json(disputes);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

module.exports = router;
