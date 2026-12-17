
const dns = require("node:dns");

dns.setServers(["8.8.8.8", "1.1.1.1"]);

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const app = express();

/* =========================================
   CORS CONFIGURATION
========================================= */

const allowedOrigins = [
    process.env.FRONTEND_URL,
    "http://localhost:5500",
    "http://127.0.0.1:5500",
    "http://localhost:8080",
    "http://127.0.0.1:8080",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000"
].filter(Boolean);

app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        console.error("CORS blocked origin:", origin);

        return callback(
            new Error("This origin is not allowed by CORS.")
        );
    }
}));

/* =========================================
   MIDDLEWARE
========================================= */

app.use(express.json({ limit: "1mb" }));

/* =========================================
   API ROUTES
========================================= */

const authRoutes = require("./routes/auth");
const projectRoutes = require("./routes/projects");
const taskRoutes = require("./routes/tasks");
const updateRoutes = require("./routes/updates");
const documentRoutes = require("./routes/documents");

app.use("/api/auth", authRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/updates", updateRoutes);
app.use("/api/documents", documentRoutes);

/* =========================================
   HOME ROUTE
========================================= */

app.get("/", (req, res) => {
    res.send("Suro Bharati Project Manager API is running");
});

/* =========================================
   API HEALTH CHECK
========================================= */

app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "Backend API is running",
        database:
            mongoose.connection.readyState === 1
                ? "Connected"
                : "Disconnected"
    });
});

/* =========================================
   START SERVER
========================================= */

async function startServer() {
    try {
        if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
            throw new Error(
                "MONGO_URI or JWT_SECRET is missing from environment variables."
            );
        }

        await mongoose.connect(process.env.MONGO_URI);

        console.log("MongoDB connected successfully");

        const PORT = process.env.PORT || 5000;

        app.listen(PORT, "0.0.0.0", () => {
            console.log(`Server is running on port ${PORT}`);
        });

    } catch (error) {
        console.error(
            "Server startup failed:",
            error.message
        );

        process.exit(1);
    }
}

startServer();
