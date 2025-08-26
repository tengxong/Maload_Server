const ProductType = require('../models/productType.model');

exports.create = async (req, res) => {
    console.log('showing file', req.file);
    console.log('showing body', req.body);
    try {
        const { title, description, sortOrder } = req.body;
        const image = req.file ? req.file.path : null;
        
        const productType = await ProductType.create({
            title,
            image,
            description,
            sortOrder
        });

        return res.status(201).json(productType);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.getAll = async (req, res) => {
    try {
        const { 
            page = 1, 
            limit = 10, 
            status, 
            search, 
            sortBy = 'sortOrder', 
            sortOrder = 'ASC' 
        } = req.query;

        // Convert page and limit to integers
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const offset = (pageNum - 1) * limitNum;

        // Build where condition
        const whereCondition = {};
        
        // Status filter
        if (status) {
            whereCondition.status = status;
        }

        // Search functionality
        if (search) {
            const { Op } = require('sequelize');
            whereCondition[Op.or] = [
                { title: { [Op.iLike]: `%${search}%` } },
                { description: { [Op.iLike]: `%${search}%` } }
            ];
        }

        // Valid sort fields
        const validSortFields = ['id', 'title', 'sortOrder', 'status', 'createdAt', 'updatedAt'];
        const validSortOrders = ['ASC', 'DESC'];
        
        // Validate sortBy and sortOrder
        const orderBy = validSortFields.includes(sortBy) ? sortBy : 'sortOrder';
        const orderDirection = validSortOrders.includes(sortOrder.toUpperCase()) ? sortOrder.toUpperCase() : 'ASC';

        // Build order array - always include sortOrder and title as secondary sorts
        const orderArray = [];
        
        if (orderBy !== 'sortOrder') {
            orderArray.push([orderBy, orderDirection]);
        }
        orderArray.push(['sortOrder', 'ASC']);
        orderArray.push(['title', 'ASC']);

        // Get total count for pagination
        const totalCount = await ProductType.count({
            where: whereCondition
        });

        // Get paginated results
        const productTypes = await ProductType.findAll({
            where: whereCondition,
            order: orderArray,
            limit: limitNum,
            offset: offset
        });

        // Calculate pagination metadata
        const totalPages = Math.ceil(totalCount / limitNum);
        const hasNextPage = pageNum < totalPages;
        const hasPrevPage = pageNum > 1;

        return res.status(200).json({
            productTypes,
            totalCount,
            currentPage: pageNum,
            totalPages,
            hasNextPage,
            hasPrevPage
        });

    } catch (error) {
        console.error('Error fetching product types:', error);
        return res.status(500).json({ 
            message: 'Error fetching product types',
            error: error.message 
        });
    }
};
exports.getById = async (req, res) => {
    try {
        const { id } = req.params;
        
        // FIXED: Removed the problematic include with 'products' association
        const productType = await ProductType.findByPk(id);
        
        if (!productType) {
            return res.status(404).json({ message: 'Product type not found' });
        }

        // Convert to JSON and add full image URL
        const result = productType.toJSON();
        return res.status(200).json(result);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.update = async (req, res) => {
    try {
        const { id } = req.params;
        const { title, description, sortOrder } = req.body;
        
        const productType = await ProductType.findByPk(id);
        if (!productType) {
            return res.status(404).json({ message: 'Product type not found' });
        }

        const updateData = { title, description, sortOrder };
        if (req.file) {
            updateData.image = req.file.path;
        }

        await productType.update(updateData);
        return res.status(200).json(productType);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.updateStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        
        const productType = await ProductType.findByPk(id);
        if (!productType) {
            return res.status(404).json({ message: 'Product type not found' });
        }

        await productType.update({ status });
        return res.status(200).json({ message: 'Product type status updated successfully' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.delete = async (req, res) => {
    try {
        const { id } = req.params;
        
        const productType = await ProductType.findByPk(id);
        if (!productType) {
            return res.status(404).json({ message: 'Product type not found' });
        }

        await productType.destroy();
        return res.status(200).json({ message: 'Product type deleted successfully' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};