const { DataTypes } = require('sequelize');
const sequelize = require('../configs/database');

const Booking = sequelize.define('booking', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    bookingNumber: {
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
    bookingDate: {
        type: DataTypes.DATEONLY,
        allowNull: false
    },
    bookingTime: {
        type: DataTypes.TIME,
        allowNull: false
    },
    endTime: {
        type: DataTypes.TIME,
        allowNull: true
    },
    partySize: {
        type: DataTypes.INTEGER,
        allowNull: false
    },
    specialRequests: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    depositAmount: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0
    },
    status: {
        type: DataTypes.ENUM('PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'),
        defaultValue: 'PENDING'
    },
    employeeId: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'employees',
            key: 'id'
        }
    }
}, {
    timestamps: true,
    sequelize
});

module.exports = Booking;