// routes/restaurantOrder.routes.js
const restaurantOrderController = require('../controllers/restaurantOrder.controller');

module.exports = (app) => {
    app.post('/restaurant-orders', restaurantOrderController.create);
    app.get('/restaurant-orders', restaurantOrderController.getAll);
    app.get('/restaurant-orders/:id', restaurantOrderController.getById);
    app.put('/restaurant-orders/:id', restaurantOrderController.update);
    app.patch('/restaurant-orders/:id/status', restaurantOrderController.updateStatus);
    app.delete('/restaurant-orders/:id', restaurantOrderController.delete);
    
    // Restaurant order items management
    app.post('/restaurant-orders/:orderId/items', restaurantOrderController.addOrderItem);
    app.put('/restaurant-orders/:orderId/items/:itemId', restaurantOrderController.updateOrderItem);
    app.delete('/restaurant-orders/:orderId/items/:itemId', restaurantOrderController.removeOrderItem);
    
    // Receive delivery
    app.post('/restaurant-orders/:id/receive', restaurantOrderController.receiveDelivery);
};