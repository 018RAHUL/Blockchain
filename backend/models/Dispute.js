const mongoose = require("mongoose");

const disputeSchema = new mongoose.Schema(
    {
        projectId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Project",
            required: true
        },

        raisedBy: {
            type: String,
            required: true
        },

        reason: {
            type: String,
            required: true
        },

        status: {
            type: String,
            enum: ["Open", "Resolved"],
            default: "Open"
        },

        resolution: {
            type: String,
            default: ""
        },

        resolutionTxHash: {
            type: String,
            default: ""
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Dispute", disputeSchema);
