const Employee = require('../models/employee.model');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { Op } = require("sequelize");
const path = require('path');
const fs = require('fs');

exports.create = async (req, res) => {
    try {
        const { username, phone, role, address, email, password, position, gender, dateOfBirth, salary, employmentDate } = req.body;
        
        // Check if phone number already exists
        const existingEmployee = await Employee.findOne({ where: { phone } });
        if (existingEmployee) {
            return res.status(400).json({ message: 'Phone number already exists' });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);
        
        // Handle avatar upload
        let avatarPath = null;
        if (req.file) {
            avatarPath = req.file.path; // This will be the relative path from multer
        }
        
        // Create employee
        const employee = await Employee.create({
            username,
            phone,
            role,
            address,
            email,
            password: hashedPassword,
            position,
            gender,
            dateOfBirth,
            salary,
            employmentDate,
            avatar: avatarPath
        });

        const { password: _, ...employeeData } = employee.toJSON();
        return res.status(201).json(employeeData);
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

exports.login = async (req, res) => {
    try {
        const { phone, password } = req.body;
        
        const employee = await Employee.findOne({ where: { phone } });
        if (!employee) {
            return res.status(404).json({ message: 'Employee not found' });
        }

        // Check if employee is active
        if (employee.status !== 'ACTIVE') {
            return res.status(403).json({ message: 'Account is not active' });
        }

        const isValidPassword = await bcrypt.compare(password, employee.password);
        if (!isValidPassword) {
            return res.status(401).json({ message: 'Invalid password' });
        }

        const token = jwt.sign(
            { id: employee.id, phone: employee.phone, role: employee.role, type: 'employee' },
            process.env.SECRET_KEY || 'maload_By_HUEVANG',
            { expiresIn: '7d' }
        );

        const { password: _, ...employeeData } = employee.toJSON();
        return res.status(200).json({ token, employee: employeeData });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.getAll = async (req, res) => {
    try {
        const { 
            role, 
            status, 
            search, 
            page = 1, 
            limit = 10, 
            sortBy = 'createdAt', 
            sortOrder = 'DESC' 
        } = req.query;
        
        const offset = (page - 1) * limit;
        
        // Build where condition
        const whereCondition = {};
        if (role) whereCondition.role = role;
        if (status) whereCondition.status = status;
        
        // Add search functionality
        if (search) {
            whereCondition[Op.or] = [
                { username: { [Op.like]: `%${search}%` } },
                { phone: { [Op.like]: `%${search}%` } },
                { email: { [Op.like]: `%${search}%` } }
            ];
        }
        
        // Build order condition
        const orderCondition = [[sortBy, sortOrder.toUpperCase()]];
        
        const employees = await Employee.findAndCountAll({
            where: whereCondition,
            attributes: { exclude: ['password'] },
            limit: parseInt(limit),
            offset: parseInt(offset),
            order: orderCondition
        });

        const totalPages = Math.ceil(employees.count / limit);
        const currentPage = parseInt(page);

        return res.status(200).json({
            employees: employees.rows,
            totalCount: employees.count,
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
        
        const employee = await Employee.findByPk(id, {
            attributes: { exclude: ['password'] }
        });
        
        if (!employee) {
            return res.status(404).json({ message: 'Employee not found' });
        }

        return res.status(200).json(employee);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.update = async (req, res) => {
    try {
        const { id } = req.params;
        const { username, phone, role, address, email, position, gender, dateOfBirth, salary } = req.body;
        
        const employee = await Employee.findByPk(id);
        if (!employee) {
            return res.status(404).json({ message: 'Employee not found' });
        }

        // Check if phone number is being changed and if it already exists
        if (phone && phone !== employee.phone) {
            const existingEmployee = await Employee.findOne({ 
                where: { 
                    phone,
                    id: { [Op.ne]: id } // Exclude current employee
                } 
            });
            if (existingEmployee) {
                return res.status(400).json({ message: 'Phone number already exists' });
            }
        }

        // Handle avatar update
        let updateData = {
            username,
            phone,
            role,
            address,
            email,
            position,
            gender,
            dateOfBirth,
            salary
        };

        // If new avatar is uploaded
        if (req.file) {
            // Delete old avatar if exists
            if (employee.avatar) {
                const oldAvatarPath = path.join(__dirname, '..', employee.avatar);
                fs.unlink(oldAvatarPath, (err) => {
                    if (err) console.error('Error deleting old avatar:', err);
                });
            }
            updateData.avatar = req.file.path;
        }

        await employee.update(updateData);

        const { password: _, ...employeeData } = employee.toJSON();
        return res.status(200).json(employeeData);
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
        const validStatuses = ['ACTIVE', 'INACTIVE', 'TERMINATED'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ message: 'Invalid status' });
        }
        
        const employee = await Employee.findByPk(id);
        if (!employee) {
            return res.status(404).json({ message: 'Employee not found' });
        }

        await employee.update({ status });
        return res.status(200).json({ message: 'Employee status updated successfully' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.delete = async (req, res) => {
    try {
        const { id } = req.params;
        
        const employee = await Employee.findByPk(id);
        if (!employee) {
            return res.status(404).json({ message: 'Employee not found' });
        }

        // Delete avatar file if exists
        if (employee.avatar) {
            const avatarPath = path.join(__dirname, '..', employee.avatar);
            fs.unlink(avatarPath, (err) => {
                if (err) console.error('Error deleting avatar file:', err);
            });
        }

        await employee.destroy();
        return res.status(200).json({ message: 'Employee deleted successfully' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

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
        
        // Find employee by phone
        const employee = await Employee.findOne({ where: { phone } });
        if (!employee) {
            return res.status(404).json({ message: 'Employee not found' });
        }

        // Hash new password
        const hashedPassword = await bcrypt.hash(newPassword, 10);
        
        // Update password
        await employee.update({ password: hashedPassword });
        
        return res.status(200).json({ message: 'Password reset successfully' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};