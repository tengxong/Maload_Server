const { DataTypes } = require('sequelize');
const sequelize = require('../configs/database');

const Cart = sequelize.define('cart', {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
        //   type: DataTypes.INTEGER,
        // primaryKey: true,
        // autoIncrement: true
    },
    customerId: {  // ປ່ຽນຈາກ user_id ເປັນ customerId ເພື່ອກົງກັບລະບົບ
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'customers',
            key: 'id'
        }
    },
    bookingId: {  // ເພີ່ມ booking ID ເພື່ອເຊື່ອມຕໍ່ກັບການຈອງ
        type: DataTypes.INTEGER,
        allowNull: true,  // ອະນຸຍາດໃຫ້ວ່າງສໍາລັບລູກຄ້າທີ່ບໍ່ໄດ້ຈອງ
        references: {
            model: 'bookings',
            key: 'id'
        }
    },
    tableId: {  // ເພີ່ມ table ID ເພື່ອຮູ້ວ່າສັ່ງໃສ່ໂຕະໃດ
        type: DataTypes.INTEGER,
        allowNull: true,
        references: {
            model: 'tables',
            key: 'id'
        }
    },
    productId: {  // ປ່ຽນຈາກ product JSON ເປັນ productId
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: 'products',
            key: 'id'
        }
    },
    quantity: {  // ຈໍານວນສິນຄ້າ
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1
    },
    unitPrice: {  // ລາຄາຕໍ່ຫົວໜ່ວຍ
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false
    },
    totalPrice: {  // ລາຄາລວມຂອງສິນຄ້ານີ້
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false
    },
    specialInstructions: {  // ຄໍາແນະນໍາພິເສດ
        type: DataTypes.TEXT,
        allowNull: true
    },
    status: {  // ສະຖານະຂອງສິນຄ້າໃນກະຕ່າ
        type: DataTypes.ENUM('ACTIVE', 'ORDERED', 'CANCELLED'),
        defaultValue: 'ACTIVE'
    }
}, {
    timestamps: true,
    sequelize
});

module.exports = Cart;