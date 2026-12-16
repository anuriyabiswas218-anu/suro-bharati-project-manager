
const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const Project = require("../models/Project");
const Task = require("../models/Task");
const Update = require("../models/Update");
const Document = require("../models/Document");

const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");
const allowedStatuses = [
    "To Do",
    "In Progress",
    "Under Review",
    "Completed"
];

router.use(authMiddleware);

// Get all projects
router.get("/", async (req, res) => {
    try {
        const projects = await Project.find()
            .sort({ createdAt: -1 });

        return res.json(projects);

    } catch (error) {
        console.error("Fetch projects error:", error);

        return res.status(500).json({
            message: "Failed to fetch projects."
        });
    }
});

// Create project - Admin only
router.post("/", adminMiddleware, async (req, res) => {
    try {
        const { name, description, assignedTo, status } = req.body;
if (status && !allowedStatuses.includes(status)) {
    return res.status(400).json({
        message: "Invalid project status."
    });
}
        if (
            typeof name !== "string" ||
            typeof description !== "string" ||
            typeof assignedTo !== "string" ||
            !name.trim() ||
            !description.trim() ||
            !assignedTo.trim()
        ) {
            return res.status(400).json({
                message: "Please provide all required project details."
            });
        }

        const project = await Project.create({
            name: name.trim(),
            description: description.trim(),
            assignedTo: assignedTo.trim(),
            ...(status ? { status } : {})
        });

        return res.status(201).json(project);

    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
});

// Update project - Admin only
router.put("/:id", adminMiddleware, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: "Invalid project ID."
            });
        }

        const allowedFields = [
            "name",
            "description",
            "assignedTo",
            "status"
        ];

        const data = {};
        if (
    req.body.status !== undefined &&
    !allowedStatuses.includes(req.body.status)
) {
    return res.status(400).json({
        message: "Invalid project status."
    });
}

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                data[field] = req.body[field];
            }
        }

        if (
            ("name" in data &&
                (typeof data.name !== "string" || !data.name.trim())) ||
            ("description" in data &&
                (typeof data.description !== "string" || !data.description.trim())) ||
            ("assignedTo" in data &&
                (typeof data.assignedTo !== "string" || !data.assignedTo.trim()))
        ) {
            return res.status(400).json({
                message: "Invalid project details."
            });
        }

        if ("name" in data) data.name = data.name.trim();
        if ("description" in data) data.description = data.description.trim();
        if ("assignedTo" in data) data.assignedTo = data.assignedTo.trim();

        const project = await Project.findByIdAndUpdate(
            req.params.id,
            data,
            {
                new: true,
                runValidators: true
            }
        );

        if (!project) {
            return res.status(404).json({
                message: "Project not found."
            });
        }

        return res.json(project);

    } catch (error) {
        return res.status(400).json({
            message: error.message
        });
    }
});

// Delete project - Admin only
router.delete("/:id", adminMiddleware, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: "Invalid project ID."
            });
        }

        const project = await Project.findById(req.params.id);

        if (!project) {
            return res.status(404).json({
                message: "Project not found."
            });
        }

        const [taskCount, updateCount, documentCount] =
            await Promise.all([
                Task.countDocuments({ projectId: project._id }),
                Update.countDocuments({ projectId: project._id }),
                Document.countDocuments({ projectId: project._id })
            ]);

        if (taskCount || updateCount || documentCount) {
            return res.status(409).json({
                message: "This project has related tasks, updates or documents. Remove them first."
            });
        }

        await project.deleteOne();

        return res.json({
            message: "Project deleted successfully."
        });

    } catch (error) {
        console.error("Delete project error:", error);

        return res.status(500).json({
            message: "Failed to delete project."
        });
    }
});

module.exports = router;
