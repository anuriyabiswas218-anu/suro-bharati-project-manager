
const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const Update = require("../models/Update");
const Project = require("../models/Project");
const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");

router.use(authMiddleware);

// Get all updates
router.get("/", async (req, res) => {
    try {
        const updates = await Update.find().sort({ createdAt: -1 });
        return res.json(updates);
    } catch (error) {
        return res.status(500).json({
            message: "Failed to fetch updates."
        });
    }
});

// Add update - Admin and Team Member
router.post("/", async (req, res) => {
    try {
        const { projectId, message } = req.body;

        if (
            typeof projectId !== "string" ||
            !mongoose.isValidObjectId(projectId) ||
            typeof message !== "string" ||
            !message.trim()
        ) {
            return res.status(400).json({
                message: "A valid project and message are required."
            });
        }

        const project = await Project.findById(projectId);

        if (!project) {
            return res.status(404).json({
                message: "Project not found."
            });
        }

        const update = await Update.create({
            projectId,
            message: message.trim(),
            author: req.user.name
        });

        return res.status(201).json(update);
    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
});

// Delete update - Admin only
router.delete("/:id", adminMiddleware, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: "Invalid update ID."
            });
        }

        const update = await Update.findByIdAndDelete(req.params.id);

        if (!update) {
            return res.status(404).json({
                message: "Update not found."
            });
        }

        return res.json({
            message: "Update deleted successfully."
        });
    } catch (error) {
        return res.status(500).json({
            message: "Failed to delete update."
        });
    }
});

module.exports = router;
