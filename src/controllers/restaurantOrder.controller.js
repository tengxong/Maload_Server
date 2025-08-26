// controllers/restaurantOrder.controller.js
const RestaurantOrder = require('../models/restaurantOrder.model');
const RestaurantOrderItems = require('../models/restaurantOrderItems.model');
const Product = require('../models/product.model');
const Supplier = require('../models/supplier.model');
const Employee = require('../models/employee.model');
const Inventory = require('../models/inventory.model');
const { Op } = require("sequelize");
const sequelize = require('../configs/database')

const generateRestaurantOrderNumber = () => {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substr(2, 5);
    return `PO${timestamp}${random}`.toUpperCase();
};

exports.create = async (req, res) => {
    try {
        const { supplierId, employeeId, expectedDeliveryDate, notes, orderItems } = req.body;
        
        const order = await RestaurantOrder.create({
            orderNumber: generateRestaurantOrderNumber(),
            supplierId,
            employeeId,
            orderDate: new Date().toISOString().split('T')[0],
            expectedDeliveryDate,
            notes
        });

        let totalAmount = 0;
        
        if (orderItems && orderItems.length > 0) {
            for (const item of orderItems) {
                const totalPrice = item.unitPrice * item.quantityOrdered;
                totalAmount += totalPrice;
                
                await RestaurantOrderItems.create({
                    restaurantOrderId: order.id,
                    productId: item.productId,
                    quantityOrdered: item.quantityOrdered,
                    unitPrice: item.unitPrice,
                    totalPrice: totalPrice,
                    expiryDate: item.expiryDate
                });
            }
        }

        await order.update({ totalAmount });

        const orderWithDetails = await RestaurantOrder.findByPk(order.id, {
            include: [
                { association: 'supplier', attributes: ['id', 'companyName', 'contactPerson'] },
                { association: 'employee', attributes: ['id', 'username'] },
                { 
                    association: 'restaurantOrderItems',
                    include: [{ association: 'product', attributes: ['id', 'title', 'unit'] }]
                }
            ]
        });

        return res.status(201).json(orderWithDetails);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.getAll = async (req, res) => {
    try {
        const { status, supplierId, orderDate, page = 1, limit = 10 } = req.query;
        const offset = (page - 1) * limit;
        
        const whereCondition = {};
        if (status) whereCondition.status = status;
        if (supplierId) whereCondition.supplierId = supplierId;
        if (orderDate) whereCondition.orderDate = orderDate;
        
        const orders = await RestaurantOrder.findAndCountAll({
            where: whereCondition,
            include: [
                { 
                    association: 'supplier', 
                    attributes: ['id', 'companyName', 'avatar'] 
                },
                { 
                    association: 'employee', 
                    attributes: ['id', 'username'] 
                },
                { 
                    association: 'restaurantOrderItems',
                    include: [{
                        association: 'product', 
                        attributes: ['id', 'image'] 
                    }] 
                }
            ],
            limit: parseInt(limit),
            offset: parseInt(offset),
            order: [['createdAt', 'DESC']]
        });

        // Transform the data to flatten product info
        const transformedOrders = orders.rows.map(order => {
            const orderData = order.toJSON();
            
            if (orderData.restaurantOrderItems) {
                orderData.restaurantOrderItems = orderData.restaurantOrderItems.map(item => {
                    const { product, ...itemData } = item;
                    return {
                        ...itemData,
                        image: product?.image || null
                    };
                });
            }
            
            return orderData;
        });

        return res.status(200).json({
            orders: transformedOrders,
            totalCount: orders.count,
            currentPage: parseInt(page),
            totalPages: Math.ceil(orders.count / limit)
        });
    } catch (error) {
        console.error('Error fetching orders:', error);
        return res.status(500).json({ message: error.message });
    }
};

exports.getById = async (req, res) => {
    try {
        const { id } = req.params;
        
        const order = await RestaurantOrder.findByPk(id, {
            include: [
                { association: 'supplier' },
                { association: 'employee', attributes: { exclude: ['password'] } },
                { 
                    association: 'restaurantOrderItems',
                    include: [{ association: 'product' }]
                }
            ]
        });
        
        if (!order) {
            return res.status(404).json({ message: 'Restaurant order not found' });
        }

        return res.status(200).json(order);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.update = async (req, res) => {
    try {
        const { id } = req.params;
        const { expectedDeliveryDate, notes } = req.body;
        
        const order = await RestaurantOrder.findByPk(id);
        if (!order) {
            return res.status(404).json({ message: 'Restaurant order not found' });
        }

        await order.update({ expectedDeliveryDate, notes });
        return res.status(200).json(order);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.updateStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        
        const order = await RestaurantOrder.findByPk(id);
        if (!order) {
            return res.status(404).json({ message: 'Restaurant order not found' });
        }

        await order.update({ status });
        return res.status(200).json({ message: 'Restaurant order status updated successfully' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.addOrderItem = async (req, res) => {
    try {
        const { orderId } = req.params;
        const { productId, quantityOrdered, unitPrice, expiryDate } = req.body;
        
        const order = await RestaurantOrder.findByPk(orderId);
        if (!order) {
            return res.status(404).json({ message: 'Restaurant order not found' });
        }

        const totalPrice = parseFloat(unitPrice) * parseInt(quantityOrdered);
        
        const orderItem = await RestaurantOrderItems.create({
            restaurantOrderId: orderId,
            productId,
            quantityOrdered,
            unitPrice,
            totalPrice,
            expiryDate
        });

        // Fix: Convert to number before adding
        const currentTotal = parseFloat(order.totalAmount) || 0;
        const newTotalAmount = currentTotal + totalPrice;
        await order.update({ totalAmount: newTotalAmount });

        return res.status(201).json(orderItem);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.updateOrderItem = async (req, res) => {
    try {
        const { orderId, itemId } = req.params;
        const { quantityOrdered, unitPrice, expiryDate } = req.body;
        
        const orderItem = await RestaurantOrderItems.findOne({
            where: { id: itemId, restaurantOrderId: orderId }
        });
        
        if (!orderItem) {
            return res.status(404).json({ message: 'Restaurant order item not found' });
        }

        const oldTotalPrice = orderItem.totalPrice;
        const newTotalPrice = unitPrice * quantityOrdered;
        
        await orderItem.update({
            quantityOrdered,
            unitPrice,
            totalPrice: newTotalPrice,
            expiryDate
        });

        // Update order total amount
        const order = await RestaurantOrder.findByPk(orderId);
        const newOrderTotal = order.totalAmount - oldTotalPrice + newTotalPrice;
        await order.update({ totalAmount: newOrderTotal });

        return res.status(200).json(orderItem);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

exports.removeOrderItem = async (req, res) => {
    try {
        const { orderId, itemId } = req.params;
        
        const orderItem = await RestaurantOrderItems.findOne({
            where: { id: itemId, restaurantOrderId: orderId }
        });
        
        if (!orderItem) {
            return res.status(404).json({ message: 'Restaurant order item not found' });
        }

        const removedPrice = orderItem.totalPrice;
        await orderItem.destroy();

        // Update order total amount
        const order = await RestaurantOrder.findByPk(orderId);
        const newTotalAmount = order.totalAmount - removedPrice;
        await order.update({ totalAmount: newTotalAmount });

        return res.status(200).json({ message: 'Restaurant order item removed successfully' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

// exports.receiveDelivery = async (req, res) => {
//     try {
//         const { id } = req.params;
//         const { receivedItems, updatedBy } = req.body; // Array of {itemId, quantityReceived} + updatedBy
        
//         const order = await RestaurantOrder.findByPk(id, {
//             include: [{ association: 'restaurantOrderItems' }]
//         });
        
//         if (!order) {
//             return res.status(404).json({ message: 'Restaurant order not found' });
//         }

//         // Update received quantities and inventory
//         for (const received of receivedItems) {
//             const orderItem = await RestaurantOrderItems.findByPk(received.itemId);
//             if (orderItem && received.quantityReceived > 0) {
//                 // Update order item with received quantity
//                 await orderItem.update({ quantityReceived: received.quantityReceived });
                
//                 // Update inventory with Latest Cost Method
//                 const inventory = await Inventory.findOne({ where: { productId: orderItem.productId } });
//                 if (inventory) {
//                     // Method 2: Latest Cost - ໃຊ້ລາຄາຈາກການສັ່ງຊື້ຫຼ້າສຸດ
//                     const newStock = inventory.currentStock + received.quantityReceived;
//                     const latestCostPrice = orderItem.unitPrice; // ລາຄາຈາກການສັ່ງຊື້ຫຼ້າສຸດ
                    
//                     await inventory.update({ 
//                         currentStock: newStock,
//                         costPrice: latestCostPrice, // ອັບເດດເປັນລາຄາຫຼ້າສຸດ
//                         lastUpdated: new Date(),
//                         updatedBy: updatedBy || order.employeeId // ພະນັກງານທີ່ອັບເດດ
//                     });

//                     console.log(`Product ID ${orderItem.productId}: Updated inventory`);
//                     console.log(`- Previous stock: ${inventory.currentStock}`);
//                     console.log(`- Added quantity: ${received.quantityReceived}`);
//                     console.log(`- New stock: ${newStock}`);
//                     console.log(`- Previous cost price: ${inventory.costPrice}`);
//                     console.log(`- New cost price (Latest): ${latestCostPrice}`);
//                 } else {
//                     // ຖ້າຍັງບໍ່ມີໃນ inventory, ສ້າງໃໝ່
//                     await Inventory.create({
//                         productId: orderItem.productId,
//                         currentStock: received.quantityReceived,
//                         costPrice: orderItem.unitPrice, // ໃຊ້ລາຄາຈາກການສັ່ງຊື້
//                         minimumStock: 10, // ຄ່າ default
//                         maximumStock: 1000, // ຄ່າ default
//                         lastUpdated: new Date(),
//                         updatedBy: updatedBy || order.employeeId
//                     });

//                     console.log(`Product ID ${orderItem.productId}: Created new inventory record`);
//                     console.log(`- Initial stock: ${received.quantityReceived}`);
//                     console.log(`- Cost price: ${orderItem.unitPrice}`);
//                 }
//             }
//         }

//         // Update order status and received date
//         await order.update({ 
//             receivedDate: new Date().toISOString().split('T')[0],
//             status: 'DELIVERED' // หรือ 'DELIVERED' ตามที่ใช้ในระบบ
//         });

//         // Get updated order with details for response
//         const updatedOrder = await RestaurantOrder.findByPk(id, {
//             include: [
//                 { association: 'supplier', attributes: ['id', 'companyName'] },
//                 { association: 'employee', attributes: ['id', 'username'] },
//                 { 
//                     association: 'restaurantOrderItems',
//                     include: [{ association: 'product', attributes: ['id', 'title', 'unit'] }]
//                 }
//             ]
//         });

//         return res.status(200).json({ 
//             message: 'Delivery received successfully - Latest Cost Method applied',
//             order: updatedOrder
//         });
//     } catch (error) {
//         console.error('Error in receiveDelivery:', error);
//         return res.status(500).json({ message: error.message });
//     }
// };
exports.receiveDelivery = async (req, res) => {
    // Start database transaction for data consistency
    const transaction = await sequelize.transaction();
    
    try {
        const { id } = req.params;
        const { receivedItems, updatedBy } = req.body; // Array of {itemId, quantityReceived} + updatedBy
        
        const order = await RestaurantOrder.findByPk(id, {
            include: [{ association: 'restaurantOrderItems' }],
            transaction
        });
        
        if (!order) {
            await transaction.rollback();
            return res.status(404).json({ message: 'Restaurant order not found' });
        }

        // Validate receivedItems
        if (!receivedItems || receivedItems.length === 0) {
            await transaction.rollback();
            return res.status(400).json({ message: 'No items to receive' });
        }

        const updateSummary = [];

        // Update received quantities, product table, and inventory
        for (const received of receivedItems) {
            const orderItem = await RestaurantOrderItems.findByPk(received.itemId, { transaction });
            
            if (!orderItem) {
                await transaction.rollback();
                return res.status(404).json({ message: `Order item ${received.itemId} not found` });
            }

            if (received.quantityReceived <= 0) {
                await transaction.rollback();
                return res.status(400).json({ message: 'Quantity received must be greater than 0' });
            }

            if (received.quantityReceived > orderItem.quantityOrdered) {
                await transaction.rollback();
                return res.status(400).json({ 
                    message: `Quantity received (${received.quantityReceived}) cannot exceed quantity ordered (${orderItem.quantityOrdered})` 
                });
            }

            // Update order item with received quantity
            await orderItem.update({ 
                quantityReceived: received.quantityReceived 
            }, { transaction });

            // 🔥 Step 1: Update PRODUCT table quantity
            const product = await Product.findByPk(orderItem.productId, { transaction });
            if (!product) {
                await transaction.rollback();
                return res.status(404).json({ message: `Product ${orderItem.productId} not found` });
            }

            const oldProductQuantity = product.quantity || 0;
            const newProductQuantity = oldProductQuantity + received.quantityReceived;
            
            // Update product quantity and status
            const productStatus = newProductQuantity > 0 ? 'ACTIVE' : product.status;
            
            await product.update({ 
                quantity: newProductQuantity,
                status: productStatus,
                updatedAt: new Date()
            }, { transaction });

            console.log(`🔄 Product ID ${orderItem.productId}: Updated product table`);
            console.log(`   - Previous product quantity: ${oldProductQuantity}`);
            console.log(`   - Added quantity: ${received.quantityReceived}`);
            console.log(`   - New product quantity: ${newProductQuantity}`);
            console.log(`   - Product status: ${productStatus}`);

            // 🔥 Step 2: Update INVENTORY table with Latest Cost Method
            let inventory = await Inventory.findOne({ 
                where: { productId: orderItem.productId },
                transaction 
            });

            const latestCostPrice = orderItem.unitPrice;
            let oldInventoryStock = 0;
            let newInventoryStock = received.quantityReceived;

            if (inventory) {
                // Update existing inventory
                oldInventoryStock = inventory.currentStock || 0;
                newInventoryStock = oldInventoryStock + received.quantityReceived;
                
                await inventory.update({ 
                    currentStock: newInventoryStock,
                    costPrice: latestCostPrice, // Latest Cost Method
                    lastUpdated: new Date(),
                    updatedBy: updatedBy || order.employeeId
                }, { transaction });

                console.log(`🔄 Product ID ${orderItem.productId}: Updated inventory`);
                console.log(`   - Previous inventory stock: ${oldInventoryStock}`);
                console.log(`   - Added quantity: ${received.quantityReceived}`);
                console.log(`   - New inventory stock: ${newInventoryStock}`);
                console.log(`   - Previous cost price: ${inventory.costPrice}`);
                console.log(`   - New cost price (Latest): ${latestCostPrice}`);
            } else {
                // Create new inventory record
                inventory = await Inventory.create({
                    productId: orderItem.productId,
                    currentStock: received.quantityReceived,
                    costPrice: latestCostPrice,
                    minimumStock: 10, // Default value
                    maximumStock: 1000, // Default value
                    lastUpdated: new Date(),
                    updatedBy: updatedBy || order.employeeId
                }, { transaction });

                console.log(`🆕 Product ID ${orderItem.productId}: Created new inventory record`);
                console.log(`   - Initial stock: ${received.quantityReceived}`);
                console.log(`   - Cost price: ${latestCostPrice}`);
            }

            // Add to summary
            updateSummary.push({
                productId: orderItem.productId,
                productName: product.title,
                quantityReceived: received.quantityReceived,
                productQuantity: {
                    before: oldProductQuantity,
                    after: newProductQuantity
                },
                inventoryStock: {
                    before: oldInventoryStock,
                    after: newInventoryStock
                },
                costPrice: {
                    before: inventory.costPrice !== latestCostPrice ? inventory.costPrice : latestCostPrice,
                    after: latestCostPrice,
                    method: 'Latest Cost'
                }
            });
        }

        // Update order status and received date
        await order.update({ 
            receivedDate: new Date().toISOString().split('T')[0],
            status: 'DELIVERED'
        }, { transaction });

        // Commit transaction if everything successful
        await transaction.commit();

        console.log(`✅ Order ${order.orderNumber} delivery received successfully`);
        console.log(`   - Total items received: ${receivedItems.length}`);
        console.log(`   - Both PRODUCT and INVENTORY tables updated`);
        console.log(`   - Latest Cost Method applied`);

        // Get updated order with details for response (outside transaction)
        const updatedOrder = await RestaurantOrder.findByPk(id, {
            include: [
                { association: 'supplier', attributes: ['id', 'companyName'] },
                { association: 'employee', attributes: ['id', 'username'] },
                { 
                    association: 'restaurantOrderItems',
                    include: [{ association: 'product', attributes: ['id', 'title', 'unit', 'quantity', 'status'] }]
                }
            ]
        });

        return res.status(200).json({ 
            message: 'Delivery received successfully - Both PRODUCT and INVENTORY updated with Latest Cost Method',
            order: updatedOrder,
            summary: {
                totalItemsReceived: receivedItems.length,
                method: 'Latest Cost Method',
                updatedTables: ['PRODUCT.quantity', 'INVENTORY.currentStock', 'INVENTORY.costPrice'],
                details: updateSummary
            }
        });

    } catch (error) {
        // Rollback transaction on error
        await transaction.rollback();
        console.error('❌ Error in receiveDelivery:', error);
        return res.status(500).json({ 
            message: 'Failed to receive delivery: ' + error.message,
            error: process.env.NODE_ENV === 'development' ? error.stack : undefined
        });
    }
};
exports.delete = async (req, res) => {
    try {
        const { id } = req.params;
        
        const order = await RestaurantOrder.findByPk(id);
        if (!order) {
            return res.status(404).json({ message: 'Restaurant order not found' });
        }

        await order.destroy();
        return res.status(200).json({ message: 'Restaurant order deleted successfully' });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};