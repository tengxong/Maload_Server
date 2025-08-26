const express = require('express');
const router = express.Router();

const productRoute = require('./product.routes');
const cartRoute = require('./cart.routes');
const customerRoute = require('./customer.routes');
const employeeRoute = require('./employee.routes');
const productType = require('./productType.routes');
const table = require('./table.routes');
const booking = require('./booking.routes');
const customerOrderRoute = require('./customerOrder.routes');
const supplierRoute = require('./supplier.routes');
const restaurantOrderRoute = require('./restaurantOrder.routes');
const paymentRoute = require('./payment.routes');
const inventoryRoute = require('./inventory.routes');
const orderItemsRoute = require('./orderItems.routes');
const reportRoute = require('./report.routes'); 
const bannerRoute = require('./banner.routes');

productRoute(router);
cartRoute(router);
customerRoute(router);
employeeRoute(router);
productType(router);
table(router);
booking(router)
customerOrderRoute(router);
supplierRoute(router);
restaurantOrderRoute(router);
paymentRoute(router)
inventoryRoute(router);
orderItemsRoute(router);
reportRoute(router);
bannerRoute(router);

module.exports = router;