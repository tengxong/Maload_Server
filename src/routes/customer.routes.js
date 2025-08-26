const controller = require('../controllers/customer.controller');
const upload = require('../controllers/upload.image.controller');

module.exports = (app) => {
    // Customer authentication
    app.post('/customer-signup', upload.single('avatar'), controller.create);
    app.post('/customer-signin', controller.login);
    app.post('/reset-password', controller.resetPassword);
        
    // Customer CRUD operations
    app.get('/customers', controller.getAll);
    app.get('/customers/:id', controller.getById);
    app.put('/customers/:id', upload.single('avatar'), controller.update);
    app.patch('/customers/:id/status', controller.updateStatus);
    app.delete('/customers/:id', controller.delete);
};