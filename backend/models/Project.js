
const mongoose = require("mongoose");

const projectSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },
        description: {
            type: String,
            required: true,
            trim: true
        },
        assignedTo: {
            type: String,
            required: true
        },
        status: {
            type: String,
            enum: [
                "To Do",
                "In Progress",
                "Under Review",
                "Completed"
            ],
            default: "To Do"
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Project", projectSchema);
