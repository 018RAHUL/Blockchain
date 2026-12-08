const mongoose = require("mongoose");

const projectSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true
        },

        description: {
            type: String,
            required: true
        },

        clientWallet: {
            type: String,
            required: true
        },

        freelancerWallet: {
            type: String,
            required: true
        },

        arbiterWallet: {
            type: String,
            required: true
        },

        amount: {
            type: String,
            required: true
        },

        deadline: {
            type: Date,
            required: true
        },

        status: {
            type: String,
            enum: [
                "Created",
                "Funded",
                "InProgress",
                "Submitted",
                "RevisionRequested",
                "Disputed",
                "Completed",
                "Refunded",
                "Cancelled"
            ],
            default: "Created"
        },

        // Blockchain information
        blockchainProjectId: {
            type: Number,
            default: null
        },

        createTxHash: {
            type: String,
            default: ""
        },

        fundingTxHash: {
            type: String,
            default: ""
        },

        completionTxHash: {
            type: String,
            default: ""
        },

        submissionTxHash: {
            type: String,
            default: ""
        },

        // IPFS CID for submitted work
        submissionCID: {
            type: String,
            default: ""
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Project", projectSchema);
