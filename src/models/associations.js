// models/associations.js
const Customer = require('./customer.model');
const Employee = require('./employee.model');
const ProductType = require('./productType.model');
const Product = require('./product.model');
const Table = require('./table.model');
const Booking = require('./booking.model');
const CustomerOrder = require('./customerOrder.model');
const OrderItems = require('./orderItems.model');
const Supplier = require('./supplier.model');
const RestaurantOrder = require('./restaurantOrder.model');
const RestaurantOrderItems = require('./restaurantOrderItems.model');
const Payment = require('./payment.model');
const Inventory = require('./inventory.model');
const Cart = require('./cart.model');

// ເພີ່ມໃສ່ associations.js
Cart.belongsTo(Customer, { foreignKey: 'customerId', as: 'customer' });
Cart.belongsTo(Booking, { foreignKey: 'bookingId', as: 'booking' });
Cart.belongsTo(Table, { foreignKey: 'tableId', as: 'table' });
Cart.belongsTo(Product, { foreignKey: 'productId', as: 'product' });

Customer.hasMany(Cart, { foreignKey: 'customerId', as: 'cartItems' });
Booking.hasMany(Cart, { foreignKey: 'bookingId', as: 'cartItems' });
Table.hasMany(Cart, { foreignKey: 'tableId', as: 'cartItems' });
Product.hasMany(Cart, { foreignKey: 'productId', as: 'cartItems' });

// Customer associations
Customer.hasMany(Booking, { foreignKey: 'customerId', as: 'bookings' });
Customer.hasMany(CustomerOrder, { foreignKey: 'customerId', as: 'orders' });
Customer.hasMany(Payment, { foreignKey: 'customerId', as: 'payments' });

// Employee associations
Employee.hasMany(Booking, { foreignKey: 'employeeId', as: 'bookings' });
Employee.hasMany(CustomerOrder, { foreignKey: 'employeeId', as: 'customerOrders' });
Employee.hasMany(Payment, { foreignKey: 'employeeId', as: 'payments' });
Employee.hasMany(RestaurantOrder, { foreignKey: 'employeeId', as: 'restaurantOrders' });
Employee.hasMany(Inventory, { foreignKey: 'updatedBy', as: 'inventoryUpdates' });

// ProductType associations
ProductType.hasMany(Product, { foreignKey: 'productTypeId', as: 'products' });

// Product associations
Product.belongsTo(ProductType, { foreignKey: 'productTypeId', as: 'productType' });
Product.belongsTo(OrderItems, { foreignKey: 'productId', as: 'orderItems' });
Product.hasMany(RestaurantOrderItems, { foreignKey: 'productId', as: 'restaurantOrderItems' });
Product.hasOne(Inventory, { foreignKey: 'productId', as: 'inventory' });

// Table associations
Table.hasMany(Booking, { foreignKey: 'tableId', as: 'bookings' });
Table.hasMany(CustomerOrder, { foreignKey: 'tableId', as: 'orders' });

// Booking associations
Booking.belongsTo(Customer, { foreignKey: 'customerId', as: 'customer' });
Booking.belongsTo(Table, { foreignKey: 'tableId', as: 'table' });
Booking.belongsTo(Employee, { foreignKey: 'employeeId', as: 'employee' });
Booking.hasOne(CustomerOrder, { foreignKey: 'bookingId', as: 'order' });

// CustomerOrder associations
CustomerOrder.belongsTo(Customer, { foreignKey: 'customerId', as: 'customer' });
CustomerOrder.belongsTo(Table, { foreignKey: 'tableId', as: 'table' });
CustomerOrder.belongsTo(Booking, { foreignKey: 'bookingId', as: 'booking' });
CustomerOrder.belongsTo(Employee, { foreignKey: 'employeeId', as: 'employee' });
CustomerOrder.hasMany(OrderItems, { foreignKey: 'customerOrderId', as: 'orderItems' });
CustomerOrder.hasMany(Payment, { foreignKey: 'customerOrderId', as: 'payments' });

// OrderItems associations
OrderItems.belongsTo(CustomerOrder, { foreignKey: 'customerOrderId', as: 'customerOrder' });
OrderItems.belongsTo(Product, { foreignKey: 'productId', as: 'product' });

// Supplier associations
Supplier.hasMany(RestaurantOrder, { foreignKey: 'supplierId', as: 'restaurantOrders' });

// RestaurantOrder associations
RestaurantOrder.belongsTo(Supplier, { foreignKey: 'supplierId', as: 'supplier' });
RestaurantOrder.belongsTo(Employee, { foreignKey: 'employeeId', as: 'employee' });
RestaurantOrder.hasMany(RestaurantOrderItems, { foreignKey: 'restaurantOrderId', as: 'restaurantOrderItems' });

// RestaurantOrderItems associations
RestaurantOrderItems.belongsTo(RestaurantOrder, { foreignKey: 'restaurantOrderId', as: 'restaurantOrder' });
RestaurantOrderItems.belongsTo(Product, { foreignKey: 'productId', as: 'product' });

// Payment associations
Payment.belongsTo(Customer, { foreignKey: 'customerId', as: 'customer' });
Payment.belongsTo(CustomerOrder, { foreignKey: 'customerOrderId', as: 'customerOrder' });
Payment.belongsTo(Employee, { foreignKey: 'employeeId', as: 'employee' });

// Inventory associations
Inventory.belongsTo(Product, { foreignKey: 'productId', as: 'product' });
Inventory.belongsTo(Employee, { foreignKey: 'updatedBy', as: 'updatedByEmployee' });

module.exports = {
    Customer,
    Employee,
    ProductType,
    Product,
    Table,
    Booking,
    CustomerOrder,
    OrderItems,
    Supplier,
    RestaurantOrder,
    RestaurantOrderItems,
    Payment,
    Inventory
};