const { DataTypes } = require('sequelize');
const sequelize = require('../configs/database');

const RestaurantOrder = sequelize.define('restaurantOrder', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    orderNumber: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true
    },
    supplierId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'suppliers',
            key: 'id'
        }
    },
    employeeId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'employees',
            key: 'id'
        }
    },
    orderDate: {
        type: DataTypes.DATEONLY,
        allowNull: false
    },
    expectedDeliveryDate: {
        type: DataTypes.DATEONLY,
        allowNull: true
    },
    receivedDate: {
        type: DataTypes.DATEONLY,
        allowNull: true
    },
    totalAmount: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0
    },
    notes: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    status: {
        type: DataTypes.ENUM('PENDING', 'CONFIRMED', 'SHIPPED', 'DELIVERED', 'COMPLETED', 'CANCELLED'),
        defaultValue: 'PENDING'
    }
}, {
    timestamps: true,
    sequelize
});

module.exports = RestaurantOrder;