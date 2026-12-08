const express = require("express");
const router = express.Router();

const Message = require("../models/Message");
const authMiddleware = require("../middleware/authMiddleware");

router.post("/", authMiddleware, async (req, res) => {
    try {
        const {
            projectId,
            receiverWallet,
            message
        } = req.body;

        const newMessage = await Message.create({
            projectId,
            senderWallet: req.walletAddress,
            receiverWallet,
            message
        });

        res.status(201).json(newMessage);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

router.get("/:projectId", async (req, res) => {
    try {
        const messages = await Message.find({
            projectId: req.params.projectId
        }).sort({ createdAt: 1 });

        res.json(messages);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

module.exports = router;
