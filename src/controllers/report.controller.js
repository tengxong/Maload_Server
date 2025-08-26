// controllers/report.controller.js
const { Payment, RestaurantOrder, OrderItems, CustomerOrder, Product, Supplier, Customer, Employee } = require('../models/associations');
const { Op, fn, col, literal } = require('sequelize');
const sequelize = require('../configs/database');

// ລາຍງານລາຍຮັບ-ລາຍຈ່າຍ-ກຳໄລ ແບບລວມ
exports.getFinancialSummary = async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        
        let dateCondition = {};
        if (startDate && endDate) {
            dateCondition = {
                [Op.between]: [startDate, endDate]
            };
        }

        // ລາຍຮັບຈາກການຂາຍ
        const revenue = await Payment.findOne({
            where: {
                status: 'COMPLETED',
                ...(startDate && endDate && { paymentDate: dateCondition })
            },
            attributes: [
                [fn('COALESCE', fn('SUM', col('totalAmount')), 0), 'totalRevenue'],
                [fn('COALESCE', fn('SUM', col('amount')), 0), 'foodRevenue'],
                [fn('COALESCE', fn('SUM', col('tipAmount')), 0), 'tipRevenue'],
                [fn('COUNT', col('id')), 'totalTransactions']
            ]
        });

        // ລາຍຈ່າຍຈາກການຊື້ວັດຖຸດິບ
        const expenses = await RestaurantOrder.findOne({
            where: {
                status: 'COMPLETED',
                ...(startDate && endDate && { orderDate: dateCondition })
            },
            attributes: [
                [fn('COALESCE', fn('SUM', col('totalAmount')), 0), 'totalExpenses'],
                [fn('COUNT', col('id')), 'totalPurchaseOrders']
            ]
        });

        // ຄິດໄລ່ກຳໄລ
        const totalRevenue = parseFloat(revenue.dataValues.totalRevenue) || 0;
        const totalExpenses = parseFloat(expenses.dataValues.totalExpenses) || 0;
        const profit = totalRevenue - totalExpenses;
        const profitMargin = totalRevenue > 0 ? ((profit / totalRevenue) * 100).toFixed(2) : 0;

        return res.status(200).json({
            summary: {
                revenue: {
                    total: totalRevenue,
                    food: parseFloat(revenue.dataValues.foodRevenue) || 0,
                    tips: parseFloat(revenue.dataValues.tipRevenue) || 0,
                    transactions: parseInt(revenue.dataValues.totalTransactions) || 0
                },
                expenses: {
                    total: totalExpenses,
                    purchaseOrders: parseInt(expenses.dataValues.totalPurchaseOrders) || 0
                },
                profit: {
                    amount: profit,
                    margin: `${profitMargin}%`
                }
            },
            period: {
                startDate: startDate || 'All time',
                endDate: endDate || 'All time'
            }
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

// ລາຍງານລາຍຮັບແຍກຕາມເດືອນ
exports.getMonthlyRevenue = async (req, res) => {
    try {
        const { year = new Date().getFullYear() } = req.query;

        const monthlyRevenue = await Payment.findAll({
            where: {
                status: 'COMPLETED',
                paymentDate: {
                    [Op.between]: [`${year}-01-01`, `${year}-12-31`]
                }
            },
            attributes: [
                [fn('MONTH', col('paymentDate')), 'month'],
                [fn('SUM', col('totalAmount')), 'totalRevenue'],
                [fn('SUM', col('amount')), 'foodRevenue'],
                [fn('SUM', col('tipAmount')), 'tipRevenue'],
                [fn('COUNT', col('id')), 'transactions']
            ],
            group: [fn('MONTH', col('paymentDate'))],
            order: [[fn('MONTH', col('paymentDate')), 'ASC']]
        });

        // ສ້າງ Array ຂອງເດືອນທັງ 12 ເດືອນ
        const monthNames = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];

        const monthlyData = Array.from({ length: 12 }, (_, index) => {
            const monthNumber = index + 1;
            const foundMonth = monthlyRevenue.find(item => 
                parseInt(item.dataValues.month) === monthNumber
            );

            return {
                month: monthNumber,
                monthName: monthNames[index],
                totalRevenue: foundMonth ? parseFloat(foundMonth.dataValues.totalRevenue) : 0,
                foodRevenue: foundMonth ? parseFloat(foundMonth.dataValues.foodRevenue) : 0,
                tipRevenue: foundMonth ? parseFloat(foundMonth.dataValues.tipRevenue) : 0,
                transactions: foundMonth ? parseInt(foundMonth.dataValues.transactions) : 0
            };
        });

        return res.status(200).json({
            year: parseInt(year),
            monthlyRevenue: monthlyData,
            yearlyTotal: monthlyData.reduce((sum, month) => sum + month.totalRevenue, 0)
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

// ລາຍງານລາຍຈ່າຍແຍກຕາມເດືອນ
exports.getMonthlyExpenses = async (req, res) => {
    try {
        const { year = new Date().getFullYear() } = req.query;

        const monthlyExpenses = await RestaurantOrder.findAll({
            where: {
                status: 'COMPLETED',
                orderDate: {
                    [Op.between]: [`${year}-01-01`, `${year}-12-31`]
                }
            },
            attributes: [
                [fn('MONTH', col('orderDate')), 'month'],
                [fn('SUM', col('totalAmount')), 'totalExpenses'],
                [fn('COUNT', col('id')), 'purchaseOrders']
            ],
            group: [fn('MONTH', col('orderDate'))],
            order: [[fn('MONTH', col('orderDate')), 'ASC']]
        });

        // ສ້າງ Array ຂອງເດືອນທັງ 12 ເດືອນ
        const monthNames = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];

        const monthlyData = Array.from({ length: 12 }, (_, index) => {
            const monthNumber = index + 1;
            const foundMonth = monthlyExpenses.find(item => 
                parseInt(item.dataValues.month) === monthNumber
            );

            return {
                month: monthNumber,
                monthName: monthNames[index],
                totalExpenses: foundMonth ? parseFloat(foundMonth.dataValues.totalExpenses) : 0,
                purchaseOrders: foundMonth ? parseInt(foundMonth.dataValues.purchaseOrders) : 0
            };
        });

        return res.status(200).json({
            year: parseInt(year),
            monthlyExpenses: monthlyData,
            yearlyTotal: monthlyData.reduce((sum, month) => sum + month.totalExpenses, 0)
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

// ລາຍງານກຳໄລແຍກຕາມເດືອນ
exports.getMonthlyProfit = async (req, res) => {
    try {
        const { year = new Date().getFullYear() } = req.query;

        // ໃຊ້ SQL ກົງໆ ເພື່ອໃຫ້ງ່າຍຂຶ້ນ
        const monthlyProfit = await sequelize.query(`
            SELECT 
                MONTH(p.paymentDate) as month,
                COALESCE(SUM(p.totalAmount), 0) as revenue,
                COALESCE(expenses.totalExpenses, 0) as expenses,
                COALESCE(SUM(p.totalAmount), 0) - COALESCE(expenses.totalExpenses, 0) as profit
            FROM payments p
            LEFT JOIN (
                SELECT 
                    MONTH(orderDate) as month,
                    SUM(totalAmount) as totalExpenses
                FROM restaurantOrders 
                WHERE status = 'COMPLETED' 
                AND YEAR(orderDate) = :year
                GROUP BY MONTH(orderDate)
            ) expenses ON MONTH(p.paymentDate) = expenses.month
            WHERE p.status = 'COMPLETED'
            AND YEAR(p.paymentDate) = :year
            GROUP BY MONTH(p.paymentDate), expenses.totalExpenses
            ORDER BY MONTH(p.paymentDate)
        `, {
            replacements: { year: parseInt(year) },
            type: sequelize.QueryTypes.SELECT
        });

        // ສ້າງ Array ຂອງເດືອນທັງ 12 ເດືອນ
        const monthNames = [
            'January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'
        ];

        const monthlyData = Array.from({ length: 12 }, (_, index) => {
            const monthNumber = index + 1;
            const foundMonth = monthlyProfit.find(item => 
                parseInt(item.month) === monthNumber
            );

            const revenue = foundMonth ? parseFloat(foundMonth.revenue) : 0;
            const expenses = foundMonth ? parseFloat(foundMonth.expenses) : 0;
            const profit = revenue - expenses;
            const profitMargin = revenue > 0 ? ((profit / revenue) * 100).toFixed(2) : 0;

            return {
                month: monthNumber,
                monthName: monthNames[index],
                revenue: revenue,
                expenses: expenses,
                profit: profit,
                profitMargin: `${profitMargin}%`
            };
        });

        return res.status(200).json({
            year: parseInt(year),
            monthlyProfit: monthlyData,
            yearlyTotals: {
                revenue: monthlyData.reduce((sum, month) => sum + month.revenue, 0),
                expenses: monthlyData.reduce((sum, month) => sum + month.expenses, 0),
                profit: monthlyData.reduce((sum, month) => sum + month.profit, 0)
            }
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

// ລາຍງານສິນຄ້າຂາຍດີທີ່ສຸດ
exports.getTopSellingItems = async (req, res) => {
    try {
        const { startDate, endDate, limit = 10 } = req.query;
        
        let dateCondition = {};
        if (startDate && endDate) {
            dateCondition = {
                '$customerOrder.orderDate$': {
                    [Op.between]: [startDate, endDate]
                }
            };
        }

        const topItems = await OrderItems.findAll({
            attributes: [
                'productId',
                [fn('SUM', col('quantity')), 'totalQuantity'],
                [fn('SUM', col('totalPrice')), 'totalRevenue'],
                [fn('COUNT', col('id')), 'orderCount']
            ],
            include: [
                {
                    model: Product,
                    as: 'product',
                    attributes: ['title', 'price', 'image'],
                    required: true
                },
                {
                    model: CustomerOrder,
                    as: 'customerOrder',
                    attributes: [],
                    where: dateCondition
                }
            ],
            group: ['productId', 'product.id'],
            order: [[fn('SUM', col('quantity')), 'DESC']],
            limit: parseInt(limit)
        });

        return res.status(200).json({
            topSellingItems: topItems.map(item => ({
                productId: item.productId,
                productName: item.product.title,
                productPrice: parseFloat(item.product.price),
                productImage: item.product.image,
                totalQuantitySold: parseInt(item.dataValues.totalQuantity),
                totalRevenue: parseFloat(item.dataValues.totalRevenue),
                orderCount: parseInt(item.dataValues.orderCount)
            })),
            period: {
                startDate: startDate || 'All time',
                endDate: endDate || 'All time'
            }
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

// ລາຍງານການຊື້ຈາກຜູ້ສະໜອງ
exports.getSupplierExpenses = async (req, res) => {
    try {
        const { startDate, endDate, supplierId } = req.query;
        
        let whereCondition = {
            status: 'COMPLETED'
        };

        if (startDate && endDate) {
            whereCondition.orderDate = {
                [Op.between]: [startDate, endDate]
            };
        }

        if (supplierId) {
            whereCondition.supplierId = supplierId;
        }

        const supplierExpenses = await RestaurantOrder.findAll({
            where: whereCondition,
            attributes: [
                'supplierId',
                [fn('SUM', col('totalAmount')), 'totalAmount'],
                [fn('COUNT', col('id')), 'orderCount'],
                [fn('AVG', col('totalAmount')), 'averageOrderValue']
            ],
            include: [
                {
                    model: Supplier,
                    as: 'supplier',
                    attributes: ['companyName', 'contactPerson', 'phone']
                }
            ],
            group: ['supplierId', 'supplier.id'],
            order: [[fn('SUM', col('totalAmount')), 'DESC']]
        });

        return res.status(200).json({
            supplierExpenses: supplierExpenses.map(expense => ({
                supplierId: expense.supplierId,
                supplierName: expense.supplier.companyName,
                contactPerson: expense.supplier.contactPerson,
                phone: expense.supplier.phone,
                totalExpenses: parseFloat(expense.dataValues.totalAmount),
                orderCount: parseInt(expense.dataValues.orderCount),
                averageOrderValue: parseFloat(expense.dataValues.averageOrderValue)
            })),
            totalExpenses: supplierExpenses.reduce((sum, item) => 
                sum + parseFloat(item.dataValues.totalAmount), 0
            ),
            period: {
                startDate: startDate || 'All time',
                endDate: endDate || 'All time'
            }
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

// ລາຍງານວິທີການຊໍາລະເງິນ
exports.getPaymentMethodReport = async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        
        let dateCondition = {};
        if (startDate && endDate) {
            dateCondition = {
                paymentDate: {
                    [Op.between]: [startDate, endDate]
                }
            };
        }

        const paymentMethods = await Payment.findAll({
            where: {
                status: 'COMPLETED',
                ...dateCondition
            },
            attributes: [
                'paymentMethod',
                [fn('COUNT', col('id')), 'transactionCount'],
                [fn('SUM', col('totalAmount')), 'totalAmount'],
                [fn('AVG', col('totalAmount')), 'averageAmount']
            ],
            group: ['paymentMethod'],
            order: [[fn('SUM', col('totalAmount')), 'DESC']]
        });

        const totalTransactions = paymentMethods.reduce((sum, method) => 
            sum + parseInt(method.dataValues.transactionCount), 0
        );
        
        const totalAmount = paymentMethods.reduce((sum, method) => 
            sum + parseFloat(method.dataValues.totalAmount), 0
        );

        return res.status(200).json({
            paymentMethods: paymentMethods.map(method => ({
                method: method.paymentMethod,
                transactionCount: parseInt(method.dataValues.transactionCount),
                totalAmount: parseFloat(method.dataValues.totalAmount),
                averageAmount: parseFloat(method.dataValues.averageAmount),
                percentage: ((parseInt(method.dataValues.transactionCount) / totalTransactions) * 100).toFixed(2)
            })),
            summary: {
                totalTransactions,
                totalAmount
            },
            period: {
                startDate: startDate || 'All time',
                endDate: endDate || 'All time'
            }
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

// Get payments list for detailed report
exports.getPaymentsList = async (req, res) => {
    try {
        const { 
            startDate, 
            endDate, 
            status = 'COMPLETED',
            page = 1,
            limit = 100,
            paymentMethod,
            customerId,
            employeeId,
            sortBy = 'paymentDate',
            sortOrder = 'DESC'
        } = req.query;
        
        // Build where condition dynamically
        let whereCondition = {
            status: status.toUpperCase()
        };

        // Date range filter
        if (startDate && endDate) {
            whereCondition.paymentDate = {
                [Op.between]: [startDate, endDate]
            };
        } else if (startDate) {
            whereCondition.paymentDate = {
                [Op.gte]: startDate
            };
        } else if (endDate) {
            whereCondition.paymentDate = {
                [Op.lte]: endDate
            };
        }

        // Payment method filter
        if (paymentMethod) {
            whereCondition.paymentMethod = paymentMethod.toUpperCase();
        }

        // Customer filter
        if (customerId) {
            whereCondition.customerId = parseInt(customerId);
        }

        // Employee filter
        if (employeeId) {
            whereCondition.employeeId = parseInt(employeeId);
        }

        // Pagination
        const offset = (parseInt(page) - 1) * parseInt(limit);

        // Valid sort fields
        const validSortFields = [
            'paymentDate', 'paymentTime', 'totalAmount', 
            'amount', 'tipAmount', 'paymentMethod', 'status'
        ];
        const validSortBy = validSortFields.includes(sortBy) ? sortBy : 'paymentDate';
        const validSortOrder = ['ASC', 'DESC'].includes(sortOrder.toUpperCase()) ? sortOrder.toUpperCase() : 'DESC';

        // Execute query with pagination and optimized includes
        const { count, rows: payments } = await Payment.findAndCountAll({
            where: whereCondition,
            include: [
                {
                    model: Customer,
                    as: 'customer',
                    attributes: ['id', 'username', 'email', 'phone'],
                    required: false
                },
                {
                    model: CustomerOrder,
                    as: 'customerOrder',
                    attributes: ['id', 'orderNumber', 'orderDate', 'totalAmount'],
                    required: false
                },
                {
                    model: Employee,
                    as: 'employee',
                    attributes: ['id', 'username', 'role'],
                    required: false
                }
            ],
            attributes: [
                'id',
                'paymentNumber',
                'customerId',
                'customerOrderId',
                'amount',
                'tipAmount',
                'totalAmount',
                'paymentMethod',
                'paymentDate',
                'paymentTime',
                'transactionId',
                'receiptNumber',
                'status',
                'employeeId',
                'createdAt'
            ],
            order: [
                [validSortBy, validSortOrder],
                ['paymentTime', validSortOrder]
            ],
            limit: parseInt(limit),
            offset: offset,
            distinct: true
        });

        // Format response data
        const formattedPayments = payments.map(payment => ({
            id: payment.id,
            paymentNumber: payment.paymentNumber,
            customer: {
                id: payment.customer?.id || null,
                username: payment.customer?.username || 'ບໍ່ຮູ້ຈັກ',
                email: payment.customer?.email || null,
                phone: payment.customer?.phone || null
            },
            order: {
                id: payment.customerOrder?.id || null,
                orderNumber: payment.customerOrder?.orderNumber || null,
                orderDate: payment.customerOrder?.orderDate || null,
                orderAmount: parseFloat(payment.customerOrder?.totalAmount || 0)
            },
            employee: {
                id: payment.employee?.id || null,
                username: payment.employee?.username || 'ບໍ່ຮູ້ຈັກ',
                role: payment.employee?.role || null
            },
            amounts: {
                food: parseFloat(payment.amount),
                tip: parseFloat(payment.tipAmount),
                total: parseFloat(payment.totalAmount)
            },
            payment: {
                method: payment.paymentMethod,
                date: payment.paymentDate,
                time: payment.paymentTime,
                transactionId: payment.transactionId,
                receiptNumber: payment.receiptNumber,
                status: payment.status
            },
            createdAt: payment.createdAt
        }));

        return res.status(200).json({
            success: true,
            payments: formattedPayments,
            totalCount: count,
            pagination: {
                currentPage: parseInt(page),
                totalPages: Math.ceil(count / parseInt(limit)),
                totalItems: count,
                itemsPerPage: parseInt(limit)
            }
        });

    } catch (error) {
        console.error('Error in getPaymentsList:', error);
        return res.status(500).json({
            success: false,
            message: 'ເກີດຂໍ້ຜິດພາດໃນການໂຫຼດຂໍ້ມູນການຊຳລະເງິນ',
            error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
        });
    }
};

// Get restaurant orders list for detailed report
exports.getRestaurantOrdersList = async (req, res) => {
    try {
        const { startDate, endDate, status = 'COMPLETED' } = req.query;
        
        let whereCondition = {
            status: status
        };

        if (startDate && endDate) {
            whereCondition.orderDate = {
                [Op.between]: [startDate, endDate]
            };
        }

        const orders = await RestaurantOrder.findAll({
            where: whereCondition,
            include: [
                {
                    model: Supplier,
                    as: 'supplier',
                    attributes: ['companyName', 'contactPerson']
                },
                {
                    model: Employee,
                    as: 'employee',
                    attributes: ['username']
                }
            ],
            order: [['orderDate', 'DESC']]
        });

        return res.status(200).json({
            orders: orders,
            totalCount: orders.length
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};