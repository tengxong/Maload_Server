const { DataTypes } = require('sequelize');
const sequelize = require('../configs/database');

const Product = sequelize.define('product', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    title: {
        type: DataTypes.STRING,
        allowNull: false
    },
    image: {
        type: DataTypes.STRING,
        allowNull: true
    },
    price: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: true
    },
    quantity: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    unit: {
        type: DataTypes.ENUM('PIECE', 'KG', 'GRAM', 'LITER', 'ML', 'PORTION'),
        defaultValue: 'PIECE'
    },
    // unit: {
    //     type: DataTypes.ENUM('ຊິ້ນ', 'ກິໂລກຣາມ', 'ກຣາມ', 'ລິດ', 'ມິລລິລິດ', 'ສ່ວນ'),
    //     defaultValue: 'ຊິ້ນ'
    // }
    productTypeId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'productTypes',
            key: 'id'
        }
    },
    description: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    cookingTime: {
        type: DataTypes.INTEGER,
        allowNull: true,
        comment: 'Cooking time in minutes'
    },
    status: {
        type: DataTypes.ENUM('ACTIVE', 'INACTIVE', 'OUT_OF_STOCK'),
        defaultValue: 'ACTIVE'
    }
}, {
    timestamps: true,
    sequelize
});

module.exports = Product;