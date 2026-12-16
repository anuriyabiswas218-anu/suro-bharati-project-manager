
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
            enum: ["Planning", "In Progress", "Completed"],
            default: "Planning"
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Project", projectSchema);
