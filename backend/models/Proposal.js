const mongoose = require("mongoose");

const proposalSchema = new mongoose.Schema(
    {
        projectId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Project",
            required: true
        },

        freelancerWallet: {
            type: String,
            required: true
        },

        proposedAmount: {
            type: String,
            required: true
        },

        coverLetter: {
            type: String,
            required: true
        },

        status: {
            type: String,
            enum: ["Pending", "Accepted", "Rejected"],
            default: "Pending"
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Proposal", proposalSchema);
