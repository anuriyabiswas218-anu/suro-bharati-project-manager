const adminMiddleware = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({
            message: "Authentication required. Please login."
        });
    }

    if (req.user.role !== "Admin") {
        return res.status(403).json({
            message: "Access denied. Admin permission required."
        });
    }

    next();
};

module.exports = adminMiddleware;