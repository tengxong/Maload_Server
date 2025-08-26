const { DataTypes } = require('sequelize');
const sequelize = require('../configs/database');

const Inventory = sequelize.define('inventory', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    productId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        unique: true,
        references: {
            model: 'products',
            key: 'id'
        }
    },
    currentStock: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    minimumStock: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    maximumStock: {
        type: DataTypes.INTEGER,
        defaultValue: 1000
    },
    costPrice: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true
    },
    lastUpdated: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW
    },
    updatedBy: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'employees',
            key: 'id'
        }
    }
}, {
    timestamps: false,
    sequelize
});

module.exports = Inventory;