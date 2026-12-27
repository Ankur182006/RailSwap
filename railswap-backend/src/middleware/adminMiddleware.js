const adminMiddleware = (req, res, next) => {
    try {
        // authMiddleware ke baad req.user available hona chahiye
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: "Authentication required.",
            });
        }

        const allowedRoles = [
            "admin",
            "support_admin",
            "operations_admin",
            "verification_admin",
            "super_admin",
        ];

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Admin access required.",
            });
        }

        // Blocked/suspended admin ko access nahi
        if (
            req.user.status === "blocked" ||
            req.user.status === "suspended"
        ) {
            return res.status(403).json({
                success: false,
                message: "Admin account is not active.",
            });
        }

        next();
    } catch (error) {
        console.error(
            "Admin middleware error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Admin authorization failed.",
        });
    }
};

export default adminMiddleware;