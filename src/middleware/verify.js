const jwt = require('jsonwebtoken');

const verify = (req, res, next) => {
    try {
        const fullToken = req.headers.authorization;

        if (!fullToken) {
            return res.status(401).json({ message: "Unauthorized: Token not found!" });
        }

        const tokenParts = fullToken.split(" ");

        if (tokenParts[0] !== "MALOAD" || !tokenParts[1]) {
            return res.status(401).json({ message: "Unauthorized: Invalid token format!" });
        }

        const token = tokenParts[1];
        let payload;

        try {
            payload = jwt.verify(token, 'maload');
        } catch (err) {
            return res.status(401).json({ message: "Unauthorized: Invalid or expired token!", error: err.message });
        }

        // Check if the user status is ADMIN
        if (payload.status !== "ADMIN") {
            return res.status(403).json({ message: "Forbidden: Insufficient privileges!" });
        }

        req.payload = payload;
        next();

    } catch (error) {
        req.payload = null;
        return res.status(500).json({ message: "Internal Server Error", error: error.message });
    }
};

module.exports = verify;
