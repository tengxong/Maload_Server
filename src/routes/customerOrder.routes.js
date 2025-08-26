const customerOrderController = require('../controllers/customerOrder.controller');

module.exports = (app) => {
    // Basic CRUD operations
    app.post('/customer-orders', customerOrderController.create);
    app.get('/customer-orders', customerOrderController.getAll);
    app.get('/customer-orders-admin', customerOrderController.getAllAdmin);
    app.get('/customer-orders/:id', customerOrderController.getById);
    app.put('/customer-orders/:id', customerOrderController.update);
    app.patch('/customer-orders/:id/status', customerOrderController.updateStatus);
    app.delete('/customer-orders/:id', customerOrderController.delete);
    
    // Order items management
    app.post('/customer-orders/:orderId/items', customerOrderController.addOrderItem);
    app.put('/customer-orders/:orderId/items/:itemId', customerOrderController.updateOrderItem);
    app.delete('/customer-orders/:orderId/items/:itemId', customerOrderController.removeOrderItem);
    
    // Frontend display routes
    // Get formatted orders for data table display with search
    app.get('/customer-orders-display', customerOrderController.getOrdersForDisplay);
    
    // Get orders summary for dashboard
    app.get('/customer-orders-summary', customerOrderController.getOrdersSummary);
    
    // Get recent orders for dashboard
    app.get('/customer-orders-recent', customerOrderController.getRecentOrders);
};