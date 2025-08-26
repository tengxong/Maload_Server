// To move the JWT generation logic into a separate function in the utils folder, you can follow these steps:
// Step 1: Create a Utility Function

// Create a file named jwtUtils.js (or any preferred name) in your utils folder. Define a function to handle the token generation.
// utils/jwtUtils.js

const jwt = require('jsonwebtoken');

const generateToken = (payload, secret = 'maload_By_HUEVANG', options = { expiresIn: '7d' }) => {
    return jwt.sign(payload, secret, options);
};

module.exports = { generateToken };