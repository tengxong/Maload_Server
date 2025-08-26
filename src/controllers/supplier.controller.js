// controllers/supplier.controller.js
const Supplier = require('../models/supplier.model');
const { Op } = require("sequelize");

exports.create = async (req, res) => {
    try {
        const { companyName, username, address, email, phone, contactPerson, contactPhone, taxId, paymentTerms } = req.body;
        const avatar = req.file ? req.file.path : null;
        
        const existingSupplier = await Supplier.findOne({ 
            where: { 
                [Op.or]: [{ phone }, { email }] 
            } 
        });
        
        if (existingSupplier) {
            return res.status(400).json({ message: 'Phone or email already exists' });
        }
        
        const supplier = await Supplier.create({
            companyName,
            username,
            address,
            email,
            phone,
            avatar,
            contactPerson,
            contactPhone,
            taxId,
            paymentTerms
        });

        return res.status(201).json(supplier);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.getAll = async (req, res) => {
    try {
        const { status, page = 1, limit = 10, search } = req.query;
        const offset = (page - 1) * limit;
        
        // Build where condition
        let whereCondition = {};
        
        // Add status filter if provided
        if (status) {
            whereCondition.status = status;
        }
        
        // Add search condition if provided
        if (search && search.trim() !== '') {
            const searchTerm = search.trim();
            whereCondition[Op.or] = [
                {
                    companyName: {
                        [Op.like]: `%${searchTerm}%` // MySQL/MariaDB version
                    }
                },
                {
                    phone: {
                        [Op.like]: `%${searchTerm}%`
                    }
                },
                {
                    email: {
                        [Op.like]: `%${searchTerm}%`
                    }
                },
                {
                    contactPerson: {
                        [Op.like]: `%${searchTerm}%`
                    }
                },
                {
                    contactPhone: {
                        [Op.like]: `%${searchTerm}%`
                    }
                }
            ];
        }
        
        const suppliers = await Supplier.findAndCountAll({
            where: whereCondition,
            limit: parseInt(limit),
            offset: parseInt(offset),
            order: [['companyName', 'ASC']]
        });

        return res.status(200).json({
            suppliers: suppliers.rows,
            totalCount: suppliers.count,
            currentPage: parseInt(page),
            totalPages: Math.ceil(suppliers.count / limit),
            searchTerm: search || null
        });
    } catch (error) {
        console.error('Error in getAll suppliers:', error);
        return res.status(500).json({ 
            message: 'Internal server error',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
};

exports.getById = async (req, res) => {
    try {
        const { id } = req.params;
        
        const supplier = await Supplier.findByPk(id, {
            include: [{ 
                association: 'restaurantOrders',
                limit: 5,
                order: [['createdAt', 'DESC']]
            }]
        });
        
        if (!supplier) {
            return res.status(404).json({ message: 'Supplier not found' });
        }

        return res.status(200).json(supplier);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.update = async (req, res) => {
    try {
        const { id } = req.params;
        const { companyName, username, address, email, phone, contactPerson, contactPhone, taxId, paymentTerms } = req.body;
        
        const supplier = await Supplier.findByPk(id);
        if (!supplier) {
            return res.status(404).json({ message: 'Supplier not found' });
        }

        const updateData = { companyName, username, address, email, phone, contactPerson, contactPhone, taxId, paymentTerms };
        if (req.file) {
            updateData.avatar = req.file.path;
        }

        await supplier.update(updateData);
        return res.status(200).json(supplier);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.updateStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        
        const supplier = await Supplier.findByPk(id);
        if (!supplier) {
            return res.status(404).json({ message: 'Supplier not found' });
        }

        await supplier.update({ status });
        return res.status(200).json({ message: 'Supplier status updated successfully' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.delete = async (req, res) => {
    try {
        const { id } = req.params;
        
        const supplier = await Supplier.findByPk(id);
        if (!supplier) {
            return res.status(404).json({ message: 'Supplier not found' });
        }

        await supplier.destroy();
        return res.status(200).json({ message: 'Supplier deleted successfully' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};