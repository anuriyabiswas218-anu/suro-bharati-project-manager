
const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const Task = require("../models/Task");
const Project = require("../models/Project");
const User = require("../models/User");

const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");

router.use(authMiddleware);

const allowedStatuses = [
    "To Do",
    "In Progress",
    "Under Review",
    "Completed"
];

const allowedPriorities = ["High", "Medium", "Low"];

function validDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    return !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value;
}

async function validateTaskDetails(data) {
    if (
        typeof data.name !== "string" ||
        !data.name.trim() ||
        typeof data.description !== "string" ||
        typeof data.projectId !== "string" ||
        !mongoose.isValidObjectId(data.projectId) ||
        typeof data.assignedTo !== "string" ||
        !data.assignedTo.trim() ||
        !validDate(data.startDate) ||
        !validDate(data.deadline) ||
        data.deadline < data.startDate ||
        !allowedPriorities.includes(data.priority) ||
        !allowedStatuses.includes(data.status)
    ) {
        return "Please provide valid task details.";
    }

    const [project, member] = await Promise.all([
        Project.findById(data.projectId),
        User.findOne({
            name: data.assignedTo.trim(),
            role: "Team Member"
        })
    ]);

    if (!project) {
        return "Selected project does not exist.";
    }

    if (!member) {
        return "Selected team member does not exist.";
    }

    return null;
}

// Get all tasks
router.get("/", async (req, res) => {
    try {
        const tasks = await Task.find().sort({ createdAt: -1 });
        return res.json(tasks);
    } catch (error) {
        console.error("Fetch tasks error:", error);

        return res.status(500).json({
            message: "Failed to fetch tasks."
        });
    }
});

// Create task - Admin only
router.post("/", adminMiddleware, async (req, res) => {
    try {
        const data = {
            name: req.body.name,
            description: req.body.description ?? "",
            projectId: req.body.projectId,
            assignedTo: req.body.assignedTo,
            startDate: req.body.startDate,
            deadline: req.body.deadline,
            priority: req.body.priority,
            status: req.body.status || "To Do"
        };

        if (typeof data.description !== "string") {
            return res.status(400).json({
                message: "Invalid task description."
            });
        }

        const validationError = await validateTaskDetails(data);

        if (validationError) {
            return res.status(400).json({
                message: validationError
            });
        }

        const task = await Task.create({
            ...data,
            name: data.name.trim(),
            description: data.description.trim(),
            assignedTo: data.assignedTo.trim()
        });

        return res.status(201).json(task);
    } catch (error) {
        console.error("Create task error:", error);

        return res.status(400).json({
            message: "Failed to create task."
        });
    }
});

// Update task
router.put("/:id", async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: "Invalid task ID."
            });
        }

        const task = await Task.findById(req.params.id);

        if (!task) {
            return res.status(404).json({
                message: "Task not found."
            });
        }

        // Team Members can only update their own task status
        if (req.user.role !== "Admin") {
            if (task.assignedTo !== req.user.name) {
                return res.status(403).json({
                    message: "You can only update your assigned tasks."
                });
            }

            if (
                Object.keys(req.body).length !== 1 ||
                !allowedStatuses.includes(req.body.status)
            ) {
                return res.status(403).json({
                    message: "Team Members can only update task status."
                });
            }

            task.status = req.body.status;
            await task.save();

            return res.json(task);
        }

        // Admin can update task details
        const allowedFields = [
            "name",
            "description",
            "projectId",
            "assignedTo",
            "startDate",
            "deadline",
            "priority",
            "status"
        ];

        const updates = {};

        for (const field of allowedFields) {
            if (Object.prototype.hasOwnProperty.call(req.body, field)) {
                updates[field] = req.body[field];
            }
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                message: "No task details provided."
            });
        }

        const updatedData = {
            name: updates.name ?? task.name,
            description: updates.description ?? task.description,
            projectId: String(updates.projectId ?? task.projectId),
            assignedTo: updates.assignedTo ?? task.assignedTo,
            startDate: updates.startDate
                ? String(updates.startDate).slice(0, 10)
                : new Date(task.startDate).toISOString().slice(0, 10),
            deadline: updates.deadline
                ? String(updates.deadline).slice(0, 10)
                : new Date(task.deadline).toISOString().slice(0, 10),
            priority: updates.priority ?? task.priority,
            status: updates.status ?? task.status
        };

        if (typeof updatedData.description !== "string") {
            return res.status(400).json({
                message: "Invalid task description."
            });
        }

        const validationError = await validateTaskDetails(updatedData);

        if (validationError) {
            return res.status(400).json({
                message: validationError
            });
        }

        Object.assign(task, {
            ...updatedData,
            name: updatedData.name.trim(),
            description: updatedData.description.trim(),
            assignedTo: updatedData.assignedTo.trim()
        });

        await task.save();

        return res.json(task);
    } catch (error) {
        console.error("Update task error:", error);

        return res.status(400).json({
            message: "Failed to update task."
        });
    }
});

// Delete task - Admin only
router.delete("/:id", adminMiddleware, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: "Invalid task ID."
            });
        }

        const task = await Task.findByIdAndDelete(req.params.id);

        if (!task) {
            return res.status(404).json({
                message: "Task not found."
            });
        }

        return res.json({
            message: "Task deleted successfully."
        });
    } catch (error) {
        console.error("Delete task error:", error);

        return res.status(500).json({
            message: "Failed to delete task."
        });
    }
});

module.exports = router;
