const { DataTypes } = require('sequelize');
const sequelize = require('../configs/database');

const OrderItems = sequelize.define('orderItems', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    customerOrderId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'customerOrders',
            key: 'id'
        }
    },
    productId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'products',
            key: 'id'
        }
    },
    quantity: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    unitPrice: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false
    },
    totalPrice: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false
    },
    specialInstructions: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    status: {
        type: DataTypes.ENUM('PENDING', 'PREPARING', 'READY', 'SERVED'),
        defaultValue: 'PENDING'
    }
}, {
    timestamps: false,
    sequelize
});

module.exports = OrderItems;