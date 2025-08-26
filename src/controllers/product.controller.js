// controllers/product.controller.js
// const { Product, ProductType, Inventory } = require('../models/associations');
const { Product, ProductType, Inventory, OrderItems, CustomerOrder } = require('../models/associations');

const { Op, fn, col, literal } = require('sequelize');

exports.create = async (req, res) => {
    try {
        const { title, price, quantity, unit, productTypeId, description, cookingTime } = req.body;
        const image = req.file ? req.file.path : null;
        
        const product = await Product.create({
            title,
            image,
            price,
            quantity,
            unit,
            productTypeId,
            description,
            cookingTime
        });

        // Create inventory record
        await Inventory.create({
            productId: product.id,
            currentStock: quantity || 0,
            minimumStock: 5,
            maximumStock: 1000,
            costPrice: 0
        });

        return res.status(201).json(product);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.getAll = async (req, res) => {
    try {
        const { 
            productTypeId, 
            status, 
            unit,
            search,
            page = 1, 
            limit = 10,
            sortBy = 'createdAt',
            sortOrder = 'DESC'
        } = req.query;

        // Convert page and limit to integers
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const offset = (pageNum - 1) * limitNum;

        // Build where condition
        const whereCondition = {};
        
        // Filter by product type
        if (productTypeId) {
            whereCondition.productTypeId = productTypeId;
        }
        
        // Filter by status
        if (status) {
            whereCondition.status = status;
        }
        
        // Filter by unit
        if (unit) {
            whereCondition.unit = unit;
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
        const validSortFields = [
            'id', 'title', 'price', 'quantity', 'unit', 
            'cookingTime', 'status', 'createdAt', 'updatedAt'
        ];
        const validSortOrders = ['ASC', 'DESC'];
        
        // Validate sortBy and sortOrder
        const orderBy = validSortFields.includes(sortBy) ? sortBy : 'createdAt';
        const orderDirection = validSortOrders.includes(sortOrder.toUpperCase()) ? 
            sortOrder.toUpperCase() : 'DESC';

        // Get products with associations
        const products = await Product.findAndCountAll({
            where: whereCondition,
            include: [
                {
                    association: 'productType',
                    attributes: ['id', 'title', 'image']
                },
                {
                    association: 'inventory',
                    attributes: ['currentStock', 'minimumStock'],
                    required: false // LEFT JOIN
                }
            ],
            limit: limitNum,
            offset: offset,
            order: [[orderBy, orderDirection]],
            distinct: true // Important for accurate count with includes
        });

        // Calculate pagination metadata
        const totalPages = Math.ceil(products.count / limitNum);
        const hasNextPage = pageNum < totalPages;
        const hasPrevPage = pageNum > 1;

        return res.status(200).json({
            products: products.rows,
            totalCount: products.count,
            currentPage: pageNum,
            totalPages,
            hasNextPage,
            hasPrevPage
        });

    } catch (error) {
        console.error('Error fetching products:', error);
        return res.status(500).json({ 
            message: 'Error fetching products',
            error: error.message 
        });
    }
};

exports.getById = async (req, res) => {
    try {
        const { id } = req.params;
        
        const product = await Product.findByPk(id, {
            include: [
                { association: 'productType' },
                { association: 'inventory' }
            ]
        });
        
        if (!product) {
            return res.status(404).json({ message: 'Product not found' });
        }

        return res.status(200).json(product);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.update = async (req, res) => {
    try {
        const { id } = req.params;
        const { title, price, quantity, unit, productTypeId, description, cookingTime,status } = req.body;
        
        const product = await Product.findByPk(id);
        if (!product) {
            return res.status(404).json({ message: 'Product not found' });
        }

        const updateData = { title, price, quantity, unit, productTypeId, description, cookingTime, status };
        if (req.file) {
            updateData.image = req.file.path;
        }

        await product.update(updateData);
        
        // Update inventory if quantity changed
        if (quantity !== undefined) {
            await Inventory.update(
                { currentStock: quantity },
                { where: { productId: id } }
            );
        }

        return res.status(200).json(product);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.updateStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        
        const product = await Product.findByPk(id);
        if (!product) {
            return res.status(404).json({ message: 'Product not found' });
        }

        await product.update({ status });
        return res.status(200).json({ message: 'Product status updated successfully' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.delete = async (req, res) => {
    try {
        const { id } = req.params;
        
        const product = await Product.findByPk(id);
        if (!product) {
            return res.status(404).json({ message: 'Product not found' });
        }

        // Delete related inventory records first
        await Inventory.destroy({
            where: { productId: id }
        });

        // Delete related order items if any exist
        // await OrderItems.destroy({
        //     where: { productId: id }
        // });

        // Delete related restaurant order items if any exist
        // await RestaurantOrderItems.destroy({
        //     where: { productId: id }
        // });

        // Now delete the product
        await product.destroy();
        
        return res.status(200).json({ message: 'Product and related records deleted successfully' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};


// report--------------------------------------------------------------------
exports.getBestSelling = async (req, res) => {
    try {
        const { 
            days = 30, 
            limit = 10,
            status = ['COMPLETED', 'SERVED'] // Only count completed/served orders
        } = req.query;

        // Calculate date range
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - parseInt(days));

        const bestSellingProducts = await Product.findAll({
            attributes: [
                'id',
                'title',
                'image',
                'price',
                // Calculate total quantity sold
                [fn('SUM', col('orderItems.quantity')), 'totalSold'],
                // Calculate total revenue
                [fn('SUM', col('orderItems.totalPrice')), 'totalRevenue'],
                // Count number of orders
                [fn('COUNT', fn('DISTINCT', col('orderItems.customerOrderId'))), 'orderCount']
            ],
            include: [
                {
                    model: OrderItems,
                    as: 'orderItems',
                    attributes: [], // Don't include orderItems attributes in result
                    include: [
                        {
                            model: CustomerOrder,
                            as: 'customerOrder',
                            attributes: [], // Don't include customerOrder attributes in result
                            where: {
                                status: {
                                    [Op.in]: Array.isArray(status) ? status : [status]
                                },
                                orderDate: {
                                    [Op.gte]: startDate
                                }
                            }
                        }
                    ]
                }
            ],
            group: ['product.id'],
            having: literal('SUM("orderItems"."quantity") > 0'), // Only products that have been sold
            order: [[literal('SUM("orderItems"."quantity")'), 'DESC']], // Order by total sold
            limit: parseInt(limit),
            subQuery: false
        });

        // Format data for chart
        const chartData = {
            labels: bestSellingProducts.map(product => product.title),
            datasets: [{
                data: bestSellingProducts.map(product => parseInt(product.dataValues.totalSold) || 0),
                backgroundColor: [
                    '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF',
                    '#FF9F40', '#C9CBCF', '#4BC0C0', '#FF6384', '#36A2EB'
                ],
                borderWidth: 1
            }]
        };

        // Detailed data for table/list view
        const detailedData = bestSellingProducts.map(product => ({
            id: product.id,
            title: product.title,
            image: product.image,
            price: parseFloat(product.price),
            totalSold: parseInt(product.dataValues.totalSold) || 0,
            totalRevenue: parseFloat(product.dataValues.totalRevenue) || 0,
            orderCount: parseInt(product.dataValues.orderCount) || 0,
            averageOrderValue: product.dataValues.totalRevenue && product.dataValues.orderCount 
                ? (parseFloat(product.dataValues.totalRevenue) / parseInt(product.dataValues.orderCount)).toFixed(2)
                : 0
        }));

        return res.status(200).json({
            success: true,
            period: `${days} days`,
            chartData,
            detailedData,
            totalProducts: bestSellingProducts.length
        });

    } catch (error) {
        console.error('Error fetching best selling products:', error);
        return res.status(500).json({ 
            success: false,
            message: 'Error fetching best selling products',
            error: error.message 
        });
    }
};

// Alternative method using raw SQL for better performance
exports.getBestSellingRaw = async (req, res) => {
    try {
        const { days = 30, limit = 10 } = req.query;
        const sequelize = require('../configs/database'); // Add this import
        
        const query = `
            SELECT 
                p.id,
                p.title as product_name,
                p.image,
                p.price,
                SUM(oi.quantity) as total_sold,
                SUM(oi."totalPrice") as total_revenue,
                COUNT(DISTINCT co.id) as order_count
            FROM products p
            JOIN "orderItems" oi ON p.id = oi."productId"
            JOIN "customerOrders" co ON oi."customerOrderId" = co.id
            WHERE co.status IN ('COMPLETED', 'SERVED')
                AND co."orderDate" >= CURRENT_DATE - INTERVAL '${parseInt(days)} days'
            GROUP BY p.id, p.title, p.image, p.price
            HAVING SUM(oi.quantity) > 0
            ORDER BY total_sold DESC
            LIMIT ${parseInt(limit)};
        `;

        const [results] = await sequelize.query(query);

        // Format for chart
        const chartData = {
            labels: results.map(item => item.product_name),
            datasets: [{
                data: results.map(item => parseInt(item.total_sold)),
                backgroundColor: [
                    '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF',
                    '#FF9F40', '#C9CBCF', '#4BC0C0', '#FF6384', '#36A2EB'
                ]
            }]
        };

        return res.status(200).json({
            success: true,
            period: `${days} days`,
            chartData,
            detailedData: results,
            totalProducts: results.length
        });

    } catch (error) {
        console.error('Error fetching best selling products (raw):', error);
        return res.status(500).json({ 
            success: false,
            message: 'Error fetching best selling products',
            error: error.message 
        });
    }
};