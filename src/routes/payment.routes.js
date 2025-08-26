// routes/payment.routes.js
const paymentController = require('../controllers/payment.controller');

module.exports = (app) => {
    // UI-specific endpoints for payment processing page
    app.get('/api/payments/pending-orders', paymentController.getPendingOrders);
    app.get('/api/payments/order-details/:id', paymentController.getOrderDetails);
    app.get('/api/payments/active-cashiers', paymentController.getActiveCashiers);
    app.get('/api/payments/payment-methods', paymentController.getPaymentMethods);
    app.post('/api/payments/validate', paymentController.validatePayment);
    app.get('/api/payments/summary', paymentController.getPaymentSummary);
    
    // Main payment processing
    app.post('/api/payments', paymentController.create);
    app.get('/api/payments', paymentController.getAll);
    app.get('/api/payments/:id', paymentController.getById);
    app.patch('/api/payments/:id/status', paymentController.updateStatus);
    app.post('/api/payments/:id/refund', paymentController.refund);
    
    // Payment reports
    app.get('/api/payments/reports/daily', paymentController.getDailyReport);
    app.get('/api/payments/reports/monthly', paymentController.getMonthlyReport);
};