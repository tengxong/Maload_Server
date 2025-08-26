const productTypeController = require('../controllers/productType.controller');
const upload = require('../controllers/upload.image.controller');

module.exports = (app) => {
    app.post('/product-types', upload.single('image'), productTypeController.create);
    app.get('/product-types', productTypeController.getAll);
    app.get('/product-types/:id', productTypeController.getById);
    app.put('/product-types/:id', upload.single('image'), productTypeController.update);
    app.patch('/product-types/:id/status', productTypeController.updateStatus);
    app.delete('/product-types/:id', productTypeController.delete);
};