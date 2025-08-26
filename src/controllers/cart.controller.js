// =============================================
// COMPLETE CART CONTROLLER - ແກ້ໄຂສົມບູນ
// =============================================

const Cart = require('../models/cart.model');
const Product = require('../models/product.model');
const Customer = require('../models/customer.model');
const Booking = require('../models/booking.model');
const Table = require('../models/table.model');
const CustomerOrder = require('../models/customerOrder.model');
const OrderItems = require('../models/orderItems.model');
const { Op } = require('sequelize');

// ==========================================
// HELPER FUNCTIONS
// ==========================================

const generateOrderNumber = () => {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substr(2, 5);
    return `ORD${timestamp}${random}`.toUpperCase();
};

const generateCartId = () => {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substr(2, 8);
    return `${timestamp}${random}`.toUpperCase();
};

// ==========================================
// CART MANAGEMENT FUNCTIONS
// ==========================================

// ເພີ່ມສິນຄ້າໃສ່ກະຕ່າ
exports.addToCart = async (req, res) => {
    try {
        const { 
            customerId, 
            bookingId, 
            tableId, 
            productId, 
            quantity = 1, 
            specialInstructions 
        } = req.body;

        console.log('Add to cart request:', { customerId, bookingId, tableId, productId, quantity });

        // ກວດສອບຂໍ້ມູນທີ່ຈໍາເປັນ
        if (!customerId || !productId) {
            return res.status(400).json({ 
                message: 'ຕ້ອງການ customerId ແລະ productId',
                received: { customerId, productId }
            });
        }

        // ກວດສອບຄ່າຕົວເລກ
        const customerIdNum = parseInt(customerId);
        const productIdNum = parseInt(productId);
        const quantityNum = parseInt(quantity);

        if (isNaN(customerIdNum) || isNaN(productIdNum) || isNaN(quantityNum) || quantityNum < 1) {
            return res.status(400).json({ 
                message: 'ຂໍ້ມູນບໍ່ຖືກຕ້ອງ: customerId, productId ແລະ quantity ຕ້ອງເປັນຕົວເລກ',
                received: { customerIdNum, productIdNum, quantityNum }
            });
        }

        // ກວດສອບວ່າລູກຄ້າມີຢູ່ຈິງ
        const customer = await Customer.findByPk(customerIdNum);
        if (!customer) {
            return res.status(404).json({ message: 'ບໍ່ພົບລູກຄ້າ ID: ' + customerIdNum });
        }

        // ກວດສອບວ່າສິນຄ້າມີຢູ່ຈິງ
        const product = await Product.findByPk(productIdNum);
        if (!product) {
            return res.status(404).json({ message: 'ບໍ່ພົບສິນຄ້າ ID: ' + productIdNum });
        }

        // ກວດສອບສະຖານະສິນຄ້າ
        if (product.status !== 'ACTIVE') {
            return res.status(400).json({ 
                message: `ສິນຄ້າ "${product.title}" ບໍ່ສາມາດສັ່ງໄດ້ໃນຂະນະນີ້ (status: ${product.status})` 
            });
        }

        // ກວດສອບການຈອງ (ຖ້າມີ)
        let bookingIdNum = null;
        if (bookingId) {
            bookingIdNum = parseInt(bookingId);
            if (!isNaN(bookingIdNum)) {
                const booking = await Booking.findByPk(bookingIdNum);
                if (!booking) {
                    return res.status(404).json({ message: 'ບໍ່ພົບການຈອງ ID: ' + bookingIdNum });
                }
                if (booking.customerId !== customerIdNum) {
                    return res.status(400).json({ 
                        message: 'ການຈອງບໍ່ເປັນຂອງລູກຄ້ານີ້' 
                    });
                }
            }
        }

        // ກວດສອບໂຕະ (ຖ້າມີ)
        let tableIdNum = null;
        if (tableId) {
            tableIdNum = parseInt(tableId);
            if (!isNaN(tableIdNum)) {
                const table = await Table.findByPk(tableIdNum);
                if (!table) {
                    return res.status(404).json({ message: 'ບໍ່ພົບໂຕະ ID: ' + tableIdNum });
                }
            }
        }

        // ກວດສອບວ່າມີສິນຄ້ານີ້ໃນກະຕ່າແລ້ວບໍ່
        const whereCondition = {
            customerId: customerIdNum,
            productId: productIdNum,
            status: 'ACTIVE'
        };
        
        if (bookingIdNum) whereCondition.bookingId = bookingIdNum;
        if (tableIdNum) whereCondition.tableId = tableIdNum;

        const existingCartItem = await Cart.findOne({
            where: whereCondition
        });

        let cartItem;

        if (existingCartItem) {
            // ອັບເດດຈໍານວນຖ້າມີແລ້ວ
            const newQuantity = existingCartItem.quantity + quantityNum;
            const newTotalPrice = parseFloat(product.price) * newQuantity;

            cartItem = await existingCartItem.update({
                quantity: newQuantity,
                totalPrice: newTotalPrice,
                specialInstructions: specialInstructions || existingCartItem.specialInstructions
            });

            console.log('Updated existing cart item:', cartItem.id);
        } else {
            // ສ້າງລາຍການໃໝ່
            const totalPrice = parseFloat(product.price) * quantityNum;

            cartItem = await Cart.create({
                customerId: customerIdNum,
                bookingId: bookingIdNum,
                tableId: tableIdNum,
                productId: productIdNum,
                quantity: quantityNum,
                unitPrice: parseFloat(product.price),
                totalPrice: totalPrice,
                specialInstructions: specialInstructions || null,
                status: 'ACTIVE'
            });

            console.log('Created new cart item:', cartItem.id);
        }

        // ສົ່ງຄືນຂໍ້ມູນ (ບໍ່ຕ້ອງ include ເພື່ອຫຼີກເວັ້ນ association errors)
        return res.status(201).json({
            message: 'ເພີ່ມໃສ່ກະຕ່າສໍາເລັດ',
            data: {
                id: cartItem.id,
                customerId: cartItem.customerId,
                bookingId: cartItem.bookingId,
                tableId: cartItem.tableId,
                productId: cartItem.productId,
                productTitle: product.title,
                quantity: cartItem.quantity,
                unitPrice: cartItem.unitPrice,
                totalPrice: cartItem.totalPrice,
                specialInstructions: cartItem.specialInstructions,
                status: cartItem.status,
                createdAt: cartItem.createdAt
            }
        });

    } catch (error) {
        console.error('Error adding to cart:', error);
        return res.status(500).json({ 
            message: 'ເກີດຂໍ້ຜິດພາດໃນການເພີ່ມສິນຄ້າໃສ່ກະຕ່າ',
            error: error.message 
        });
    }
};

// ເບິ່ງກະຕ່າຂອງລູກຄ້າ
exports.getCustomerCart = async (req, res) => {
    try {
        const { customerId } = req.params;
        const { bookingId, tableId } = req.query;

        console.log('Get cart request:', { customerId, bookingId, tableId });

        if (!customerId) {
            return res.status(400).json({ message: 'ຕ້ອງການ customerId' });
        }

        const customerIdNum = parseInt(customerId);
        if (isNaN(customerIdNum)) {
            return res.status(400).json({ message: 'customerId ຕ້ອງເປັນຕົວເລກ' });
        }

        const whereCondition = {
            customerId: customerIdNum,
            status: 'ACTIVE'
        };

        if (bookingId) {
            const bookingIdNum = parseInt(bookingId);
            if (!isNaN(bookingIdNum)) {
                whereCondition.bookingId = bookingIdNum;
            }
        }

        if (tableId) {
            const tableIdNum = parseInt(tableId);
            if (!isNaN(tableIdNum)) {
                whereCondition.tableId = tableIdNum;
            }
        }

        // ດຶງຂໍ້ມູນກະຕ່າ
        const cartItems = await Cart.findAll({
            where: whereCondition,
            order: [['createdAt', 'DESC']]
        });

        // ດຶງຂໍ້ມູນສິນຄ້າແຍກຕ່າງຫາກ
        const enrichedCartItems = [];
        for (const item of cartItems) {
            const product = await Product.findByPk(item.productId);
            enrichedCartItems.push({
                id: item.id,
                customerId: item.customerId,
                bookingId: item.bookingId,
                tableId: item.tableId,
                productId: item.productId,
                quantity: item.quantity,
                unitPrice: item.unitPrice,
                totalPrice: item.totalPrice,
                specialInstructions: item.specialInstructions,
                status: item.status,
                createdAt: item.createdAt,
                product: product ? {
                    id: product.id,
                    title: product.title,
                    image: product.image,
                    price: product.price,
                    cookingTime: product.cookingTime,
                    description: product.description
                } : null
            });
        }

        // ຄິດລາຄາລວມ
        const totalAmount = enrichedCartItems.reduce((sum, item) => sum + parseFloat(item.totalPrice || 0), 0);
        const totalItems = enrichedCartItems.reduce((sum, item) => sum + (item.quantity || 0), 0);

        return res.status(200).json({
            message: 'ຂໍ້ມູນກະຕ່າ',
            data: {
                customerId: customerIdNum,
                bookingId: bookingId ? parseInt(bookingId) : null,
                tableId: tableId ? parseInt(tableId) : null,
                items: enrichedCartItems,
                summary: {
                    totalItems,
                    totalAmount: totalAmount.toFixed(2),
                    itemCount: enrichedCartItems.length
                }
            }
        });

    } catch (error) {
        console.error('Error getting cart:', error);
        return res.status(500).json({ 
            message: 'ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນກະຕ່າ',
            error: error.message 
        });
    }
};

// ອັບເດດຈໍານວນສິນຄ້າໃນກະຕ່າ
exports.updateCartItem = async (req, res) => {
    try {
        const { cartId } = req.params;
        const { quantity, specialInstructions } = req.body;

        console.log('Update cart item request:', { cartId, quantity, specialInstructions });

        if (!cartId) {
            return res.status(400).json({ message: 'ຕ້ອງການ cartId' });
        }

        const quantityNum = parseInt(quantity);
        if (!quantity || isNaN(quantityNum) || quantityNum < 1) {
            return res.status(400).json({ 
                message: 'quantity ຕ້ອງເປັນຕົວເລກ ແລະ ຫຼາຍກວ່າ 0' 
            });
        }

        const cartItem = await Cart.findByPk(cartId);
        if (!cartItem) {
            return res.status(404).json({ message: 'ບໍ່ພົບລາຍການໃນກະຕ່າ ID: ' + cartId });
        }

        if (cartItem.status !== 'ACTIVE') {
            return res.status(400).json({ 
                message: `ບໍ່ສາມາດແກ້ໄຂລາຍການນີ້ໄດ້ (status: ${cartItem.status})` 
            });
        }

        // ດຶງຂໍ້ມູນສິນຄ້າເພື່ອຄິດລາຄາໃໝ່
        const product = await Product.findByPk(cartItem.productId);
        if (!product) {
            return res.status(404).json({ message: 'ບໍ່ພົບຂໍ້ມູນສິນຄ້າ' });
        }

        const newTotalPrice = parseFloat(product.price) * quantityNum;

        const updatedCartItem = await cartItem.update({
            quantity: quantityNum,
            totalPrice: newTotalPrice,
            ...(specialInstructions !== undefined && { specialInstructions })
        });

        return res.status(200).json({
            message: 'ອັບເດດກະຕ່າສໍາເລັດ',
            data: {
                id: updatedCartItem.id,
                quantity: updatedCartItem.quantity,
                totalPrice: updatedCartItem.totalPrice,
                specialInstructions: updatedCartItem.specialInstructions,
                updatedAt: updatedCartItem.updatedAt
            }
        });

    } catch (error) {
        console.error('Error updating cart item:', error);
        return res.status(500).json({ 
            message: 'ເກີດຂໍ້ຜິດພາດໃນການອັບເດດກະຕ່າ',
            error: error.message 
        });
    }
};

// ລົບສິນຄ້າອອກຈາກກະຕ່າ
exports.removeFromCart = async (req, res) => {
    try {
        const { cartId } = req.params;

        console.log('Remove from cart request:', { cartId });

        if (!cartId) {
            return res.status(400).json({ message: 'ຕ້ອງການ cartId' });
        }

        const cartItem = await Cart.findByPk(cartId);
        if (!cartItem) {
            return res.status(404).json({ message: 'ບໍ່ພົບລາຍການໃນກະຕ່າ ID: ' + cartId });
        }

        if (cartItem.status !== 'ACTIVE') {
            return res.status(400).json({ 
                message: `ບໍ່ສາມາດລົບລາຍການນີ້ໄດ້ (status: ${cartItem.status})` 
            });
        }

        await cartItem.destroy();

        return res.status(200).json({
            message: 'ລົບອອກຈາກກະຕ່າສໍາເລັດ',
            deletedItemId: cartId
        });

    } catch (error) {
        console.error('Error removing from cart:', error);
        return res.status(500).json({ 
            message: 'ເກີດຂໍ້ຜິດພາດໃນການລົບສິນຄ້າຈາກກະຕ່າ',
            error: error.message 
        });
    }
};

// ລ້າງກະຕ່າທັງໝົດ
exports.clearCart = async (req, res) => {
    try {
        const { customerId } = req.params;
        const { bookingId, tableId } = req.query;

        console.log('Clear cart request:', { customerId, bookingId, tableId });

        if (!customerId) {
            return res.status(400).json({ message: 'ຕ້ອງການ customerId' });
        }

        const customerIdNum = parseInt(customerId);
        if (isNaN(customerIdNum)) {
            return res.status(400).json({ message: 'customerId ຕ້ອງເປັນຕົວເລກ' });
        }

        const whereCondition = {
            customerId: customerIdNum,
            status: 'ACTIVE'
        };

        if (bookingId) {
            const bookingIdNum = parseInt(bookingId);
            if (!isNaN(bookingIdNum)) {
                whereCondition.bookingId = bookingIdNum;
            }
        }

        if (tableId) {
            const tableIdNum = parseInt(tableId);
            if (!isNaN(tableIdNum)) {
                whereCondition.tableId = tableIdNum;
            }
        }

        const deletedCount = await Cart.destroy({
            where: whereCondition
        });

        return res.status(200).json({
            message: 'ລ້າງກະຕ່າສໍາເລັດ',
            deletedCount: deletedCount
        });

    } catch (error) {
        console.error('Error clearing cart:', error);
        return res.status(500).json({ 
            message: 'ເກີດຂໍ້ຜິດພາດໃນການລ້າງກະຕ່າ',
            error: error.message 
        });
    }
};

// ==========================================
// CHECKOUT FUNCTION
// ==========================================

// ສ້າງອໍເດີຈາກກະຕ່າ (Checkout)

exports.checkoutCart = async (req, res) => {
    let transaction;
    
    try {
        // ເລີ່ມ transaction
        transaction = await Cart.sequelize.transaction();
        
        const { customerId } = req.params;
        const { bookingId, tableId, notes, employeeId } = req.body;

        console.log('Checkout request:', { customerId, bookingId, tableId, notes, employeeId });

        // ກວດສອບ customerId
        if (!customerId) {
            await transaction.rollback();
            return res.status(400).json({ message: 'ຕ້ອງການ customerId' });
        }

        const customerIdNum = parseInt(customerId);
        if (isNaN(customerIdNum)) {
            await transaction.rollback();
            return res.status(400).json({ message: 'customerId ຕ້ອງເປັນຕົວເລກ' });
        }

        // ກວດສອບລູກຄ້າ
        const customer = await Customer.findByPk(customerIdNum);
        if (!customer) {
            await transaction.rollback();
            return res.status(404).json({ message: 'ບໍ່ພົບລູກຄ້າ ID: ' + customerIdNum });
        }

        // ກວດສອບຂໍ້ມູນເສີມ
        let bookingIdNum = null;
        let tableIdNum = null;
        let employeeIdNum = null;

        if (bookingId) {
            bookingIdNum = parseInt(bookingId);
            if (!isNaN(bookingIdNum)) {
                const booking = await Booking.findByPk(bookingIdNum);
                if (!booking) {
                    await transaction.rollback();
                    return res.status(404).json({ message: 'ບໍ່ພົບການຈອງ ID: ' + bookingIdNum });
                }
                if (booking.customerId !== customerIdNum) {
                    await transaction.rollback();
                    return res.status(400).json({ message: 'ການຈອງບໍ່ເປັນຂອງລູກຄ້ານີ້' });
                }
                // ໃຊ້ tableId ຈາກການຈອງຖ້າບໍ່ໄດ້ລະບຸ
                if (!tableId) {
                    tableIdNum = booking.tableId;
                }
            }
        }

        if (tableId) {
            tableIdNum = parseInt(tableId);
            if (!isNaN(tableIdNum)) {
                const table = await Table.findByPk(tableIdNum);
                if (!table) {
                    await transaction.rollback();
                    return res.status(404).json({ message: 'ບໍ່ພົບໂຕະ ID: ' + tableIdNum });
                }
            }
        }

        if (employeeId) {
            employeeIdNum = parseInt(employeeId);
        }

        // ກວດສອບກະຕ່າ
        const whereCondition = {
            customerId: customerIdNum,
            status: 'ACTIVE'
        };

        if (bookingIdNum) whereCondition.bookingId = bookingIdNum;
        if (tableIdNum) whereCondition.tableId = tableIdNum;

        console.log('Cart search condition:', whereCondition);

        const cartItems = await Cart.findAll({
            where: whereCondition,
            transaction
        });

        console.log('Found cart items:', cartItems.length);

        if (cartItems.length === 0) {
            await transaction.rollback();
            return res.status(400).json({ 
                message: 'ກະຕ່າວ່າງເປົ່າ ຫຼື ບໍ່ມີລາຍການທີ່ ACTIVE',
                debug: {
                    searchCondition: whereCondition,
                    foundItems: cartItems.length
                }
            });
        }

        // ກວດສອບສິນຄ້າທັງໝົດ
        let totalAmount = 0;
        const validCartItems = [];

        for (const cartItem of cartItems) {
            const product = await Product.findByPk(cartItem.productId);
            if (!product) {
                await transaction.rollback();
                return res.status(400).json({ 
                    message: `ບໍ່ພົບສິນຄ້າ ID: ${cartItem.productId}` 
                });
            }
            
            if (product.status !== 'ACTIVE') {
                await transaction.rollback();
                return res.status(400).json({ 
                    message: `ສິນຄ້າ "${product.title}" ບໍ່ສາມາດສັ່ງໄດ້ໃນຂະນະນີ້` 
                });
            }

            totalAmount += parseFloat(cartItem.totalPrice || 0);
            validCartItems.push({
                cartItem,
                product
            });
        }

        console.log('Total amount calculated:', totalAmount);

        // ຊອກຫາ order ທີ່ມີຢູ່ແລ້ວ ຫຼື ສ້າງໃໝ່
        let customerOrder;
        let isNewOrder = false;

        // ຊອກຫາ order ທີ່ມີສະຖານະ PENDING ຂອງລູກຄ້ານີ້
        const existingOrder = await CustomerOrder.findOne({
            where: {
                customerId: customerIdNum,
                status: 'PENDING',
                ...(bookingIdNum && { bookingId: bookingIdNum }),
                ...(tableIdNum && { tableId: tableIdNum })
            },
            transaction
        });

        if (existingOrder) {
            customerOrder = existingOrder;
            console.log('Using existing order:', customerOrder.id);
        } else {
            // ສ້າງອໍເດີໃໝ່
            const orderNumber = generateOrderNumber();
            console.log('Generated order number:', orderNumber);

            customerOrder = await CustomerOrder.create({
                orderNumber: orderNumber,
                customerId: customerIdNum,
                tableId: tableIdNum,
                bookingId: bookingIdNum,
                orderDate: new Date().toISOString().split('T')[0],
                orderTime: new Date().toTimeString().split(' ')[0],
                totalAmount: 0, // ຈະອັບເດດຕໍ່ໄປ
                notes: notes || null,
                employeeId: employeeIdNum,
                status: 'PENDING'
            }, { transaction });

            isNewOrder = true;
            console.log('New order created:', customerOrder.id);
        }

        // ປະມວນຜົນ OrderItems - ອັບເດດ ຫຼື ສ້າງໃໝ່
        const orderItemsCreated = [];
        let orderTotalAmount = isNewOrder ? 0 : parseFloat(customerOrder.totalAmount || 0);

        for (const { cartItem, product } of validCartItems) {
            // ຊອກຫາ OrderItem ທີ່ມີຢູ່ແລ້ວ
            const existingOrderItem = await OrderItems.findOne({
                where: {
                    customerOrderId: customerOrder.id,
                    productId: cartItem.productId,
                    status: 'PENDING'
                },
                transaction
            });

            if (existingOrderItem) {
                // ອັບເດດ OrderItem ທີ່ມີຢູ່ແລ້ວ
                const newQuantity = existingOrderItem.quantity + cartItem.quantity;
                const newTotalPrice = parseFloat(existingOrderItem.totalPrice) + parseFloat(cartItem.totalPrice);

                await OrderItems.update({
                    quantity: newQuantity,
                    totalPrice: newTotalPrice,
                    specialInstructions: cartItem.specialInstructions || existingOrderItem.specialInstructions
                }, {
                    where: { id: existingOrderItem.id },
                    transaction
                });

                orderItemsCreated.push({
                    id: existingOrderItem.id,
                    productId: existingOrderItem.productId,
                    productTitle: product.title,
                    quantity: newQuantity,
                    unitPrice: existingOrderItem.unitPrice,
                    totalPrice: newTotalPrice,
                    specialInstructions: cartItem.specialInstructions || existingOrderItem.specialInstructions,
                    action: 'updated'
                });

                console.log(`Updated existing OrderItem ${existingOrderItem.id}: quantity ${existingOrderItem.quantity} -> ${newQuantity}`);
            } else {
                // ສ້າງ OrderItem ໃໝ່
                const orderItem = await OrderItems.create({
                    customerOrderId: customerOrder.id,
                    productId: cartItem.productId,
                    quantity: cartItem.quantity,
                    unitPrice: cartItem.unitPrice,
                    totalPrice: cartItem.totalPrice,
                    specialInstructions: cartItem.specialInstructions || null,
                    status: 'PENDING'
                }, { transaction });

                orderItemsCreated.push({
                    id: orderItem.id,
                    productId: orderItem.productId,
                    productTitle: product.title,
                    quantity: orderItem.quantity,
                    unitPrice: orderItem.unitPrice,
                    totalPrice: orderItem.totalPrice,
                    specialInstructions: orderItem.specialInstructions,
                    action: 'created'
                });

                console.log(`Created new OrderItem ${orderItem.id}`);
            }

            // ເພີ່ມລາຄາເຂົ້າໃນ order total
            orderTotalAmount += parseFloat(cartItem.totalPrice);
        }

        // ອັບເດດ totalAmount ຂອງ order
        await CustomerOrder.update({
            totalAmount: orderTotalAmount,
            notes: notes || customerOrder.notes // ອັບເດດ notes ຖ້າມີໃໝ່
        }, {
            where: { id: customerOrder.id },
            transaction
        });

        console.log('Order total amount updated:', orderTotalAmount);

        // ອັບເດດສະຖານະກະຕ່າເປັນ 'ORDERED'
        await Cart.update(
            { status: 'ORDERED' },
            { 
                where: { 
                    id: { [Op.in]: cartItems.map(item => item.id) } 
                },
                transaction 
            }
        );

        console.log('Cart items updated to ORDERED status');

        // ອັບເດດສະຖານະໂຕະຖ້າຈຳເປັນ
        if (tableIdNum) {
            await Table.update(
                { status: 'OCCUPIED' },
                { where: { id: tableIdNum }, transaction }
            );
            console.log('Table status updated to OCCUPIED');
        }

        // Commit transaction
        await transaction.commit();
        console.log('Transaction committed successfully');

        // ສົ່ງຄືນຜົນລັບ
        return res.status(201).json({
            message: isNewOrder ? 'ສ້າງອໍເດີສໍາເລັດ' : 'ອັບເດດອໍເດີສໍາເລັດ',
            data: {
                order: {
                    id: customerOrder.id,
                    orderNumber: customerOrder.orderNumber,
                    customerId: customerOrder.customerId,
                    tableId: customerOrder.tableId,
                    bookingId: customerOrder.bookingId,
                    orderDate: customerOrder.orderDate,
                    orderTime: customerOrder.orderTime,
                    totalAmount: orderTotalAmount,
                    notes: customerOrder.notes,
                    employeeId: customerOrder.employeeId,
                    status: customerOrder.status
                },
                orderItems: orderItemsCreated,
                customer: {
                    id: customer.id,
                    username: customer.username,
                    phone: customer.phone
                }
            },
            summary: {
                orderId: customerOrder.id,
                orderNumber: customerOrder.orderNumber,
                totalAmount: orderTotalAmount.toFixed(2),
                itemCount: cartItems.length,
                status: 'PENDING',
                isNewOrder: isNewOrder,
                updatedItems: orderItemsCreated.filter(item => item.action === 'updated').length,
                newItems: orderItemsCreated.filter(item => item.action === 'created').length
            }
        });

    } catch (error) {
        if (transaction) {
            await transaction.rollback();
        }
        console.error('Error during checkout:', error);
        
        return res.status(500).json({ 
            message: 'ເກີດຂໍ້ຜິດພາດໃນການສ້າງອໍເດີ',
            error: error.message 
        });
    }
};

// exports.checkoutCart = async (req, res) => {
//     let transaction;
    
//     try {
//         // ເລີ່ມ transaction
//         transaction = await Cart.sequelize.transaction();
        
//         const { customerId } = req.params;
//         const { bookingId, tableId, notes, employeeId } = req.body;

//         console.log('Checkout request:', { customerId, bookingId, tableId, notes, employeeId });

//         // ກວດສອບ customerId
//         if (!customerId) {
//             await transaction.rollback();
//             return res.status(400).json({ message: 'ຕ້ອງການ customerId' });
//         }

//         const customerIdNum = parseInt(customerId);
//         if (isNaN(customerIdNum)) {
//             await transaction.rollback();
//             return res.status(400).json({ message: 'customerId ຕ້ອງເປັນຕົວເລກ' });
//         }

//         // ກວດສອບລູກຄ້າ
//         const customer = await Customer.findByPk(customerIdNum);
//         if (!customer) {
//             await transaction.rollback();
//             return res.status(404).json({ message: 'ບໍ່ພົບລູກຄ້າ ID: ' + customerIdNum });
//         }

//         // ກວດສອບຂໍ້ມູນເສີມ
//         let bookingIdNum = null;
//         let tableIdNum = null;
//         let employeeIdNum = null;

//         if (bookingId) {
//             bookingIdNum = parseInt(bookingId);
//             if (!isNaN(bookingIdNum)) {
//                 const booking = await Booking.findByPk(bookingIdNum);
//                 if (!booking) {
//                     await transaction.rollback();
//                     return res.status(404).json({ message: 'ບໍ່ພົບການຈອງ ID: ' + bookingIdNum });
//                 }
//                 if (booking.customerId !== customerIdNum) {
//                     await transaction.rollback();
//                     return res.status(400).json({ message: 'ການຈອງບໍ່ເປັນຂອງລູກຄ້ານີ້' });
//                 }
//                 // ໃຊ້ tableId ຈາກການຈອງຖ້າບໍ່ໄດ້ລະບຸ
//                 if (!tableId) {
//                     tableIdNum = booking.tableId;
//                 }
//             }
//         }

//         if (tableId) {
//             tableIdNum = parseInt(tableId);
//             if (!isNaN(tableIdNum)) {
//                 const table = await Table.findByPk(tableIdNum);
//                 if (!table) {
//                     await transaction.rollback();
//                     return res.status(404).json({ message: 'ບໍ່ພົບໂຕະ ID: ' + tableIdNum });
//                 }
//             }
//         }

//         if (employeeId) {
//             employeeIdNum = parseInt(employeeId);
//         }

//         // ກວດສອບກະຕ່າ
//         const whereCondition = {
//             customerId: customerIdNum,
//             status: 'ACTIVE'
//         };

//         if (bookingIdNum) whereCondition.bookingId = bookingIdNum;
//         if (tableIdNum) whereCondition.tableId = tableIdNum;

//         console.log('Cart search condition:', whereCondition);

//         const cartItems = await Cart.findAll({
//             where: whereCondition,
//             transaction
//         });

//         console.log('Found cart items:', cartItems.length);

//         if (cartItems.length === 0) {
//             await transaction.rollback();
//             return res.status(400).json({ 
//                 message: 'ກະຕ່າວ່າງເປົ່າ ຫຼື ບໍ່ມີລາຍການທີ່ ACTIVE',
//                 debug: {
//                     searchCondition: whereCondition,
//                     foundItems: cartItems.length
//                 }
//             });
//         }

//         // ກວດສອບສິນຄ້າທັງໝົດ
//         let totalAmount = 0;
//         const validCartItems = [];

//         for (const cartItem of cartItems) {
//             const product = await Product.findByPk(cartItem.productId);
//             if (!product) {
//                 await transaction.rollback();
//                 return res.status(400).json({ 
//                     message: `ບໍ່ພົບສິນຄ້າ ID: ${cartItem.productId}` 
//                 });
//             }
            
//             if (product.status !== 'ACTIVE') {
//                 await transaction.rollback();
//                 return res.status(400).json({ 
//                     message: `ສິນຄ້າ "${product.title}" ບໍ່ສາມາດສັ່ງໄດ້ໃນຂະນະນີ້` 
//                 });
//             }

//             totalAmount += parseFloat(cartItem.totalPrice || 0);
//             validCartItems.push({
//                 cartItem,
//                 product
//             });
//         }

//         console.log('Total amount calculated:', totalAmount);

//         // ສ້າງອໍເດີ
//         const orderNumber = generateOrderNumber();
//         console.log('Generated order number:', orderNumber);

//         const customerOrder = await CustomerOrder.create({
//             orderNumber: orderNumber,
//             customerId: customerIdNum,
//             tableId: tableIdNum,
//             bookingId: bookingIdNum,
//             orderDate: new Date().toISOString().split('T')[0],
//             orderTime: new Date().toTimeString().split(' ')[0],
//             totalAmount: totalAmount,
//             notes: notes || null,
//             employeeId: employeeIdNum,
//             status: 'PENDING'
//         }, { transaction });

//         console.log('Order created:', customerOrder.id);

//         // ສ້າງ OrderItems
//         const orderItemsCreated = [];
//         for (const { cartItem, product } of validCartItems) {
//             const orderItem = await OrderItems.create({
//                 customerOrderId: customerOrder.id,
//                 productId: cartItem.productId,
//                 quantity: cartItem.quantity,
//                 unitPrice: cartItem.unitPrice,
//                 totalPrice: cartItem.totalPrice,
//                 specialInstructions: cartItem.specialInstructions || null,
//                 status: 'PENDING'
//             }, { transaction });

//             orderItemsCreated.push({
//                 id: orderItem.id,
//                 productId: orderItem.productId,
//                 productTitle: product.title,
//                 quantity: orderItem.quantity,
//                 unitPrice: orderItem.unitPrice,
//                 totalPrice: orderItem.totalPrice,
//                 specialInstructions: orderItem.specialInstructions
//             });
//         }

//         console.log('OrderItems created:', orderItemsCreated.length);

//         // ອັບເດດສະຖານະກະຕ່າເປັນ 'ORDERED'
//         await Cart.update(
//             { status: 'ORDERED' },
//             { 
//                 where: { 
//                     id: { [Op.in]: cartItems.map(item => item.id) } 
//                 },
//                 transaction 
//             }
//         );

//         console.log('Cart items updated to ORDERED status');

//         // ອັບເດດສະຖານະໂຕະຖ້າຈຳເປັນ
//         if (tableIdNum) {
//             await Table.update(
//                 { status: 'OCCUPIED' },
//                 { where: { id: tableIdNum }, transaction }
//             );
//             console.log('Table status updated to OCCUPIED');
//         }

//         // Commit transaction
//         await transaction.commit();
//         console.log('Transaction committed successfully');

//         // ສົ່ງຄືນຜົນລັບ
//         return res.status(201).json({
//             message: 'ສ້າງອໍເດີສໍາເລັດ',
//             data: {
//                 order: {
//                     id: customerOrder.id,
//                     orderNumber: customerOrder.orderNumber,
//                     customerId: customerOrder.customerId,
//                     tableId: customerOrder.tableId,
//                     bookingId: customerOrder.bookingId,
//                     orderDate: customerOrder.orderDate,
//                     orderTime: customerOrder.orderTime,
//                     totalAmount: customerOrder.totalAmount,
//                     notes: customerOrder.notes,
//                     employeeId: customerOrder.employeeId,
//                     status: customerOrder.status
//                 },
//                 orderItems: orderItemsCreated,
//                 customer: {
//                     id: customer.id,
//                     username: customer.username,
//                     phone: customer.phone
//                 }
//             },
//             summary: {
//                 orderId: customerOrder.id,
//                 orderNumber: customerOrder.orderNumber,
//                 totalAmount: totalAmount.toFixed(2),
//                 itemCount: cartItems.length,
//                 status: 'PENDING'
//             }
//         });

//     } catch (error) {
//         if (transaction) {
//             await transaction.rollback();
//         }
//         console.error('Error during checkout:', error);
        
//         return res.status(500).json({ 
//             message: 'ເກີດຂໍ້ຜິດພາດໃນການສ້າງອໍເດີ',
//             error: error.message 
//         });
//     }
// };

// ==========================================
// LEGACY FUNCTIONS (ເພື່ອຮອງຮັບ API ເກົ່າ)
// ==========================================

// ຟັງຊັນເກົ່າ - ໃຊ້ addToCart ແທນ
exports.addCard = exports.addToCart;

// ຟັງຊັນເກົ່າ - ໃຊ້ getCustomerCart ແທນ
exports.selectAll = async (req, res) => {
    try {
        // ດຶງຂໍ້ມູນ cart ທັງໝົດ (ສໍາລັບ admin)
        const allCartItems = await Cart.findAll({
            order: [['createdAt', 'DESC']],
            limit: 100 // ຈໍາກັດຈໍານວນເພື່ອປົກປ້ອງ performance
        });

        return res.status(200).json({
            message: "ຂໍ້ມູນທັງໝົດໃນຕາຕະລາງ cart", 
            data: allCartItems,
            count: allCartItems.length
        });
    } catch (error) {
        console.error('Error getting all cart data:', error);
        return res.status(500).json({ 
            message: 'ເກີດຂໍ້ຜິດພາດໃນການດຶງຂໍ້ມູນ',
            error: error.message 
        });
    }
};