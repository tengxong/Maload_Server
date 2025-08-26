const { DataTypes } = require('sequelize');
const sequelize = require('../configs/database');

const RestaurantOrderItems = sequelize.define('restaurantOrderItems', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    restaurantOrderId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'restaurantOrders',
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
    quantityOrdered: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    quantityReceived: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    unitPrice: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false
    },
    totalPrice: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false
    },
    expiryDate: {
        type: DataTypes.DATEONLY,
        allowNull: true
    }
}, {
    timestamps: false,
    sequelize
});

module.exports = RestaurantOrderItems;