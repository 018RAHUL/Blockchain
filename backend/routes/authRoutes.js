const express = require("express");
const router = express.Router();

const User = require("../models/User");

// Temporary registration.
// Later: replace with MetaMask signed-message authentication.
router.post("/register", async (req, res) => {
    try {
        const {
            walletAddress,
            name,
            bio,
            skills,
            role
        } = req.body;

        if (!walletAddress || !name) {
            return res.status(400).json({
                message: "walletAddress and name are required"
            });
        }

        const normalizedWallet = walletAddress.toLowerCase();

        const existingUser = await User.findOne({
            walletAddress: normalizedWallet
        });

        if (existingUser) {
            return res.status(400).json({
                message: "User already exists"
            });
        }

        const user = await User.create({
            walletAddress: normalizedWallet,
            name,
            bio,
            skills,
            role
        });

        res.status(201).json(user);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

router.get("/:walletAddress", async (req, res) => {
    try {
        const user = await User.findOne({
            walletAddress: req.params.walletAddress.toLowerCase()
        });

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.json(user);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

module.exports = router;
