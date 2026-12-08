const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
    {
        walletAddress: {
            type: String,
            required: true,
            unique: true,
            lowercase: true
        },

        name: {
            type: String,
            required: true
        },

        bio: {
            type: String,
            default: ""
        },

        skills: {
            type: [String],
            default: []
        },

        role: {
            type: String,
            enum: ["client", "freelancer", "arbiter"],
            default: "freelancer"
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("User", userSchema);
