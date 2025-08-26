// routes/report.routes.js
const reportController = require('../controllers/report.controller');

module.exports = (app) => {
    // ລາຍງານສະຫຼຸບທາງການເງິນ
    app.get('/reports/financial-summary', reportController.getFinancialSummary);
    
    // ລາຍງານລາຍຮັບແຍກຕາມເດືອນ
    app.get('/reports/monthly-revenue', reportController.getMonthlyRevenue);
    
    // ລາຍງານລາຍຈ່າຍແຍກຕາມເດືອນ
    app.get('/reports/monthly-expenses', reportController.getMonthlyExpenses);
    
    // ລາຍງານກຳໄລແຍກຕາມເດືອນ
    app.get('/reports/monthly-profit', reportController.getMonthlyProfit);
    
    // ລາຍງານສິນຄ້າຂາຍດີທີ່ສຸດ
    app.get('/reports/top-selling-items', reportController.getTopSellingItems);
    
    // ລາຍງານການຊື້ຈາກຜູ້ສະໜອງ
    app.get('/reports/supplier-expenses', reportController.getSupplierExpenses);
    
    // ລາຍງານວິທີການຊໍາລະເງິນ
    app.get('/reports/payment-methods', reportController.getPaymentMethodReport);
    
    // **ເພີ່ມ routes ເຫຼົ່ານີ້ສຳລັບ detailed data**
    app.get('/payments', reportController.getPaymentsList);
    app.get('/restaurant-orders', reportController.getRestaurantOrdersList);
};