// routes/inventory.routes.js
const inventoryController = require('../controllers/inventory.controller');

module.exports = (app) => {
    app.get('/inventory', inventoryController.getAll);
    app.get('/inventory/:id', inventoryController.getById);
    app.put('/inventory/:id', inventoryController.update);
    app.post('/inventory/:id/adjust', inventoryController.adjustStock);
    
    // Inventory reports
    app.get('/inventory/reports/low-stock', inventoryController.getLowStockItems);
    app.get('/inventory/reports/summary', inventoryController.getInventorySummary);
};