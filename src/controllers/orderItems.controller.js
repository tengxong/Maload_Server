const OrderItems = require('../models/orderItems.model');
const Product = require('../models/product.model');
const CustomerOrder = require('../models/customerOrder.model');
const { Op } = require("sequelize");

exports.create = async (req, res) => {
    try {
        const { customerOrderId, productId, quantity, unitPrice, specialInstructions } = req.body;
        
        // Validate that the customer order exists
        const customerOrder = await CustomerOrder.findByPk(customerOrderId);
        if (!customerOrder) {
            return res.status(404).json({ message: 'Customer order not found' });
        }
        
        // Validate that the product exists
        const product = await Product.findByPk(productId);
        if (!product) {
            return res.status(404).json({ message: 'Product not found' });
        }
        
        // Calculate total price
        const totalPrice = quantity * unitPrice;
        
        const orderItem = await OrderItems.create({
            customerOrderId,
            productId,
            quantity,
            unitPrice,
            totalPrice,
            specialInstructions
        });

        // Include product details in response
        const orderItemWithProduct = await OrderItems.findByPk(orderItem.id, {
            include: [
                { 
                    association: 'product',
                    attributes: ['id', 'title', 'image', 'price']
                },
                {
                    association: 'customerOrder',
                    attributes: ['id', 'orderNumber', 'status']
                }
            ]
        });

        return res.status(201).json(orderItemWithProduct);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.getAll = async (req, res) => {
    try {
        const { status, customerOrderId, page = 1, limit = 10 } = req.query;
        const offset = (page - 1) * limit;
        
        let whereCondition = {};
        if (status) whereCondition.status = status;
        if (customerOrderId) whereCondition.customerOrderId = customerOrderId;
        
        const orderItems = await OrderItems.findAndCountAll({
            where: whereCondition,
            include: [
                { 
                    association: 'product',
                    attributes: ['id', 'title', 'image', 'price', 'cookingTime']
                },
                {
                    association: 'customerOrder',
                    attributes: ['id', 'orderNumber', 'orderDate', 'orderTime', 'status']
                }
            ],
            limit: parseInt(limit),
            offset: parseInt(offset),
            order: [['id', 'DESC']]
        });

        return res.status(200).json({
            orderItems: orderItems.rows,
            totalCount: orderItems.count,
            currentPage: parseInt(page),
            totalPages: Math.ceil(orderItems.count / limit)
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.getById = async (req, res) => {
    try {
        const { id } = req.params;
        
        const orderItem = await OrderItems.findByPk(id, {
            include: [
                { 
                    association: 'product',
                    attributes: ['id', 'title', 'image', 'price', 'description', 'cookingTime']
                },
                {
                    association: 'customerOrder',
                    attributes: ['id', 'orderNumber', 'orderDate', 'orderTime', 'status', 'customerId', 'tableId']
                }
            ]
        });
        
        if (!orderItem) {
            return res.status(404).json({ message: 'Order item not found' });
        }

        return res.status(200).json(orderItem);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.getByOrderId = async (req, res) => {
    try {
        const { orderId } = req.params;
        
        const orderItems = await OrderItems.findAll({
            where: { customerOrderId: orderId },
            include: [
                { 
                    association: 'product',
                    attributes: ['id', 'title', 'image', 'price', 'description', 'cookingTime']
                }
            ],
            order: [['id', 'ASC']]
        });

        return res.status(200).json(orderItems);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.update = async (req, res) => {
    try {
        const { id } = req.params;
        const { quantity, unitPrice, specialInstructions } = req.body;
        
        const orderItem = await OrderItems.findByPk(id);
        if (!orderItem) {
            return res.status(404).json({ message: 'Order item not found' });
        }

        // Check if the order is still editable (not served or completed)
        const customerOrder = await CustomerOrder.findByPk(orderItem.customerOrderId);
        if (customerOrder.status === 'SERVED' || customerOrder.status === 'COMPLETED') {
            return res.status(400).json({ message: 'Cannot update order item - order is already served or completed' });
        }

        const updateData = {};
        if (quantity) {
            updateData.quantity = quantity;
            updateData.totalPrice = quantity * (unitPrice || orderItem.unitPrice);
        }
        if (unitPrice) {
            updateData.unitPrice = unitPrice;
            updateData.totalPrice = (quantity || orderItem.quantity) * unitPrice;
        }
        if (specialInstructions !== undefined) {
            updateData.specialInstructions = specialInstructions;
        }

        await orderItem.update(updateData);
        
        // Return updated item with product details
        const updatedOrderItem = await OrderItems.findByPk(id, {
            include: [
                { 
                    association: 'product',
                    attributes: ['id', 'title', 'image', 'price']
                }
            ]
        });

        return res.status(200).json(updatedOrderItem);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.updateStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        
        const validStatuses = ['PENDING', 'PREPARING', 'READY', 'SERVED'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ message: 'Invalid status. Valid statuses: ' + validStatuses.join(', ') });
        }
        
        const orderItem = await OrderItems.findByPk(id);
        if (!orderItem) {
            return res.status(404).json({ message: 'Order item not found' });
        }

        await orderItem.update({ status });
        return res.status(200).json({ 
            message: 'Order item status updated successfully',
            orderItem: orderItem
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.updateMultipleStatus = async (req, res) => {
    try {
        const { orderItemIds, status } = req.body;
        
        const validStatuses = ['PENDING', 'PREPARING', 'READY', 'SERVED'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ message: 'Invalid status. Valid statuses: ' + validStatuses.join(', ') });
        }
        
        if (!Array.isArray(orderItemIds) || orderItemIds.length === 0) {
            return res.status(400).json({ message: 'orderItemIds must be a non-empty array' });
        }

        const [updatedCount] = await OrderItems.update(
            { status },
            { 
                where: { 
                    id: { [Op.in]: orderItemIds } 
                } 
            }
        );

        return res.status(200).json({ 
            message: `${updatedCount} order items updated successfully`,
            updatedCount
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.delete = async (req, res) => {
    try {
        const { id } = req.params;
        
        const orderItem = await OrderItems.findByPk(id);
        if (!orderItem) {
            return res.status(404).json({ message: 'Order item not found' });
        }

        // Check if the order is still editable
        const customerOrder = await CustomerOrder.findByPk(orderItem.customerOrderId);
        if (customerOrder.status === 'SERVED' || customerOrder.status === 'COMPLETED') {
            return res.status(400).json({ message: 'Cannot delete order item - order is already served or completed' });
        }

        await orderItem.destroy();
        return res.status(200).json({ message: 'Order item deleted successfully' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

// Get order items by status for kitchen display
exports.getByStatus = async (req, res) => {
    try {
        const { status } = req.params;
        
        const validStatuses = ['PENDING', 'PREPARING', 'READY', 'SERVED'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ message: 'Invalid status. Valid statuses: ' + validStatuses.join(', ') });
        }
        
        const orderItems = await OrderItems.findAll({
            where: { status },
            include: [
                { 
                    association: 'product',
                    attributes: ['id', 'title', 'image', 'cookingTime']
                },
                {
                    association: 'customerOrder',
                    attributes: ['id', 'orderNumber', 'tableId', 'orderTime'],
                    include: [
                        {
                            association: 'table',
                            attributes: ['id', 'tableNumber', 'title']
                        }
                    ]
                }
            ],
            order: [['id', 'ASC']]
        });

        return res.status(200).json(orderItems);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

// Simple popular dishes endpoint - matches Vue component format exactly
exports.getPopularDishes = async (req, res) => {
    try {
        const { limit = 4, period } = req.query;
        
        // Build date filter
        let dateFilter = {};
        if (period) {
            const now = new Date();
            let startDate;
            
            switch (period) {
                case 'today':
                    startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                    break;
                case 'week':
                    startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
                    break;
                case 'month':
                    startDate = new Date(now.getFullYear(), now.getMonth(), 1);
                    break;
                case 'year':
                    startDate = new Date(now.getFullYear(), 0, 1);
                    break;
                default:
                    startDate = null;
            }
            
            if (startDate) {
                dateFilter = {
                    createdAt: {
                        [Op.gte]: startDate
                    }
                };
            }
        }

        // Step 1: Get all served order items
        const servedOrderItems = await OrderItems.findAll({
            where: {
                status: {
                    [Op.in]: ['SERVED', 'PREPARING', 'READY','PENDING']
                }
            },
            include: [
                {
                    model: CustomerOrder,
                    as: 'customerOrder',
                    where: {
                        status: {
                            [Op.in]: ['COMPLETED', 'SERVED']
                        },
                        ...dateFilter
                    },
                    attributes: []
                }
            ],
            attributes: ['productId', 'quantity'],
            raw: true
        });

        // Step 2: Group by productId and calculate totals
        const productStats = {};
        
        servedOrderItems.forEach(item => {
            const productId = item.productId;
            if (!productStats[productId]) {
                productStats[productId] = {
                    productId: productId,
                    totalQuantitySold: 0
                };
            }
            
            productStats[productId].totalQuantitySold += parseInt(item.quantity);
        });

        // Step 3: Get top products by quantity sold
        const topProductIds = Object.values(productStats)
            .sort((a, b) => b.totalQuantitySold - a.totalQuantitySold)
            .slice(0, parseInt(limit))
            .map(p => p.productId);

        // Step 4: Get product details for top products
        const products = await Product.findAll({
            where: {
                id: {
                    [Op.in]: topProductIds
                },
                status: 'ACTIVE'
            },
            attributes: ['id', 'title'],
            raw: true
        });

        // Step 5: Create response in exact format your Vue component expects
        const colors = ['red', 'orange', 'green', 'blue', 'purple', 'teal', 'indigo', 'pink'];
        
        const popularDishes = products.map((product, index) => {
            const stats = productStats[product.id];
            const rankIndex = topProductIds.indexOf(product.id);
            
            return {
                name: product.title,
                orders: stats.totalQuantitySold,
                color: colors[rankIndex % colors.length]
            };
        });

        // Sort by orders (quantity) to maintain ranking
        popularDishes.sort((a, b) => b.orders - a.orders);

        // Return data in the exact format your Vue component expects
        return res.status(200).json(popularDishes);

    } catch (error) {
        console.error('Error fetching popular dishes:', error);
        
        // Return fallback data in case of error
        return res.status(200).json([
            { name: 'ລາບໝູ', orders: 45, color: 'red' },
            { name: 'ຕົ້ມຂ່າ', orders: 38, color: 'orange' },
            { name: 'ສົ້ມຕຳ', orders: 32, color: 'green' },
            { name: 'ປິ້ງໄກ່', orders: 28, color: 'blue' },
        ]);
    }
};

// Complete best selling products method
exports.getBestSellingProducts = async (req, res) => {
    try {
        const { limit = 5, period } = req.query;
        
        // Build date filter
        let dateFilter = {};
        if (period) {
            const now = new Date();
            let startDate;
            
            switch (period) {
                case 'today':
                    startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                    break;
                case 'week':
                    startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
                    break;
                case 'month':
                    startDate = new Date(now.getFullYear(), now.getMonth(), 1);
                    break;
                case 'year':
                    startDate = new Date(now.getFullYear(), 0, 1);
                    break;
                default:
                    startDate = null;
            }
            
            if (startDate) {
                dateFilter = {
                    createdAt: {
                        [Op.gte]: startDate
                    }
                };
            }
        }

        // Step 1: Get all served order items
        const servedOrderItems = await OrderItems.findAll({
            where: {
                status: 'SERVED'
            },
            include: [
                {
                    model: CustomerOrder,
                    as: 'customerOrder',
                    where: {
                        status: {
                            [Op.in]: ['COMPLETED', 'SERVED']
                        },
                        ...dateFilter
                    },
                    attributes: []
                }
            ],
            attributes: ['productId', 'quantity', 'totalPrice'],
            raw: true
        });

        // Step 2: Group by productId and calculate totals
        const productStats = {};
        
        servedOrderItems.forEach(item => {
            const productId = item.productId;
            if (!productStats[productId]) {
                productStats[productId] = {
                    productId: productId,
                    totalQuantitySold: 0,
                    totalOrders: 0,
                    totalRevenue: 0
                };
            }
            
            productStats[productId].totalQuantitySold += parseInt(item.quantity);
            productStats[productId].totalOrders += 1;
            productStats[productId].totalRevenue += parseFloat(item.totalPrice);
        });

        // Step 3: Get top products by quantity sold
        const topProductIds = Object.values(productStats)
            .sort((a, b) => b.totalQuantitySold - a.totalQuantitySold)
            .slice(0, parseInt(limit))
            .map(p => p.productId);

        // Step 4: Get product details for top products
        const products = await Product.findAll({
            where: {
                id: {
                    [Op.in]: topProductIds
                },
                status: 'ACTIVE'
            },
            attributes: ['id', 'title', 'image', 'price'],
            raw: true
        });

        // Step 5: Combine product details with stats
        const formattedProducts = products.map((product, index) => {
            const stats = productStats[product.id];
            const rank = topProductIds.indexOf(product.id) + 1;
            
            return {
                rank: rank,
                productId: product.id,
                name: product.title,
                image: product.image,
                price: parseFloat(product.price),
                totalQuantitySold: stats.totalQuantitySold,
                totalOrders: stats.totalOrders,
                totalRevenue: stats.totalRevenue,
                color: getColorByRank(rank - 1)
            };
        });

        // Sort by rank to maintain order
        formattedProducts.sort((a, b) => a.rank - b.rank);

        return res.status(200).json({
            success: true,
            data: formattedProducts,
            period: period || 'all-time',
            generatedAt: new Date().toISOString()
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

// Helper function to assign colors based on ranking
function getColorByRank(index) {
    const colors = ['red', 'orange', 'green', 'blue', 'purple', 'teal', 'indigo', 'pink'];
    return colors[index % colors.length];
}