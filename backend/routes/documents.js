
const express = require("express");
const mongoose = require("mongoose");
const multer = require("multer");
const cloudinary = require("cloudinary").v2;

const router = express.Router();

const Document = require("../models/Document");
const Project = require("../models/Project");

const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

const allowedMimeTypes = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "text/plain",
    "image/jpeg",
    "image/png",
    "image/webp"
];

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024
    },
    fileFilter: (req, file, callback) => {
        if (!allowedMimeTypes.includes(file.mimetype)) {
            return callback(
                new Error("Unsupported file type. Please upload PDF, Office, TXT or supported image files.")
            );
        }

        callback(null, true);
    }
});

router.use(authMiddleware);

// Get all documents
router.get("/", async (req, res) => {
    try {
        const documents = await Document.find()
            .sort({ createdAt: -1 });

        return res.json(documents);
    } catch (error) {
        console.error("Fetch documents error:", error);

        return res.status(500).json({
            message: "Failed to fetch documents."
        });
    }
});

// Upload document
router.post("/", (req, res, next) => {
    upload.single("document")(req, res, error => {
        if (error) {
            return res.status(400).json({
                message: error.code === "LIMIT_FILE_SIZE"
                    ? "File size cannot exceed 10 MB."
                    : error.message
            });
        }

        next();
    });
}, async (req, res) => {
    let uploadedFile = null;

    try {
        const { projectId, title } = req.body;

        if (
            typeof projectId !== "string" ||
            !mongoose.isValidObjectId(projectId) ||
            typeof title !== "string" ||
            !title.trim() ||
            !req.file
        ) {
            return res.status(400).json({
                message: "Valid project, title and file are required."
            });
        }

        const project = await Project.findById(projectId);

        if (!project) {
            return res.status(404).json({
                message: "Project not found."
            });
        }

        if (
            !process.env.CLOUDINARY_CLOUD_NAME ||
            !process.env.CLOUDINARY_API_KEY ||
            !process.env.CLOUDINARY_API_SECRET
        ) {
            return res.status(500).json({
                message: "File storage is not configured."
            });
        }

        const resourceType = req.file.mimetype.startsWith("image/")
            ? "image"
            : "raw";

        const result = await new Promise((resolve, reject) => {
            const stream = cloudinary.uploader.upload_stream(
                {
                    folder: "suro-bharati-documents",
                    resource_type: resourceType
                },
                (error, result) => {
                    if (error) {
                        reject(error);
                    } else {
                        resolve(result);
                    }
                }
            );

            stream.end(req.file.buffer);
        });

        uploadedFile = {
            publicId: result.public_id,
            resourceType
        };

        const document = await Document.create({
            projectId,
            title: title.trim(),
            originalName: req.file.originalname,
            fileUrl: result.secure_url,
            filePublicId: result.public_id,
            resourceType,
            mimeType: req.file.mimetype,
            size: req.file.size,
            uploadedBy: req.user.name
        });

        return res.status(201).json(document);

    } catch (error) {
        console.error("Document upload error:", error);

        if (uploadedFile) {
            try {
                await cloudinary.uploader.destroy(
                    uploadedFile.publicId,
                    {
                        resource_type: uploadedFile.resourceType
                    }
                );
            } catch (cleanupError) {
                console.error(
                    "Cloudinary cleanup error:",
                    cleanupError.message
                );
            }
        }

        return res.status(500).json({
            message: "Failed to upload document."
        });
    }
});

// Delete document - Admin only
router.delete("/:id", adminMiddleware, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: "Invalid document ID."
            });
        }

        const document = await Document.findById(req.params.id);

        if (!document) {
            return res.status(404).json({
                message: "Document not found."
            });
        }

        if (document.filePublicId) {
            await cloudinary.uploader.destroy(
                document.filePublicId,
                {
                    resource_type: document.resourceType || "raw"
                }
            );
        }

        await Document.findByIdAndDelete(req.params.id);

        return res.json({
            message: "Document deleted successfully."
        });

    } catch (error) {
        console.error("Delete document error:", error);

        return res.status(500).json({
            message: "Failed to delete document."
        });
    }
});

module.exports = router;
