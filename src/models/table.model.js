const { DataTypes } = require('sequelize');
const sequelize = require('../configs/database');

const Table = sequelize.define('table', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    tableNumber: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true
    },
    title: {
        type: DataTypes.STRING,
        allowNull: true
    },
    qrCodeLink: {
        type: DataTypes.STRING,
        allowNull: true
    },
    capacity: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    location: {
        type: DataTypes.ENUM('INDOOR', 'OUTDOOR', 'TERRACE', 'VIP'),
        defaultValue: 'INDOOR'
    },
    floorLevel: {
        type: DataTypes.INTEGER,
        defaultValue: 1
    },
    status: {
        type: DataTypes.ENUM('AVAILABLE', 'OCCUPIED', 'RESERVED', 'MAINTENANCE'),
        defaultValue: 'AVAILABLE'
    }
}, {
    timestamps: false,
    sequelize
});

module.exports = Table;