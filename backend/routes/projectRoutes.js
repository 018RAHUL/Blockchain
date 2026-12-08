const express = require("express");
const router = express.Router();

const Project = require("../models/Project");
const authMiddleware = require("../middleware/authMiddleware");

router.post("/", authMiddleware, async (req, res) => {
    try {
        const {
            title,
            description,
            freelancerWallet,
            arbiterWallet,
            amount,
            deadline
        } = req.body;

        const project = await Project.create({
            title,
            description,
            clientWallet: req.walletAddress,
            freelancerWallet,
            arbiterWallet,
            amount,
            deadline
        });

        res.status(201).json(project);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

router.get("/", async (req, res) => {
    try {
        const projects = await Project.find()
            .sort({ createdAt: -1 });

        res.json(projects);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

router.get("/:id", async (req, res) => {
    try {
        const project = await Project.findById(req.params.id);

        if (!project) {
            return res.status(404).json({
                message: "Project not found"
            });
        }

        res.json(project);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

// Temporary endpoint used to sync frontend blockchain actions
// with the MongoDB project record.
router.patch("/:id/status", authMiddleware, async (req, res) => {
    try {
        const {
            status,
            txHash,
            blockchainProjectId
        } = req.body;

        const project = await Project.findById(req.params.id);

        if (!project) {
            return res.status(404).json({
                message: "Project not found"
            });
        }

        project.status = status;

        if (blockchainProjectId !== undefined) {
            project.blockchainProjectId = blockchainProjectId;
        }

        if (txHash) {
            if (status === "Created") {
                project.createTxHash = txHash;
            }

            if (status === "Funded") {
                project.fundingTxHash = txHash;
            }

            if (status === "Completed") {
                project.completionTxHash = txHash;
            }
        }

        await project.save();

        res.json(project);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

router.patch("/:id/submission", authMiddleware, async (req, res) => {
    try {
        const {
            submissionCID,
            txHash
        } = req.body;

        const project = await Project.findById(req.params.id);

        if (!project) {
            return res.status(404).json({
                message: "Project not found"
            });
        }

        project.submissionCID = submissionCID;

        if (txHash) {
            project.submissionTxHash = txHash;
        }

        project.status = "Submitted";

        await project.save();

        res.json(project);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

module.exports = router;
