
const mongoose = require("mongoose");

const documentSchema = new mongoose.Schema(
    {
        projectId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Project",
            required: true
        },
        title: {
            type: String,
            required: true,
            trim: true
        },
        originalName: {
            type: String,
            required: true
        },
        fileUrl: {
            type: String,
            required: true
        },
        filePublicId: {
            type: String,
            default: ""
        },
        resourceType: {
            type: String,
            default: "raw"
        },
        mimeType: {
            type: String,
            default: ""
        },
        size: {
            type: Number,
            default: 0
        },
        uploadedBy: {
            type: String,
            required: true
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Document", documentSchema);
