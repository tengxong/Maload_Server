const Inventory = require('../models/inventory.model');
const Product = require('../models/product.model');
const Employee = require('../models/employee.model');
const { Op, sequelize } = require("sequelize");
// Make sure to import your sequelize instance - adjust path as needed:
// const { sequelize } = require('../config/database');
// OR const { sequelize } = require('../models');

exports.getAll = async (req, res) => {
    try {
        const { lowStock, page = 1, limit = 10 } = req.query;
        const offset = (page - 1) * limit;
        
        let whereCondition = {};
        
        const inventory = await Inventory.findAndCountAll({
            where: whereCondition,
            include: [
                { 
                    association: 'product', 
                    attributes: ['id', 'title', 'unit', 'price', 'status', 'image'],
                    include: [{ association: 'productType', attributes: ['id', 'title'] }]
                },
                { association: 'updatedByEmployee', attributes: ['id', 'username'] }
            ],
            limit: parseInt(limit),
            offset: parseInt(offset),
            order: [['lastUpdated', 'DESC']]
        });

        // Filter low stock items in JavaScript if needed
        let filteredRows = inventory.rows;
        if (lowStock === 'true') {
            filteredRows = inventory.rows.filter(item => 
                item.currentStock <= item.minimumStock
            );
        }

        return res.status(200).json({
            inventory: filteredRows,
            totalCount: lowStock === 'true' ? filteredRows.length : inventory.count,
            currentPage: parseInt(page),
            totalPages: lowStock === 'true' ? 
                Math.ceil(filteredRows.length / limit) : 
                Math.ceil(inventory.count / limit)
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.getById = async (req, res) => {
    try {
        const { id } = req.params;
        
        const inventory = await Inventory.findByPk(id, {
            include: [
                { association: 'product' },
                { association: 'updatedByEmployee', attributes: { exclude: ['password'] } }
            ]
        });
        
        if (!inventory) {
            return res.status(404).json({ message: 'Inventory item not found' });
        }

        return res.status(200).json(inventory);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.update = async (req, res) => {
    try {
        const { id } = req.params;
        const { minimumStock, maximumStock, costPrice, updatedBy } = req.body;
        
        const inventory = await Inventory.findByPk(id);
        if (!inventory) {
            return res.status(404).json({ message: 'Inventory item not found' });
        }

        await inventory.update({
            minimumStock,
            maximumStock,
            costPrice,
            updatedBy,
            lastUpdated: new Date()
        });

        return res.status(200).json(inventory);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.adjustStock = async (req, res) => {
    try {
        const { id } = req.params;
        const { adjustment, reason, updatedBy } = req.body; // adjustment can be positive or negative
        
        const inventory = await Inventory.findByPk(id);
        if (!inventory) {
            return res.status(404).json({ message: 'Inventory item not found' });
        }

        const previousStock = inventory.currentStock;
        const newStock = previousStock + adjustment;
        
        if (newStock < 0) {
            return res.status(400).json({ message: 'Stock cannot be negative' });
        }

        await inventory.update({
            currentStock: newStock,
            updatedBy,
            lastUpdated: new Date()
        });

        return res.status(200).json({
            message: 'Stock adjusted successfully',
            previousStock,
            adjustment,
            newStock,
            reason
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.getLowStockItems = async (req, res) => {
    try {
        const lowStockItems = await Inventory.findAll({
            include: [
                { 
                    association: 'product', 
                    attributes: ['id', 'title', 'unit','image'],
                    include: [{ association: 'productType', attributes: ['id', 'title'] }]
                }
            ]
        });

        // Filter in JavaScript
        const filteredItems = lowStockItems.filter(item => 
            item.currentStock <= item.minimumStock
        );

        // Sort by how far below minimum stock
        filteredItems.sort((a, b) => 
            (a.currentStock - a.minimumStock) - (b.currentStock - b.minimumStock)
        );

        return res.status(200).json({
            lowStockItems: filteredItems,
            count: filteredItems.length
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.getInventorySummary = async (req, res) => {
    try {
        // Get all inventory items without using sequelize functions
        const allInventory = await Inventory.findAll();

        // Calculate summary using JavaScript
        let totalItems = allInventory.length;
        let totalStock = 0;
        let totalValue = 0;
        let lowStockCount = 0;
        let outOfStockCount = 0;

        allInventory.forEach(item => {
            const currentStock = parseInt(item.currentStock) || 0;
            const minimumStock = parseInt(item.minimumStock) || 0;
            const costPrice = parseFloat(item.costPrice) || 0;

            totalStock += currentStock;
            totalValue += currentStock * costPrice;

            if (currentStock <= minimumStock) {
                lowStockCount++;
            }

            if (currentStock === 0) {
                outOfStockCount++;
            }
        });

        // Round total value to 2 decimal places
        totalValue = Math.round(totalValue * 100) / 100;

        const summary = {
            totalItems,
            totalStock,
            totalValue,
            lowStockCount,
            outOfStockCount
        };

        return res.status(200).json(summary);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};