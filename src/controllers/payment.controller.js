// controllers/payment.controller.js
const Payment = require('../models/payment.model');
const CustomerOrder = require('../models/customerOrder.model');
const Customer = require('../models/customer.model');
const Booking = require('../models/booking.model');
const Inventory = require('../models/inventory.model');
const Employee = require('../models/employee.model');
const Table = require('../models/table.model');
const OrderItems = require('../models/orderItems.model');
const Product = require('../models/product.model');
const { Op } = require("sequelize");
const sequelize = require('../configs/database');

const generatePaymentNumber = () => {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substr(2, 5);
    return `PAY${timestamp}${random}`.toUpperCase();
};

const generateReceiptNumber = () => {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substr(2, 3);
    return `RCP${timestamp}${random}`.toUpperCase();
};

// Get pending orders for payment processing UI
exports.getPendingOrders = async (req, res) => {
    try {
        const { search, tableId, customerId, limit = 50 } = req.query;
        
        const whereCondition = {
            status: {
                [Op.in]: ['CONFIRMED', 'PREPARING', 'READY', 'SERVED']
            }
        };
        
        if (search) {
            whereCondition[Op.or] = [
                { orderNumber: { [Op.like]: `%${search}%` } },
                { '$customer.username$': { [Op.like]: `%${search}%` } }
            ];
        }
        
        if (tableId) whereCondition.tableId = tableId;
        if (customerId) whereCondition.customerId = customerId;
        
        const orders = await CustomerOrder.findAll({
            where: whereCondition,
            include: [
                {
                    association: 'customer',
                    attributes: ['id', 'username', 'phone']
                },
                {
                    association: 'table',
                    attributes: ['id', 'tableNumber']
                },
                {
                    association: 'employee',
                    attributes: ['id', 'username']
                }
            ],
            limit: parseInt(limit),
            order: [['createdAt', 'DESC']]
        });

        // Format orders for UI dropdown
        const formattedOrders = orders.map(order => ({
            id: order.id,
            orderNumber: order.orderNumber,
            display: `${order.orderNumber} - Table ${order.table?.tableNumber} - ₭${parseFloat(order.totalAmount).toLocaleString()}`,
            customerId: order.customerId,
            customerName: order.customer?.username,
            tableId: order.tableId,
            tableNumber: order.table?.tableNumber,
            totalAmount: order.totalAmount,
            status: order.status,
            orderDate: order.orderDate,
            orderTime: order.orderTime
        }));

        return res.status(200).json({
            success: true,
            orders: formattedOrders,
            count: orders.length
        });
    } catch (error) {
        return res.status(500).json({ 
            success: false,
            message: error.message 
        });
    }
};

// Get order details with items for payment UI
exports.getOrderDetails = async (req, res) => {
    try {
        const { id } = req.params;
        
        const order = await CustomerOrder.findByPk(id, {
            include: [
                {
                    association: 'customer',
                    attributes: ['id', 'username', 'phone', 'email']
                },
                {
                    association: 'table',
                    attributes: ['id', 'tableNumber']
                },
                {
                    association: 'employee',
                    attributes: ['id', 'username']
                },
                {
                    association: 'orderItems',
                    include: [{
                        association: 'product',
                        attributes: ['id', 'title', 'price'] // Include both name and title for flexibility
                    }]
                }
            ]
        });
        
        if (!order) {
            return res.status(404).json({
                success: false,
                message: 'Order not found'
            });
        }

        // Get previous payments for this order
        const previousPayments = await Payment.findAll({
            where: {
                customerOrderId: id,
                status: 'COMPLETED'
            },
            attributes: ['id', 'amount', 'tipAmount', 'totalAmount', 'paymentMethod', 'paymentDate', 'paymentTime'],
            order: [['createdAt', 'DESC']]
        });

        // Calculate remaining amount
        const totalPaid = previousPayments.reduce((sum, payment) => 
            sum + parseFloat(payment.totalAmount), 0);
        const remainingAmount = parseFloat(order.totalAmount) - totalPaid;

        // Process order items with proper subtotal calculation
        const processedOrderItems = order.orderItems?.map(item => {
            // Calculate subtotal: quantity * unit price
            // Use different possible field names for unit price
            const unitPrice = item.unitPrice || item.price || item.product?.price || 0;
            const quantity = item.quantity || 1;
            const calculatedSubtotal = parseFloat(unitPrice) * parseInt(quantity);
            
            // Use existing subtotal if available, otherwise use calculated
            const subtotal = item.subtotal || calculatedSubtotal;
            
            return {
                id: item.id,
                productId: item.productId,
                productName: item.product?.name || item.product?.title || 'Unknown Product',
                quantity: quantity,
                unitPrice: parseFloat(unitPrice),
                subtotal: parseFloat(subtotal),
                notes: item.notes || item.specialInstructions || null,
                // Additional fields that might be useful
                // productDetails: item.product ? {
                //     id: item.product.id,
                //     name: item.product.name || item.product.title,
                //     price: item.product.price
                // } : null
            };
        }) || [];

        // Verify total amount calculation
        const calculatedTotal = processedOrderItems.reduce((sum, item) => 
            sum + parseFloat(item.subtotal), 0);
        
        // Optional: Log discrepancy for debugging
        if (Math.abs(calculatedTotal - parseFloat(order.totalAmount)) > 0.01) {
            console.warn(`Order ${order.orderNumber}: Calculated total (${calculatedTotal}) differs from stored total (${order.totalAmount})`);
        }

        return res.status(200).json({
            success: true,
            order: {
                id: order.id,
                orderNumber: order.orderNumber,
                customerId: order.customerId,
                customer: order.customer,
                tableId: order.tableId,
                table: order.table,
                employee: order.employee,
                orderDate: order.orderDate,
                orderTime: order.orderTime,
                totalAmount: parseFloat(order.totalAmount),
                calculatedTotal: calculatedTotal, // For verification
                status: order.status,
                notes: order.notes,
                orderItems: processedOrderItems
            },
            previousPayments: previousPayments.map(payment => ({
                ...payment.toJSON(),
                amount: parseFloat(payment.amount),
                tipAmount: parseFloat(payment.tipAmount),
                totalAmount: parseFloat(payment.totalAmount)
            })),
            totalPaid: parseFloat(totalPaid),
            remainingAmount: Math.max(0, remainingAmount),
            // Additional summary information
            summary: {
                itemCount: processedOrderItems.length,
                totalQuantity: processedOrderItems.reduce((sum, item) => sum + item.quantity, 0),
                averageItemPrice: processedOrderItems.length > 0 ? calculatedTotal / processedOrderItems.length : 0
            }
        });
    } catch (error) {
        console.error('Error in getOrderDetails:', error);
        return res.status(500).json({ 
            success: false,
            message: error.message,
            // Include more error details in development
            ...(process.env.NODE_ENV === 'development' && { 
                stack: error.stack,
                details: error
            })
        });
    }
};

// Get active employees for cashier selection
exports.getActiveCashiers = async (req, res) => {
    try {
        const employees = await Employee.findAll({
            where: {
                status: 'ACTIVE',
                role: {
                    [Op.in]: ['EMPLOYEE','ADMIN']
                }
            },
            attributes: ['id', 'username', 'role', 'position'],
            order: [['username', 'ASC']]
        });

        const formattedEmployees = employees.map(emp => ({
            id: emp.id,
            name: emp.username,
            value: emp.id,
            text: `${emp.username} (${emp.role})`,
            role: emp.role,
            position: emp.position
        }));

        return res.status(200).json({
            success: true,
            employees: formattedEmployees
        });
    } catch (error) {
        return res.status(500).json({ 
            success: false,
            message: error.message 
        });
    }
};

// Create payment with enhanced validation
// Replace your existing exports.create function with this enhanced version
exports.create = async (req, res) => {
    const transaction = await sequelize.transaction();
    
    try {
        const { 
            customerId, 
            customerOrderId, 
            amount, 
            tipAmount, 
            paymentMethod, 
            transactionId, 
            employeeId,
            notes 
        } = req.body;
        
        // Validate required fields
        if (!customerId || !customerOrderId || !amount || !paymentMethod || !employeeId) {
            await transaction.rollback();
            return res.status(400).json({ 
                success: false,
                message: 'Missing required fields: customerId, customerOrderId, amount, paymentMethod, employeeId' 
            });
        }

        // Validate payment amount
        if (parseFloat(amount) <= 0) {
            await transaction.rollback();
            return res.status(400).json({ 
                success: false,
                message: 'Payment amount must be greater than 0' 
            });
        }

        // Validate payment method
        const validPaymentMethods = ['CASH', 'CARD', 'BANK_TRANSFER', 'MOBILE_PAYMENT', 'QR_CODE'];
        if (!validPaymentMethods.includes(paymentMethod)) {
            await transaction.rollback();
            return res.status(400).json({ 
                success: false,
                message: 'Invalid payment method' 
            });
        }

        // Check if order exists with all related data
        const order = await CustomerOrder.findByPk(customerOrderId, {
            include: [
                { association: 'customer', attributes: ['id', 'username', 'phone'] },
                { association: 'table', attributes: ['id', 'tableNumber', 'status'] },
                { 
                    association: 'orderItems',
                    include: [{ 
                        association: 'product', 
                        attributes: ['id', 'title', 'quantity', 'status'] 
                    }]
                }
            ],
            transaction
        });
        
        if (!order) {
            await transaction.rollback();
            return res.status(404).json({ 
                success: false,
                message: 'Order not found' 
            });
        }

        // Check if customer matches
        if (order.customerId !== customerId) {
            await transaction.rollback();
            return res.status(400).json({ 
                success: false,
                message: 'Customer ID does not match order' 
            });
        }

        // Validate employee exists
        const employee = await Employee.findByPk(employeeId, { transaction });
        if (!employee) {
            await transaction.rollback();
            return res.status(404).json({ 
                success: false,
                message: 'Employee not found' 
            });
        }

        // Calculate total amount
        const paymentAmount = parseFloat(amount);
        const tip = parseFloat(tipAmount || 0);
        const totalAmount = paymentAmount + tip;

        // Check remaining amount
        const previousPayments = await Payment.sum('totalAmount', {
            where: { 
                customerOrderId, 
                status: 'COMPLETED' 
            },
            transaction
        });

        const totalPaid = previousPayments || 0;
        const remainingAmount = parseFloat(order.totalAmount) - totalPaid;

        if (totalAmount > remainingAmount) {
            await transaction.rollback();
            return res.status(400).json({ 
                success: false,
                message: `Payment amount (${totalAmount}) exceeds remaining balance (${remainingAmount})` 
            });
        }

        // Create payment record
        const payment = await Payment.create({
            paymentNumber: generatePaymentNumber(),
            customerId,
            customerOrderId,
            amount: paymentAmount,
            tipAmount: tip,
            totalAmount,
            paymentMethod,
            paymentDate: new Date().toISOString().split('T')[0],
            paymentTime: new Date().toTimeString().split(' ')[0],
            transactionId: transactionId || null,
            receiptNumber: generateReceiptNumber(),
            employeeId,
            status: 'COMPLETED',
            notes: notes || null
        }, { transaction });

        // Check if order is fully paid
        const newTotalPaid = totalPaid + totalAmount;
        const isFullyPaid = newTotalPaid >= parseFloat(order.totalAmount);
        
        let updateSummary = [];

        if (isFullyPaid) {
            // 🔥 1. Update CustomerOrder status to COMPLETED
            await order.update({ 
                status: 'COMPLETED' 
            }, { transaction });

            updateSummary.push('CustomerOrder status updated to COMPLETED');

            // 🔥 2. Deduct quantities from Product table and Inventory table
            if (order.orderItems && order.orderItems.length > 0) {
                for (const orderItem of order.orderItems) {
                    const product = orderItem.product;
                    const quantity = orderItem.quantity;

                    if (product && quantity > 0) {
                        // Update Product table - deduct quantity
                        const currentProductQuantity = product.quantity || 0;
                        const newProductQuantity = Math.max(0, currentProductQuantity - quantity);
                        
                        await Product.update(
                            { 
                                quantity: newProductQuantity,
                                status: newProductQuantity === 0 ? 'OUT_OF_STOCK' : product.status
                            },
                            { 
                                where: { id: product.id },
                                transaction 
                            }
                        );

                        // Update Inventory table - deduct currentStock
                        const inventory = await Inventory.findOne({
                            where: { productId: product.id },
                            transaction
                        });

                        if (inventory) {
                            const currentInventoryStock = inventory.currentStock || 0;
                            const newInventoryStock = Math.max(0, currentInventoryStock - quantity);
                            
                            await inventory.update({
                                currentStock: newInventoryStock,
                                lastUpdated: new Date(),
                                updatedBy: employeeId
                            }, { transaction });

                            updateSummary.push(
                                `Product "${product.title}": quantity ${currentProductQuantity} → ${newProductQuantity}, ` +
                                `inventory ${currentInventoryStock} → ${newInventoryStock}`
                            );
                        } else {
                            updateSummary.push(`Product "${product.title}": quantity updated, but no inventory record found`);
                        }
                    }
                }
            }

            // 🔥 3. Update Table status to AVAILABLE
            if (order.table) {
                await Table.update(
                    { status: 'AVAILABLE' },
                    { 
                        where: { id: order.table.id },
                        transaction 
                    }
                );

                updateSummary.push(`Table ${order.table.tableNumber} status updated to AVAILABLE`);
            }

            // 🔥 4. Update Booking status to COMPLETED (if exists)
            if (order.bookingId) {
                await Booking.update(
                    { status: 'COMPLETED' },
                    { 
                        where: { id: order.bookingId },
                        transaction 
                    }
                );

                updateSummary.push('Booking status updated to COMPLETED');
            }
        }

        await transaction.commit();

        // Fetch complete payment details for response
        const paymentWithDetails = await Payment.findByPk(payment.id, {
            include: [
                { 
                    association: 'customer', 
                    attributes: ['id', 'username', 'phone'] 
                },
                { 
                    association: 'customerOrder', 
                    attributes: ['id', 'orderNumber', 'totalAmount'],
                    include: [
                        { association: 'table', attributes: ['id', 'tableNumber'] }
                    ]
                },
                { 
                    association: 'employee', 
                    attributes: ['id', 'username', 'role'] 
                }
            ]
        });

        return res.status(201).json({
            success: true,
            message: isFullyPaid ? 
                'Payment completed successfully - All statuses updated and inventory deducted (except OrderItems)' :
                'Partial payment processed successfully',
            payment: paymentWithDetails,
            orderStatus: isFullyPaid ? 'COMPLETED' : 'PARTIAL_PAID',
            remainingAmount: Math.max(0, parseFloat(order.totalAmount) - newTotalPaid),
            isFullyPaid,
            updatesPerformed: isFullyPaid ? updateSummary : ['Payment recorded - order not yet fully paid'],
            summary: isFullyPaid ? {
                tablesUpdated: order.table ? 1 : 0,
                bookingsUpdated: order.bookingId ? 1 : 0,
                productsInventoryUpdated: order.orderItems ? order.orderItems.length : 0,
                totalQuantityDeducted: order.orderItems ? 
                    order.orderItems.reduce((sum, item) => sum + item.quantity, 0) : 0
            } : null
        });

    } catch (error) {
        await transaction.rollback();
        console.error('Error in payment creation:', error);
        return res.status(500).json({ 
            success: false,
            message: error.message,
            ...(process.env.NODE_ENV === 'development' && { stack: error.stack })
        });
    }
};

// Get payment summary for dashboard
exports.getPaymentSummary = async (req, res) => {
    try {
        const { date = new Date().toISOString().split('T')[0] } = req.query;
        
        const payments = await Payment.findAll({
            where: {
                paymentDate: date,
                status: 'COMPLETED'
            },
            attributes: [
                'paymentMethod',
                [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
                [sequelize.fn('SUM', sequelize.col('amount')), 'totalAmount'],
                [sequelize.fn('SUM', sequelize.col('tipAmount')), 'totalTips'],
                [sequelize.fn('SUM', sequelize.col('totalAmount')), 'grandTotal']
            ],
            group: ['paymentMethod'],
            raw: true
        });

        const summary = {
            date,
            totalTransactions: 0,
            totalAmount: 0,
            totalTips: 0,
            grandTotal: 0,
            byPaymentMethod: {}
        };

        payments.forEach(payment => {
            const count = parseInt(payment.count);
            const amount = parseFloat(payment.totalAmount) || 0;
            const tips = parseFloat(payment.totalTips) || 0;
            const total = parseFloat(payment.grandTotal) || 0;

            summary.totalTransactions += count;
            summary.totalAmount += amount;
            summary.totalTips += tips;
            summary.grandTotal += total;

            summary.byPaymentMethod[payment.paymentMethod] = {
                count,
                amount,
                tips,
                total
            };
        });

        return res.status(200).json({
            success: true,
            summary
        });
    } catch (error) {
        return res.status(500).json({ 
            success: false,
            message: error.message 
        });
    }
};

// Validate payment before processing
exports.validatePayment = async (req, res) => {
    try {
        const { customerOrderId, amount, paymentMethod } = req.body;
        
        const validationErrors = [];
        
        // Check order exists
        const order = await CustomerOrder.findByPk(customerOrderId);
        if (!order) {
            validationErrors.push('Order not found');
        }
        
        // Check payment method
        const validMethods = ['CASH', 'CARD', 'BANK_TRANSFER', 'MOBILE_PAYMENT', 'QR_CODE'];
        if (!validMethods.includes(paymentMethod)) {
            validationErrors.push('Invalid payment method');
        }
        
        // Check amount
        if (!amount || parseFloat(amount) <= 0) {
            validationErrors.push('Invalid payment amount');
        }
        
        if (order && amount) {
            // Check remaining balance
            const totalPaid = await Payment.sum('totalAmount', {
                where: { customerOrderId, status: 'COMPLETED' }
            }) || 0;
            
            const remainingAmount = parseFloat(order.totalAmount) - totalPaid;
            
            if (parseFloat(amount) > remainingAmount) {
                validationErrors.push(`Amount exceeds remaining balance of ₭${remainingAmount.toLocaleString()}`);
            }
        }
        
        return res.status(200).json({
            success: validationErrors.length === 0,
            valid: validationErrors.length === 0,
            errors: validationErrors,
            remainingAmount: order ? await calculateRemainingAmount(customerOrderId) : 0
        });
        
    } catch (error) {
        return res.status(500).json({ 
            success: false,
            message: error.message 
        });
    }
};

// Helper function to calculate remaining amount
const calculateRemainingAmount = async (customerOrderId) => {
    try {
        const order = await CustomerOrder.findByPk(customerOrderId);
        if (!order) return 0;
        
        const totalPaid = await Payment.sum('totalAmount', {
            where: { customerOrderId, status: 'COMPLETED' }
        }) || 0;
        
        return Math.max(0, parseFloat(order.totalAmount) - totalPaid);
    } catch (error) {
        return 0;
    }
};

// Get payment methods for UI
exports.getPaymentMethods = async (req, res) => {
    try {
        const paymentMethods = [
            {
                value: 'CASH',
                text: 'ເງິນສົດ - Cash',
                description: 'Traditional cash payment',
                icon: 'mdi-cash',
                color: 'green',
                requiresTransactionId: false
            },
            {
                value: 'CARD',
                text: 'ບັດເຄຣດິດ - Card',
                description: 'Credit/Debit card payment',
                icon: 'mdi-credit-card',
                color: 'blue',
                requiresTransactionId: true
            },
            {
                value: 'BANK_TRANSFER',
                text: 'ໂອນເງິນ - Bank Transfer',
                description: 'Direct bank transfer',
                icon: 'mdi-bank-transfer',
                color: 'orange',
                requiresTransactionId: true
            },
            {
                value: 'MOBILE_PAYMENT',
                text: 'ມືຖື - Mobile Payment',
                description: 'Mobile app payment',
                icon: 'mdi-cellphone',
                color: 'purple',
                requiresTransactionId: true
            },
            {
                value: 'QR_CODE',
                text: 'QR Code',
                description: 'Scan QR code to pay',
                icon: 'mdi-qrcode',
                color: 'brown',
                requiresTransactionId: true
            }
        ];

        return res.status(200).json({
            success: true,
            paymentMethods
        });
    } catch (error) {
        return res.status(500).json({ 
            success: false,
            message: error.message 
        });
    }
};

// Existing methods (keeping for compatibility)
exports.getAll = async (req, res) => {
    try {
        const { status, paymentMethod, paymentDate, customerId, page = 1, limit = 10 } = req.query;
        const offset = (page - 1) * limit;
        
        const whereCondition = {};
        if (status) whereCondition.status = status;
        if (paymentMethod) whereCondition.paymentMethod = paymentMethod;
        if (paymentDate) whereCondition.paymentDate = paymentDate;
        if (customerId) whereCondition.customerId = customerId;
        
        const payments = await Payment.findAndCountAll({
            where: whereCondition,
            include: [
                { association: 'customer', attributes: ['id', 'username', 'phone'] },
                { association: 'customerOrder', attributes: ['id', 'orderNumber'] },
                { association: 'employee', attributes: ['id', 'username'] }
            ],
            limit: parseInt(limit),
            offset: parseInt(offset),
            order: [['createdAt', 'DESC']]
        });

        return res.status(200).json({
            success: true,
            payments: payments.rows,
            totalCount: payments.count,
            currentPage: parseInt(page),
            totalPages: Math.ceil(payments.count / limit)
        });
    } catch (error) {
        return res.status(500).json({ 
            success: false,
            message: error.message 
        });
    }
};

exports.getById = async (req, res) => {
    try {
        const { id } = req.params;
        
        const payment = await Payment.findByPk(id, {
            include: [
                { association: 'customer' },
                { association: 'customerOrder' },
                { association: 'employee', attributes: { exclude: ['password'] } }
            ]
        });
        
        if (!payment) {
            return res.status(404).json({ 
                success: false,
                message: 'Payment not found' 
            });
        }

        return res.status(200).json({
            success: true,
            payment
        });
    } catch (error) {
        return res.status(500).json({ 
            success: false,
            message: error.message 
        });
    }
};

exports.updateStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        
        const payment = await Payment.findByPk(id);
        if (!payment) {
            return res.status(404).json({ 
                success: false,
                message: 'Payment not found' 
            });
        }

        await payment.update({ status });
        return res.status(200).json({ 
            success: true,
            message: 'Payment status updated successfully' 
        });
    } catch (error) {
        return res.status(500).json({ 
            success: false,
            message: error.message 
        });
    }
};

exports.refund = async (req, res) => {
    try {
        const { id } = req.params;
        const { refundAmount, reason } = req.body;
        
        const payment = await Payment.findByPk(id);
        if (!payment) {
            return res.status(404).json({ 
                success: false,
                message: 'Payment not found' 
            });
        }

        if (payment.status !== 'COMPLETED') {
            return res.status(400).json({ 
                success: false,
                message: 'Only completed payments can be refunded' 
            });
        }

        // Create refund payment record
        const refundPayment = await Payment.create({
            paymentNumber: generatePaymentNumber(),
            customerId: payment.customerId,
            customerOrderId: payment.customerOrderId,
            amount: -Math.abs(refundAmount),
            tipAmount: 0,
            totalAmount: -Math.abs(refundAmount),
            paymentMethod: payment.paymentMethod,
            paymentDate: new Date().toISOString().split('T')[0],
            paymentTime: new Date().toTimeString().split(' ')[0],
            transactionId: `REFUND_${payment.id}`,
            receiptNumber: generateReceiptNumber(),
            employeeId: payment.employeeId,
            status: 'COMPLETED',
            notes: reason
        });

        await payment.update({ status: 'REFUNDED' });

        return res.status(200).json({ 
            success: true,
            message: 'Refund processed successfully',
            refundPayment 
        });
    } catch (error) {
        return res.status(500).json({ 
            success: false,
            message: error.message 
        });
    }
};

exports.getDailyReport = async (req, res) => {
    try {
        const { date = new Date().toISOString().split('T')[0] } = req.query;
        
        const payments = await Payment.findAll({
            where: {
                paymentDate: date,
                status: 'COMPLETED'
            },
            include: [
                { association: 'customer', attributes: ['id', 'username'] },
                { association: 'employee', attributes: ['id', 'username'] }
            ]
        });

        const summary = {
            totalTransactions: payments.length,
            totalAmount: payments.reduce((sum, payment) => sum + parseFloat(payment.totalAmount), 0),
            totalTips: payments.reduce((sum, payment) => sum + parseFloat(payment.tipAmount), 0),
            paymentMethods: {}
        };

        payments.forEach(payment => {
            if (!summary.paymentMethods[payment.paymentMethod]) {
                summary.paymentMethods[payment.paymentMethod] = {
                    count: 0,
                    amount: 0
                };
            }
            summary.paymentMethods[payment.paymentMethod].count++;
            summary.paymentMethods[payment.paymentMethod].amount += parseFloat(payment.totalAmount);
        });

        return res.status(200).json({
            success: true,
            date,
            summary,
            payments
        });
    } catch (error) {
        return res.status(500).json({ 
            success: false,
            message: error.message 
        });
    }
};

exports.getMonthlyReport = async (req, res) => {
    try {
        const { year = new Date().getFullYear(), month = new Date().getMonth() + 1 } = req.query;
        
        const startDate = new Date(year, month - 1, 1).toISOString().split('T')[0];
        const endDate = new Date(year, month, 0).toISOString().split('T')[0];
        
        const payments = await Payment.findAll({
            where: {
                paymentDate: {
                    [Op.between]: [startDate, endDate]
                },
                status: 'COMPLETED'
            }
        });

        const summary = {
            period: `${year}-${month.toString().padStart(2, '0')}`,
            totalTransactions: payments.length,
            totalAmount: payments.reduce((sum, payment) => sum + parseFloat(payment.totalAmount), 0),
            totalTips: payments.reduce((sum, payment) => sum + parseFloat(payment.tipAmount), 0),
            dailyBreakdown: {}
        };

        payments.forEach(payment => {
            const date = payment.paymentDate;
            if (!summary.dailyBreakdown[date]) {
                summary.dailyBreakdown[date] = {
                    transactions: 0,
                    amount: 0,
                    tips: 0
                };
            }
            summary.dailyBreakdown[date].transactions++;
            summary.dailyBreakdown[date].amount += parseFloat(payment.totalAmount);
            summary.dailyBreakdown[date].tips += parseFloat(payment.tipAmount);
        });

        return res.status(200).json({
            success: true,
            summary
        });
    } catch (error) {
        return res.status(500).json({ 
            success: false,
            message: error.message 
        });
    }
};