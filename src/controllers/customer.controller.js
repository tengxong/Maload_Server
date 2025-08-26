const Customer = require('../models/customer.model');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { Op } = require("sequelize");
const path = require('path');
const fs = require('fs');

// Updated create method with avatar upload support
exports.create = async (req, res) => {
    try {
        const { username, phone, address, email, password, gender, dateOfBirth } = req.body;

        // Validate required fields
        if (!username || !phone || !password) {
            return res.status(400).json({ message: 'Username, phone, and password are required' });
        }

        // Check if customer already exists
        const existingCustomer = await Customer.findOne({ where: { phone } });
        if (existingCustomer) {
            return res.status(400).json({ message: 'Phone number already exists' });
        }

        // Use consistent salt rounds (10 is standard)
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(password, saltRounds);

        // Handle avatar upload
        let avatarPath = null;
        if (req.file) {
            avatarPath = req.file.path; // This will be the relative path from multer
        } else {
            // Generate default avatar image URL if no file uploaded
            avatarPath = null;
        }

        // Create customer
        const customer = await Customer.create({
            username,
            phone,
            address,
            email,
            password: hashedPassword,
            gender,
            dateOfBirth,
            avatar: avatarPath,
        });

        // Remove password from response
        const { password: _, ...customerData } = customer.toJSON();
        return res.status(201).json(customerData);
    } catch (error) {
        // If there was an error and a file was uploaded, delete it
        if (req.file) {
            fs.unlink(req.file.path, (err) => {
                if (err) console.error('Error deleting uploaded file:', err);
            });
        }
        return res.status(500).json({ message: error.message });
    }
};

// Reset password endpoint
exports.resetPassword = async (req, res) => {
    try {
        const { phone, newPassword } = req.body;
        
        // Validate input
        if (!phone || !newPassword) {
            return res.status(400).json({ message: 'Phone and new password are required' });
        }

        if (newPassword.length < 3) {
            return res.status(400).json({ message: 'Password must be at least 3 characters long' });
        }
        
        const customer = await Customer.findOne({ where: { phone } });
        if (!customer) {
            return res.status(404).json({ message: 'Customer not found' });
        }

        // Hash the new password
        const hashedPassword = await bcrypt.hash(newPassword, 10);
        
        // Update the password
        await customer.update({ password: hashedPassword });
        
        return res.status(200).json({ message: 'Password reset successfully' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.login = async (req, res) => {
    try {
        const { phone, password } = req.body;
        
        // Validate required fields
        if (!phone || !password) {
            return res.status(400).json({ message: 'Phone and password are required' });
        }

        // Find customer by phone
        const customer = await Customer.findOne({ where: { phone } });
        if (!customer) {
            return res.status(404).json({ message: 'Customer not found' });
        }

        // Check if customer is active
        if (customer.status === 'BLOCKED') {
            return res.status(403).json({ message: 'Account is blocked' });
        }

        if (customer.status === 'INACTIVE') {
            return res.status(403).json({ message: 'Account is inactive' });
        }

        // Compare password
        const isValidPassword = await bcrypt.compare(password, customer.password);

        if (!isValidPassword) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        // Generate JWT token
        const token = jwt.sign(
            { 
                id: customer.id, 
                phone: customer.phone, 
                type: 'customer' 
            },
            process.env.SECRET_KEY || 'maload_By_HUEVANG',
            { expiresIn: '7d' }
        );

        // Remove password from response
        const { password: _, ...customerData } = customer.toJSON();
        
        return res.status(200).json({ 
            message: 'Login successful',
            token, 
            customer: customerData 
        });
    } catch (error) {
        return res.status(500).json({ message: 'Server error during login' });
    }
};

// Get all customers with advanced filtering and search
exports.getAll = async (req, res) => {
    try {
        const { 
            status, 
            gender,
            search,
            page = 1, 
            limit = 10,
            sortBy = 'createdAt',
            sortOrder = 'DESC'
        } = req.query;

        const offset = (page - 1) * limit;
        
        // Build where condition
        let whereCondition = {};
        
        if (status) {
            whereCondition.status = status;
        }
        
        if (gender) {
            whereCondition.gender = gender;
        }
        
        // Search functionality
        if (search) {
            whereCondition[Op.or] = [
                { username: { [Op.like]: `%${search}%` } },
                { phone: { [Op.like]: `%${search}%` } },
                { email: { [Op.like]: `%${search}%` } }
            ];
        }
        
        const customers = await Customer.findAndCountAll({
            where: whereCondition,
            attributes: { exclude: ['password'] },
            limit: parseInt(limit),
            offset: parseInt(offset),
            order: [[sortBy, sortOrder.toUpperCase()]]
        });

        const totalPages = Math.ceil(customers.count / limit);
        const currentPage = parseInt(page);

        return res.status(200).json({
            customers: customers.rows,
            totalCount: customers.count,
            currentPage: currentPage,
            totalPages: totalPages,
            hasNextPage: currentPage < totalPages,
            hasPrevPage: currentPage > 1
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.getById = async (req, res) => {
    try {
        const { id } = req.params;
        
        const customer = await Customer.findByPk(id, {
            attributes: { exclude: ['password'] }
        });
        
        if (!customer) {
            return res.status(404).json({ message: 'Customer not found' });
        }

        return res.status(200).json(customer);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

// Updated update method with avatar upload support
exports.update = async (req, res) => {
    try {
        const { id } = req.params;
        const { username, phone, address, email, gender, dateOfBirth } = req.body;
        
        const customer = await Customer.findByPk(id);
        if (!customer) {
            return res.status(404).json({ message: 'Customer not found' });
        }

        // Check if phone is being changed and if it's unique
        if (phone && phone !== customer.phone) {
            const existingCustomer = await Customer.findOne({ 
                where: { 
                    phone,
                    id: { [Op.ne]: id }
                }
            });
            if (existingCustomer) {
                return res.status(400).json({ message: 'Phone number already exists' });
            }
        }

        // Handle avatar update
        let updateData = {
            username: username || customer.username,
            phone: phone || customer.phone,
            address,
            email,
            gender,
            dateOfBirth
        };

        // If new avatar is uploaded
        if (req.file) {
            // Delete old avatar if it exists and is not a URL
            if (customer.avatar && !customer.avatar.startsWith('http')) {
                const oldAvatarPath = path.join(__dirname, '..', customer.avatar);
                fs.unlink(oldAvatarPath, (err) => {
                    if (err) console.error('Error deleting old avatar:', err);
                });
            }
            updateData.avatar = req.file.path;
        }

        await customer.update(updateData);

        const { password: _, ...customerData } = customer.toJSON();
        return res.status(200).json(customerData);
    } catch (error) {
        // If there was an error and a file was uploaded, delete it
        if (req.file) {
            fs.unlink(req.file.path, (err) => {
                if (err) console.error('Error deleting uploaded file:', err);
            });
        }
        return res.status(500).json({ message: error.message });
    }
};

exports.updateStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        
        // Validate status
        const validStatuses = ['ACTIVE', 'INACTIVE', 'BLOCKED'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ message: 'Invalid status value' });
        }

        const customer = await Customer.findByPk(id);
        if (!customer) {
            return res.status(404).json({ message: 'Customer not found' });
        }

        await customer.update({ status });
        return res.status(200).json({ message: 'Customer status updated successfully' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.delete = async (req, res) => {
    try {
        const { id } = req.params;
        
        const customer = await Customer.findByPk(id);
        if (!customer) {
            return res.status(404).json({ message: 'Customer not found' });
        }

        // Delete avatar file if it exists and is not a URL
        if (customer.avatar && !customer.avatar.startsWith('http')) {
            const avatarPath = path.join(__dirname, '..', customer.avatar);
            fs.unlink(avatarPath, (err) => {
                if (err) console.error('Error deleting avatar file:', err);
            });
        }

        await customer.destroy();
        return res.status(200).json({ message: 'Customer deleted successfully' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};