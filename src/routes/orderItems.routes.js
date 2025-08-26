const orderItemsController = require('../controllers/orderItems.controller');

const orderItemsRoute = (router) => {

    // Basic CRUD routes
    router.post('/orderitems', orderItemsController.create);
    router.get('/orderitems', orderItemsController.getAll);
  
    router.put('/orderitems/:id', orderItemsController.update);
    router.delete('/orderitems/:id', orderItemsController.delete);

    // Status management routes
    router.patch('/orderitems/:id/status', orderItemsController.updateStatus);
    router.patch('/orderitems/status/bulk', orderItemsController.updateMultipleStatus);

    // Special query routes
    router.get('/orderitems/order/:orderId', orderItemsController.getByOrderId);
    router.get('/orderitems/status/:status', orderItemsController.getByStatus);
    
    // Dashboard analytics routes
    router.get('/orderitems/analytics/bestselling', orderItemsController.getBestSellingProducts);
    
    // NEW: Simple popular dishes endpoint for Vue component
    router.get('/orderitems/popular-dishes', orderItemsController.getPopularDishes);
      router.get('/orderitems/:id', orderItemsController.getById);
};

module.exports = orderItemsRoute;