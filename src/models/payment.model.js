const { DataTypes } = require('sequelize');
const sequelize = require('../configs/database');

const Payment = sequelize.define('payment', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    paymentNumber: {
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
    customerOrderId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'customerOrders',
            key: 'id'
        }
    },
    amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false
    },
    tipAmount: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0
    },
    totalAmount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false
    },
    paymentMethod: {
        type: DataTypes.ENUM('CASH', 'CARD', 'BANK_TRANSFER', 'MOBILE_PAYMENT', 'QR_CODE'),
        allowNull: false
    },
    paymentDate: {
        type: DataTypes.DATEONLY,
        allowNull: false
    },
    paymentTime: {
        type: DataTypes.TIME,
        allowNull: false
    },
    transactionId: {
        type: DataTypes.STRING,
        allowNull: true
    },
    receiptNumber: {
        type: DataTypes.STRING,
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
        type: DataTypes.ENUM('PENDING', 'COMPLETED', 'FAILED', 'REFUNDED'),
        defaultValue: 'PENDING'
    }
}, {
    timestamps: true,
    sequelize
});

module.exports = Payment;