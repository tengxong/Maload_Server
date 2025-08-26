const { DataTypes } = require('sequelize');
const sequelize = require('../configs/database');

const CustomerOrder = sequelize.define('customerOrder', {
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
    customerId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'customers',
            key: 'id'
        }
    },
    tableId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'tables',
            key: 'id'
        }
    },
    bookingId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'bookings',
            key: 'id'
        }
    },
    orderDate: {
        type: DataTypes.DATEONLY,
        allowNull: false
    },
    orderTime: {
        type: DataTypes.TIME,
        allowNull: false
    },
    totalAmount: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0
    },
    notes: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    employeeId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'employees',
            key: 'id'
        }
    },
    status: {
        type: DataTypes.ENUM('PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED', 'COMPLETED', 'CANCELLED'),
        defaultValue: 'PENDING'
    }
}, {
    timestamps: true,
    sequelize
});

module.exports = CustomerOrder;