// Add these routes to your existing booking.routes.js

const bookingController = require('../controllers/booking.controller');

module.exports = (app) => {
    // Existing routes
    app.post('/bookings', bookingController.create);
    app.get('/bookings', bookingController.getAll);
    app.get('/bookings/:id', bookingController.getById);
    app.put('/bookings/:id', bookingController.update);
    app.patch('/bookings/:id/status', bookingController.updateStatus);
    app.delete('/bookings/:id', bookingController.delete);
    
    // Existing helper routes
    app.get('/bookings/date/:date', bookingController.getBookingsByDate);
    app.get('/bookings/tables/available', bookingController.getAvailableTables);
    
    // New statistics routes
    app.get('/bookings/stats/today-count', bookingController.getTodayBookingCount);
    app.get('/bookings/stats/monthly', bookingController.getMonthlyBookings);
    app.get('/bookings/stats/recent', bookingController.getRecentBookings);
    app.get('/bookings/stats/dashboard', bookingController.getDashboardStats);
};