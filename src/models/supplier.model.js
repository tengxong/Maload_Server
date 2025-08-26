const { DataTypes } = require('sequelize');
const sequelize = require('../configs/database');

const Supplier = sequelize.define('supplier', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    companyName: {
        type: DataTypes.STRING,
        allowNull: false
    },
    username: {
        type: DataTypes.STRING,
        allowNull: false
    },
    address: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    email: {
        type: DataTypes.STRING,
        allowNull: true,
        validate: {
            isEmail: true
        }
    },
    phone: {
        type: DataTypes.STRING,
        allowNull: false
    },
    avatar: {
        type: DataTypes.STRING,
        allowNull: true
    },
    contactPerson: {
        type: DataTypes.STRING,
        allowNull: true
    },
    contactPhone: {
        type: DataTypes.STRING,
        allowNull: true
    },
    // taxId: {
    //     type: DataTypes.STRING,
    //     allowNull: true
    // },
    paymentTerms: {
        type: DataTypes.ENUM('CASH', 'NET_7', 'NET_15', 'NET_30', 'NET_60'),
        defaultValue: 'NET_30'
    },
    status: {
        type: DataTypes.ENUM('ACTIVE', 'INACTIVE', 'BLOCKED'),
        defaultValue: 'ACTIVE'
    }
}, {
    timestamps: true,
    sequelize
});

module.exports = Supplier;