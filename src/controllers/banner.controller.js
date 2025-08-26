const Banner = require('../models/banner.model'); // Direct import, no associations
const { Op } = require('sequelize');

exports.create = async (req, res) => {
    try {
        const { title, displayOrder, status } = req.body;
        const image = req.file ? req.file.path : null;
        
        if (!image) {
            return res.status(400).json({ message: 'Image is required' });
        }
        
        const banner = await Banner.create({
            title: title || null,
            image,
            displayOrder: displayOrder || 0,
            status: status || 'ACTIVE'
        });

        return res.status(201).json(banner);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.getAll = async (req, res) => {
    try {
        const { 
            status, 
            search,
            page = 1, 
            limit = 10,
            sortBy = 'displayOrder',
            sortOrder = 'ASC'
        } = req.query;

        // Convert page and limit to integers
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const offset = (pageNum - 1) * limitNum;

        // Build where condition
        const whereCondition = {};
        
        // Filter by status
        if (status) {
            whereCondition.status = status;
        }

        // Search functionality
        if (search) {
            whereCondition.title = { [Op.iLike]: `%${search}%` };
        }

        // Valid sort fields
        const validSortFields = [
            'id', 'title', 'displayOrder', 'status', 'createdAt', 'updatedAt'
        ];
        const validSortOrders = ['ASC', 'DESC'];
        
        // Validate sortBy and sortOrder
        const orderBy = validSortFields.includes(sortBy) ? sortBy : 'displayOrder';
        const orderDirection = validSortOrders.includes(sortOrder.toUpperCase()) ? 
            sortOrder.toUpperCase() : 'ASC';

        // Get banners
        const banners = await Banner.findAndCountAll({
            where: whereCondition,
            limit: limitNum,
            offset: offset,
            order: [[orderBy, orderDirection]]
        });

        // Calculate pagination metadata
        const totalPages = Math.ceil(banners.count / limitNum);
        const hasNextPage = pageNum < totalPages;
        const hasPrevPage = pageNum > 1;

        return res.status(200).json({
            banners: banners.rows,
            totalCount: banners.count,
            currentPage: pageNum,
            totalPages,
            hasNextPage,
            hasPrevPage
        });

    } catch (error) {
        console.error('Error fetching banners:', error);
        return res.status(500).json({ 
            message: 'Error fetching banners',
            error: error.message 
        });
    }
};

exports.getActive = async (req, res) => {
    try {
        const banners = await Banner.findAll({
            where: {
                status: 'ACTIVE'
            },
            order: [['displayOrder', 'ASC'], ['createdAt', 'DESC']]
        });

        return res.status(200).json(banners);
    } catch (error) {
        console.error('Error fetching active banners:', error);
        return res.status(500).json({ 
            message: 'Error fetching active banners',
            error: error.message 
        });
    }
};

exports.getById = async (req, res) => {
    try {
        const { id } = req.params;
        
        const banner = await Banner.findByPk(id);
        
        if (!banner) {
            return res.status(404).json({ message: 'Banner not found' });
        }

        return res.status(200).json(banner);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.update = async (req, res) => {
    try {
        const { id } = req.params;
        const { title, displayOrder, status } = req.body;
        
        const banner = await Banner.findByPk(id);
        if (!banner) {
            return res.status(404).json({ message: 'Banner not found' });
        }

        const updateData = { 
            title, 
            displayOrder, 
            status
        };
        
        if (req.file) {
            updateData.image = req.file.path;
        }

        await banner.update(updateData);

        return res.status(200).json(banner);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.updateStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        
        const banner = await Banner.findByPk(id);
        if (!banner) {
            return res.status(404).json({ message: 'Banner not found' });
        }

        await banner.update({ status });
        return res.status(200).json({ message: 'Banner status updated successfully' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.updateDisplayOrder = async (req, res) => {
    try {
        const { banners } = req.body; // Array of {id, displayOrder}
        
        if (!Array.isArray(banners)) {
            return res.status(400).json({ message: 'Banners must be an array' });
        }

        // Update display order for each banner
        const updatePromises = banners.map(banner => 
            Banner.update(
                { displayOrder: banner.displayOrder },
                { where: { id: banner.id } }
            )
        );

        await Promise.all(updatePromises);

        return res.status(200).json({ message: 'Banner display order updated successfully' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.delete = async (req, res) => {
    try {
        const { id } = req.params;
        
        const banner = await Banner.findByPk(id);
        if (!banner) {
            return res.status(404).json({ message: 'Banner not found' });
        }

        await banner.destroy();
        
        return res.status(200).json({ message: 'Banner deleted successfully' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};