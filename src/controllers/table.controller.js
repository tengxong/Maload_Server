const Table = require('../models/table.model');
const { Op, sequelize } = require('sequelize'); // Add sequelize here
// OR if you have a database config file:
// const sequelize = require('../configs/database'); // Import your sequelize instance

exports.create = async (req, res) => {
    try {
        const { tableNumber, title, qrCodeLink, capacity, location, floorLevel } = req.body;
        
        const existingTable = await Table.findOne({ where: { tableNumber } });
        if (existingTable) {
            return res.status(400).json({ message: 'Table number already exists' });
        }
        
        const table = await Table.create({
            tableNumber,
            title,
            qrCodeLink,
            capacity,
            location,
            floorLevel
        });

        return res.status(201).json(table);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.getAll = async (req, res) => {
    try {
        const { status, location, floorLevel } = req.query;
        
        const whereCondition = {};
        if (status) whereCondition.status = status;
        if (location) whereCondition.location = location;
        if (floorLevel) whereCondition.floorLevel = floorLevel;
        
        const tables = await Table.findAll({
            where: whereCondition,
            order: [['tableNumber', 'ASC']]
        });

        return res.status(200).json(tables);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.getById = async (req, res) => {
    try {
        const { id } = req.params;
        
        const table = await Table.findByPk(id);
        if (!table) {
            return res.status(404).json({ message: 'Table not found' });
        }

        return res.status(200).json(table);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.update = async (req, res) => {
    try {
        const { id } = req.params;
        const { tableNumber, title, qrCodeLink, capacity, location, floorLevel } = req.body;
        
        const table = await Table.findByPk(id);
        if (!table) {
            return res.status(404).json({ message: 'Table not found' });
        }

        await table.update({
            tableNumber,
            title,
            qrCodeLink,
            capacity,
            location,
            floorLevel
        });

        return res.status(200).json(table);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.updateStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        
        const table = await Table.findByPk(id);
        if (!table) {
            return res.status(404).json({ message: 'Table not found' });
        }

        await table.update({ status });
        return res.status(200).json({ message: 'Table status updated successfully' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.delete = async (req, res) => {
    try {
        const { id } = req.params;
        
        const table = await Table.findByPk(id);
        if (!table) {
            return res.status(404).json({ message: 'Table not found' });
        }

        await table.destroy();
        return res.status(200).json({ message: 'Table deleted successfully' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

// =====================report =======================================================
exports.getTableStats = async (req, res) => {
    try {
        // Get total count of all tables
        const totalTables = await Table.count();
        
        // Get count by status using Table.sequelize instead of global sequelize
        const statusCounts = await Table.findAll({
            attributes: [
                'status',
                [Table.sequelize.fn('COUNT', Table.sequelize.col('status')), 'count']
            ],
            group: ['status'],
            raw: true
        });

        // Initialize counts with 0
        let availableCount = 0;
        let occupiedCount = 0;
        let reservedCount = 0;
        let maintenanceCount = 0;

        // Map the results to variables
        statusCounts.forEach(item => {
            switch (item.status) {
                case 'AVAILABLE':
                    availableCount = parseInt(item.count);
                    break;
                case 'OCCUPIED':
                    occupiedCount = parseInt(item.count);
                    break;
                case 'RESERVED':
                    reservedCount = parseInt(item.count);
                    break;
                case 'MAINTENANCE':
                    maintenanceCount = parseInt(item.count);
                    break;
            }
        });

        // Calculate available tables (AVAILABLE status)
        const availableTables = availableCount;

        // Prepare table status array with Lao labels and colors
        const tableStatus = [
            { 
                name: 'ວ່າງ',           // Available
                value: availableCount, 
                color: '#4CAF50',        // Green
                status: 'AVAILABLE'
            },
            { 
                name: 'ມີຄົນ',          // Occupied
                value: occupiedCount, 
                color: '#F44336',        // Red
                status: 'OCCUPIED'
            },
            { 
                name: 'ຈອງແລ້ວ',        // Reserved
                value: reservedCount, 
                color: '#2196F3',        // Blue
                status: 'RESERVED'
            },
            { 
                name: 'ສ້ອມແປງ',        // Maintenance
                value: maintenanceCount, 
                color: '#FF9800',        // Orange
                status: 'MAINTENANCE'
            }
        ];

        // Filter out statuses with 0 count (optional)
        const filteredTableStatus = tableStatus.filter(status => status.value > 0);

        // Calculate percentage
        const availablePercentage = totalTables > 0 ? Math.round((availableTables / totalTables) * 100) : 0;

        return res.status(200).json({
            totalTables,
            availableTables,
            availablePercentage,
            tableStatus: filteredTableStatus, // or use tableStatus to show all statuses
            breakdown: {
                available: availableCount,
                occupied: occupiedCount,
                reserved: reservedCount,
                maintenance: maintenanceCount
            }
        });
    } catch (error) {
        console.error('Error fetching table statistics:', error);
        return res.status(500).json({ 
            message: 'Error fetching table statistics',
            error: error.message 
        });
    }
};

// Alternative method to get stats by location or floor
exports.getTableStatsByLocation = async (req, res) => {
    try {
        const { location, floorLevel } = req.query;
        
        const whereCondition = {};
        if (location) whereCondition.location = location;
        if (floorLevel) whereCondition.floorLevel = floorLevel;

        const totalTables = await Table.count({ where: whereCondition });
        
        const statusCounts = await Table.findAll({
            attributes: [
                'status',
                [Table.sequelize.fn('COUNT', Table.sequelize.col('status')), 'count']
            ],
            where: whereCondition,
            group: ['status'],
            raw: true
        });

        // Process the results similar to above...
        let availableCount = 0;
        let occupiedCount = 0;
        let reservedCount = 0;
        let maintenanceCount = 0;

        statusCounts.forEach(item => {
            switch (item.status) {
                case 'AVAILABLE':
                    availableCount = parseInt(item.count);
                    break;
                case 'OCCUPIED':
                    occupiedCount = parseInt(item.count);
                    break;
                case 'RESERVED':
                    reservedCount = parseInt(item.count);
                    break;
                case 'MAINTENANCE':
                    maintenanceCount = parseInt(item.count);
                    break;
            }
        });

        const tableStatus = [
            { name: 'ວ່າງ', value: availableCount, color: '#4CAF50', status: 'AVAILABLE' },
            { name: 'ມີຄົນ', value: occupiedCount, color: '#F44336', status: 'OCCUPIED' },
            { name: 'ຈອງແລ້ວ', value: reservedCount, color: '#2196F3', status: 'RESERVED' },
            { name: 'ສ້ອມແປງ', value: maintenanceCount, color: '#FF9800', status: 'MAINTENANCE' }
        ].filter(status => status.value > 0);

        return res.status(200).json({
            totalTables,
            availableTables: availableCount,
            availablePercentage: totalTables > 0 ? Math.round((availableCount / totalTables) * 100) : 0,
            tableStatus,
            filters: { location, floorLevel }
        });
    } catch (error) {
        console.error('Error fetching table statistics by location:', error);
        return res.status(500).json({ 
            message: 'Error fetching table statistics',
            error: error.message 
        });
    }
};