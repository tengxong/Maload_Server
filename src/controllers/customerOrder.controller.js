const CustomerOrder = require('../models/customerOrder.model');
const OrderItems = require('../models/orderItems.model');
const Product = require('../models/product.model');
const Customer = require('../models/customer.model');
const Table = require('../models/table.model');
const Booking = require('../models/booking.model');
const Employee = require('../models/employee.model');
const { Op, Sequelize } = require("sequelize");

const generateOrderNumber = () => {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substr(2, 5);
    return `ORD${timestamp}${random}`.toUpperCase();
};

exports.create = async (req, res) => {
    try {
        const { customerId, tableId, bookingId, notes, employeeId, orderItems } = req.body;
        
        const order = await CustomerOrder.create({
            orderNumber: generateOrderNumber(),
            customerId,
            tableId,
            bookingId,
            orderDate: new Date().toISOString().split('T')[0],
            orderTime: new Date().toTimeString().split(' ')[0],
            notes,
            employeeId
        });

        let totalAmount = 0;
        
        if (orderItems && orderItems.length > 0) {
            for (const item of orderItems) {
                const product = await Product.findByPk(item.productId);
                if (!product) {
                    return res.status(404).json({ message: `Product with ID ${item.productId} not found` });
                }
                
                const totalPrice = product.price * item.quantity;
                totalAmount += totalPrice;
                
                await OrderItems.create({
                    customerOrderId: order.id,
                    productId: item.productId,
                    quantity: item.quantity,
                    unitPrice: product.price,
                    totalPrice: totalPrice,
                    specialInstructions: item.specialInstructions
                });
            }
        }

        await order.update({ totalAmount });

        const orderWithDetails = await CustomerOrder.findByPk(order.id, {
            include: [
                { association: 'customer', attributes: ['id', 'username', 'phone'] },
                { association: 'table', attributes: ['id', 'tableNumber'] },
                { association: 'booking', attributes: ['id', 'bookingNumber'] },
                { association: 'employee', attributes: ['id', 'username'] },
                { 
                    association: 'orderItems',
                    include: [{ association: 'product', attributes: ['id', 'title', 'image'] }]
                }
            ]
        });

        return res.status(201).json(orderWithDetails);
    } catch (error) {
        console.error('Error in create:', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.getAll = async (req, res) => {
    try {
        const { 
            status, 
            customerId, 
            tableId, 
            orderDate, 
            search,
            page = 1, 
            limit = 10 
        } = req.query;
        
        const offset = (page - 1) * limit;
        
        // Build where condition for CustomerOrder
        const whereCondition = {};
        if (status) whereCondition.status = status;
        if (customerId) whereCondition.customerId = customerId;
        if (tableId) whereCondition.tableId = tableId;
        if (orderDate) whereCondition.orderDate = orderDate;
        
        // Build include conditions for search
        const includeConditions = [
            { 
                association: 'customer', 
                attributes: ['id', 'username', 'phone'],
                required: false
            },
            { 
                association: 'table', 
                attributes: ['id', 'tableNumber'],
                required: false
            },
            { 
                association: 'employee', 
                attributes: ['id', 'username'],
                required: false
            },
            { 
                association: 'orderItems',
                required: false
            }
        ];
        
        // Enhanced search functionality
        if (search && search.trim() !== '') {
            const searchTerm = search.trim();
            
            // Add search to order number directly
            whereCondition[Op.or] = [
                {
                    orderNumber: {
                        [Op.like]: `%${searchTerm}%`
                    }
                }
            ];
            
            // Modify includes to search in related tables
            includeConditions[0] = { // customer
                association: 'customer',
                attributes: ['id', 'username', 'phone'],
                where: {
                    [Op.or]: [
                        {
                            username: {
                                [Op.like]: `%${searchTerm}%`
                            }
                        },
                        {
                            phone: {
                                [Op.like]: `%${searchTerm}%`
                            }
                        }
                    ]
                },
                required: false
            };
            
            includeConditions[1] = { // table
                association: 'table',
                attributes: ['id', 'tableNumber'],
                where: {
                    tableNumber: {
                        [Op.like]: `%${searchTerm}%`
                    }
                },
                required: false
            };
        }
        
        const orders = await CustomerOrder.findAndCountAll({
            where: whereCondition,
            include: [
                { association: 'customer', attributes: ['id', 'username', 'phone'] },
                { association: 'table', attributes: ['id', 'tableNumber'] },
                { association: 'employee', attributes: ['id', 'username'] },
                { association: 'orderItems' , include: [{ association: 'product', attributes: ['id', 'title', 'image'] }] }
            ],
            limit: parseInt(limit),
            offset: parseInt(offset),
            order: [['createdAt', 'DESC']],
            distinct: true
        });

        const ordersWithDetails = orders.rows.map(order => {
            const orderItems = order.orderItems.map(orderItem => {
                return {
                    id: orderItem.id,
                    quantity: orderItem.quantity,
                    unitPrice: orderItem.unitPrice,
                    totalPrice: orderItem.totalPrice,
                    specialInstructions: orderItem.specialInstructions,
                    title: orderItem.product.title,
                    image: orderItem.product.image
                }
            })
            
            return {
                ...order.dataValues,
                orderItems
            }
        })

        return res.status(200).json({
            orders: ordersWithDetails,
            totalCount: orders.count,
            currentPage: parseInt(page),
            totalPages: Math.ceil(orders.count / limit),
            searchTerm: search || null
        });
    } catch (error) {
        console.error('Error in getAll:', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.getAllAdmin = async (req, res) => {
    try {
        const { 
            status, 
            customerId, 
            tableId, 
            orderDate, 
            search,
            page = 1, 
            limit = 10 
        } = req.query;
        
        const offset = (page - 1) * limit;
        
        // Build where condition for CustomerOrder
        const whereCondition = {};
        if (status) whereCondition.status = status;
        if (customerId) whereCondition.customerId = customerId;
        if (tableId) whereCondition.tableId = tableId;
        if (orderDate) whereCondition.orderDate = orderDate;
        
        // Build include conditions for search
        const includeConditions = [
            { 
                association: 'customer', 
                attributes: ['id', 'username', 'phone'],
                required: false
            },
            { 
                association: 'table', 
                attributes: ['id', 'tableNumber'],
                required: false
            },
            { 
                association: 'employee', 
                attributes: ['id', 'username'],
                required: false
            },
            { 
                association: 'orderItems',
                required: false
            }
        ];
        
        // Enhanced search functionality
        if (search && search.trim() !== '') {
            const searchTerm = search.trim();
            
            // Add search to order number directly
            whereCondition[Op.or] = [
                {
                    orderNumber: {
                        [Op.like]: `%${searchTerm}%`
                    }
                }
            ];
            
            // Modify includes to search in related tables
            includeConditions[0] = { // customer
                association: 'customer',
                attributes: ['id', 'username', 'phone'],
                where: {
                    [Op.or]: [
                        {
                            username: {
                                [Op.like]: `%${searchTerm}%`
                            }
                        },
                        {
                            phone: {
                                [Op.like]: `%${searchTerm}%`
                            }
                        }
                    ]
                },
                required: false
            };
            
            includeConditions[1] = { // table
                association: 'table',
                attributes: ['id', 'tableNumber'],
                where: {
                    tableNumber: {
                        [Op.like]: `%${searchTerm}%`
                    }
                },
                required: false
            };
        }
        
        const orders = await CustomerOrder.findAndCountAll({
            where: whereCondition,
            include: includeConditions,
            limit: parseInt(limit),
            offset: parseInt(offset),
            order: [['createdAt', 'DESC']],
            distinct: true
        });

        return res.status(200).json({
            orders: orders.rows,
            totalCount: orders.count,
            currentPage: parseInt(page),
            totalPages: Math.ceil(orders.count / limit),
            searchTerm: search || null
        });
    } catch (error) {
        console.error('Error in getAll:', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.getById = async (req, res) => {
    try {
        const { id } = req.params;
        
        const order = await CustomerOrder.findByPk(id, {
            include: [
                { association: 'customer' },
                { association: 'table' },
                { association: 'booking' },
                { association: 'employee', attributes: { exclude: ['password'] } },
                { 
                    association: 'orderItems',
                    include: [{ association: 'product' }]
                },
                { association: 'payments' }
            ]
        });
        
        if (!order) {
            return res.status(404).json({ message: 'Order not found' });
        }

        return res.status(200).json(order);
    } catch (error) {
        console.error('Error in getById:', error);
        return res.status(500).json({ message: error.message });
    }
};

// exports.update = async (req, res) => {
//     try {
//         const { id } = req.params;
//         const { notes, employeeId } = req.body;
        
//         const order = await CustomerOrder.findByPk(id);
//         if (!order) {
//             return res.status(404).json({ message: 'Order not found' });
//         }

//         await order.update({ notes, employeeId });
//         return res.status(200).json(order);
//     } catch (error) {
//         console.error('Error in update:', error);
//         return res.status(500).json({ message: error.message });
//     }
// };
exports.update = async (req, res) => {
    try {
        const { id } = req.params;
        const { notes, employeeId } = req.body;
        
        // Basic validation
        if (!id || isNaN(id)) {
            return res.status(400).json({ message: 'Invalid order ID' });
        }
        
        const order = await CustomerOrder.findByPk(id);
        if (!order) {
            return res.status(404).json({ message: 'Order not found' });
        }
        
        // Update only provided fields
        const updateData = {};
        if (notes !== undefined) updateData.notes = notes;
        if (employeeId !== undefined) updateData.employeeId = employeeId;
        
        await order.update(updateData);
        
        return res.status(200).json({
            message: 'Order updated successfully',
            order
        });
        
    } catch (error) {
        console.error('Error in update:', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.updateStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        
        const order = await CustomerOrder.findByPk(id);
        if (!order) {
            return res.status(404).json({ message: 'Order not found' });
        }

        await order.update({ status });
        
        // Update table status if order is completed
        if (status === 'COMPLETED') {
            await Table.update({ status: 'AVAILABLE' }, { where: { id: order.tableId } });
        }

        return res.status(200).json({ message: 'Order status updated successfully' });
    } catch (error) {
        console.error('Error in updateStatus:', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.addOrderItem = async (req, res) => {
    try {
        const { orderId } = req.params;
        const { productId, quantity, specialInstructions } = req.body;
        
        const order = await CustomerOrder.findByPk(orderId);
        if (!order) {
            return res.status(404).json({ message: 'Order not found' });
        }

        const product = await Product.findByPk(productId);
        if (!product) {
            return res.status(404).json({ message: 'Product not found' });
        }

        const totalPrice = product.price * quantity;
        
        const orderItem = await OrderItems.create({
            customerOrderId: orderId,
            productId,
            quantity,
            unitPrice: product.price,
            totalPrice,
            specialInstructions
        });

        // Update order total amount
        const newTotalAmount = parseFloat(order.totalAmount) + totalPrice;
        await order.update({ totalAmount: newTotalAmount });

        return res.status(201).json(orderItem);
    } catch (error) {
        console.error('Error in addOrderItem:', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.updateOrderItem = async (req, res) => {
    try {
        const { orderId, itemId } = req.params;
        const { quantity, specialInstructions } = req.body;
        
        const orderItem = await OrderItems.findOne({
            where: { id: itemId, customerOrderId: orderId },
            include: [{ association: 'product' }]
        });
        
        if (!orderItem) {
            return res.status(404).json({ message: 'Order item not found' });
        }

        const oldTotalPrice = parseFloat(orderItem.totalPrice);
        const newTotalPrice = parseFloat(orderItem.product.price) * quantity;
        
        await orderItem.update({
            quantity,
            totalPrice: newTotalPrice,
            specialInstructions
        });

        // Update order total amount
        const order = await CustomerOrder.findByPk(orderId);
        const newOrderTotal = parseFloat(order.totalAmount) - oldTotalPrice + newTotalPrice;
        await order.update({ totalAmount: newOrderTotal });

        return res.status(200).json(orderItem);
    } catch (error) {
        console.error('Error in updateOrderItem:', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.removeOrderItem = async (req, res) => {
    try {
        const { orderId, itemId } = req.params;
        
        const orderItem = await OrderItems.findOne({
            where: { id: itemId, customerOrderId: orderId }
        });
        
        if (!orderItem) {
            return res.status(404).json({ message: 'Order item not found' });
        }

        const removedPrice = parseFloat(orderItem.totalPrice);
        await orderItem.destroy();

        // Update order total amount
        const order = await CustomerOrder.findByPk(orderId);
        const newTotalAmount = parseFloat(order.totalAmount) - removedPrice;
        await order.update({ totalAmount: newTotalAmount });

        return res.status(200).json({ message: 'Order item removed successfully' });
    } catch (error) {
        console.error('Error in removeOrderItem:', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.delete = async (req, res) => {
    try {
        const { id } = req.params;
        
        const order = await CustomerOrder.findByPk(id);
        if (!order) {
            return res.status(404).json({ message: 'Order not found' });
        }

        await order.destroy();
        return res.status(200).json({ message: 'Order deleted successfully' });
    } catch (error) {
        console.error('Error in delete:', error);
        return res.status(500).json({ message: error.message });
    }
};

// Get formatted customer orders for frontend display
exports.getOrdersForDisplay = async (req, res) => {
    try {
        const { 
            status, 
            search,
            limit = 10, 
            page = 1 
        } = req.query;
        
        const offset = (page - 1) * limit;
        
        // Build where condition
        const whereCondition = {};
        if (status) whereCondition.status = status;
        
        let orders;
        let totalCount = 0;
        
        // Array of colors for avatars
        const avatarColors = ['indigo', 'teal', 'pink', 'brown', 'cyan', 'purple', 'orange', 'green', 'blue', 'red'];
        
        if (search && search.trim() !== '') {
            const searchTerm = search.trim();
            
            // Method 1: Search by order number only (safest)
            const ordersByNumber = await CustomerOrder.findAndCountAll({
                where: {
                    ...whereCondition,
                    orderNumber: {
                        [Op.like]: `%${searchTerm}%`
                    }
                },
                include: [
                    { association: 'customer', attributes: ['id', 'username', 'phone','avatar'] },
                    { association: 'table', attributes: ['id', 'tableNumber'] },
                    { association: 'employee', attributes: ['id', 'username'] }
                ],
                attributes: ['id', 'orderNumber', 'orderDate', 'orderTime', 'totalAmount', 'status', 'notes'],
                limit: parseInt(limit),
                offset: parseInt(offset),
                order: [['createdAt', 'DESC']],
                distinct: true
            });

            // Method 2: Search by customer (separate query)
            const ordersByCustomer = await CustomerOrder.findAndCountAll({
                where: whereCondition,
                include: [
                    { 
                        association: 'customer', 
                        attributes: ['id', 'username', 'phone'],
                        where: {
                            [Op.or]: [
                                { username: { [Op.like]: `%${searchTerm}%` } },
                                { phone: { [Op.like]: `%${searchTerm}%` } }
                            ]
                        }
                    },
                    { association: 'table', attributes: ['id', 'tableNumber'] },
                    { association: 'employee', attributes: ['id', 'username'] }
                ],
                attributes: ['id', 'orderNumber', 'orderDate', 'orderTime', 'totalAmount', 'status', 'notes'],
                limit: parseInt(limit),
                offset: parseInt(offset),
                order: [['createdAt', 'DESC']],
                distinct: true
            });

            // Method 3: Search by table (separate query)
            const ordersByTable = await CustomerOrder.findAndCountAll({
                where: whereCondition,
                include: [
                    { association: 'customer', attributes: ['id', 'username', 'phone'] },
                    { 
                        association: 'table', 
                        attributes: ['id', 'tableNumber'],
                        where: {
                            tableNumber: { [Op.like]: `%${searchTerm}%` }
                        }
                    },
                    { association: 'employee', attributes: ['id', 'username'] }
                ],
                attributes: ['id', 'orderNumber', 'orderDate', 'orderTime', 'totalAmount', 'status', 'notes'],
                limit: parseInt(limit),
                offset: parseInt(offset),
                order: [['createdAt', 'DESC']],
                distinct: true
            });

            // Combine all results and remove duplicates
            const allResults = [
                ...ordersByNumber.rows,
                ...ordersByCustomer.rows,
                ...ordersByTable.rows
            ];

            // Remove duplicates based on order ID
            const uniqueOrders = allResults.filter((order, index, self) => 
                index === self.findIndex(o => o.id === order.id)
            );

            // Calculate total count from all search methods
            const totalResults = Math.max(
                ordersByNumber.count,
                ordersByCustomer.count,
                ordersByTable.count
            );

            orders = { 
                rows: uniqueOrders.slice(0, parseInt(limit)),
                count: totalResults
            };
            totalCount = totalResults;
            
        } else {
            // Regular query without search
            orders = await CustomerOrder.findAndCountAll({
                where: whereCondition,
                include: [
                    { association: 'customer', attributes: ['id', 'username', 'phone',
                        'avatar'
                    ] },
                    { association: 'table', attributes: ['id', 'tableNumber'] },
                    { association: 'employee', attributes: ['id', 'username'] }
                ],
                attributes: ['id', 'orderNumber', 'orderDate', 'orderTime', 'totalAmount', 'status', 'notes'],
                limit: parseInt(limit),
                offset: parseInt(offset),
                order: [['createdAt', 'DESC']],
                distinct: true
            });
            totalCount = orders.count;
        }

        // Format data for frontend
        const formattedOrders = orders.rows.map((order, index) => {
            // Format total amount with commas
            const formattedTotal = new Intl.NumberFormat('en-US').format(parseFloat(order.totalAmount));
            
            // Assign color based on index (cycling through colors)
            const colorIndex = (index + offset) % avatarColors.length;
            
            return {
                idx: index + 1 + offset,
                id: order.id,
                avatar: order.customer ? order.customer.avatar : null,
                orderNumber: order.orderNumber,
                username: order.customer ? order.customer.username : 'ບໍ່ລະບຸ',
                phone: order.customer ? order.customer.phone : 'ບໍ່ລະບຸ',
                total: formattedTotal,
                totalRaw: parseFloat(order.totalAmount),
                color: avatarColors[colorIndex],
                orderDate: order.orderDate,
                orderTime: order.orderTime,
                status: order.status,
                notes: order.notes,
                table: order.table ? order.table.tableNumber : 'ບໍ່ລະບຸ',
                employee: order.employee ? order.employee.username : 'ບໍ່ລະບຸ'
            };
        });

        return res.status(200).json({
            customerOrders: formattedOrders,
            totalCount: totalCount,
            currentPage: parseInt(page),
            totalPages: Math.ceil(totalCount / limit),
            searchTerm: search || null
        });
    } catch (error) {
        console.error('Error in getOrdersForDisplay:', error);
        return res.status(500).json({ message: error.message });
    }
};

// Get orders summary statistics for dashboard
exports.getOrdersSummary = async (req, res) => {
    try {
        const today = new Date().toISOString().split('T')[0];
        
        // Get today's orders count by status
        const todayStats = await CustomerOrder.findAll({
            where: {
                orderDate: today
            },
            attributes: [
                'status',
                [Sequelize.fn('COUNT', Sequelize.col('id')), 'count'],
                [Sequelize.fn('SUM', Sequelize.col('totalAmount')), 'totalRevenue']
            ],
            group: ['status'],
            raw: true
        });

        // Get total orders count
        const totalOrders = await CustomerOrder.count();
        
        // Get today's total revenue
        const todayRevenue = await CustomerOrder.sum('totalAmount', {
            where: { orderDate: today }
        });

        // Get pending orders count
        const pendingOrders = await CustomerOrder.count({
            where: { status: 'PENDING' }
        });

        // Get active orders (not completed or cancelled)
        const activeOrders = await CustomerOrder.count({
            where: { 
                status: { 
                    [Op.notIn]: ['COMPLETED', 'CANCELLED'] 
                } 
            }
        });

        return res.status(200).json({
            todayStats,
            totalOrders,
            todayRevenue: todayRevenue || 0,
            pendingOrders,
            activeOrders,
            formattedTodayRevenue: new Intl.NumberFormat('en-US').format(todayRevenue || 0)
        });
    } catch (error) {
        console.error('Error in getOrdersSummary:', error);
        return res.status(500).json({ message: error.message });
    }
};

// Get recent orders for dashboard
exports.getRecentOrders = async (req, res) => {
    try {
        const { limit = 5 } = req.query;
        
        const avatarColors = ['indigo', 'teal', 'pink', 'brown', 'cyan', 'purple', 'orange', 'green'];
        
        const recentOrders = await CustomerOrder.findAll({
            include: [
                { association: 'customer', attributes: ['id', 'username', 'phone'] },
                { association: 'table', attributes: ['id', 'tableNumber'] }
            ],
            attributes: ['id', 'orderNumber', 'orderDate', 'orderTime', 'totalAmount', 'status'],
            limit: parseInt(limit),
            order: [['createdAt', 'DESC']]
        });

        const formattedRecentOrders = recentOrders.map((order, index) => {
            const formattedTotal = new Intl.NumberFormat('en-US').format(parseFloat(order.totalAmount));
            
            return {
                idx: index + 1,
                id: order.id,
                orderNumber: order.orderNumber,
                username: order.customer ? order.customer.username : 'ບໍ່ລະບຸ',
                phone: order.customer ? order.customer.phone : 'ບໍ່ລະບຸ',
                total: formattedTotal,
                color: avatarColors[index % avatarColors.length],
                orderDate: order.orderDate,
                orderTime: order.orderTime,
                status: order.status,
                table: order.table ? order.table.tableNumber : 'ບໍ່ລະບຸ',
                statusLao: exports.getStatusInLao(order.status)
            };
        });

        return res.status(200).json({
            recentOrders: formattedRecentOrders
        });
    } catch (error) {
        console.error('Error in getRecentOrders:', error);
        return res.status(500).json({ message: error.message });
    }
};

// Helper function to convert status to Lao
exports.getStatusInLao = (status) => {
    const statusMap = {
        'PENDING': 'ລໍຖ້າ',
        'CONFIRMED': 'ຢືນຢັນ',
        'PREPARING': 'ກໍາລັງເຮັດ',
        'READY': 'ພ້ອມເສີບ',
        'SERVED': 'ເສີບແລ້ວ',
        'COMPLETED': 'ສໍາເລັດ',
        'CANCELLED': 'ຍົກເລີກ'
    };
    return statusMap[status] || status;
};