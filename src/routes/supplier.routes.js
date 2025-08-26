const supplierController = require('../controllers/supplier.controller');
const upload = require('../controllers/upload.image.controller');

module.exports = (app) => {
    app.post('/suppliers', upload.single('avatar'), supplierController.create);
    app.get('/suppliers', supplierController.getAll);
    app.get('/suppliers/:id', supplierController.getById);
    app.put('/suppliers/:id', upload.single('avatar'), supplierController.update);
    app.patch('/suppliers/:id/status', supplierController.updateStatus);
    app.delete('/suppliers/:id', supplierController.delete);
};