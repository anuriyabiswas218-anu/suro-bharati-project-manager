
const mongoose = require("mongoose");

const taskSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },
        description: {
            type: String,
            trim: true,
            default: ""
        },
        projectId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Project",
            required: true
        },
        assignedTo: {
            type: String,
            required: true
        },
        startDate: {
            type: Date,
            required: true
        },
        deadline: {
            type: Date,
            required: true
        },
        priority: {
            type: String,
            enum: ["High", "Medium", "Low"],
            required: true
        },
        status: {
            type: String,
            enum: ["To Do", "In Progress", "Under Review", "Completed"],
            default: "To Do"
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Task", taskSchema);
