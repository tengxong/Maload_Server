const employeeController = require('../controllers/employee.controller');
const upload = require('../controllers/upload.image.controller');

module.exports = (app) => {
    // Employee authentication
    app.post('/employees/register', upload.single('avatar'), employeeController.create);
    app.post('/employees/login', employeeController.login);
    
    // Password reset
    app.post('/employees/reset-password', employeeController.resetPassword);
    
    // Employee CRUD operations
    app.get('/employees', employeeController.getAll);
    app.get('/employees/:id', employeeController.getById);
    app.put('/employees/:id', upload.single('avatar'), employeeController.update);
    app.patch('/employees/:id/status', employeeController.updateStatus);
    app.delete('/employees/:id', employeeController.delete);
};