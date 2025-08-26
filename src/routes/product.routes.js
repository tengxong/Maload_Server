const productController = require('../controllers/product.controller');
const upload = require('../controllers/upload.image.controller');

module.exports = (app) => {
    app.post('/products', upload.single('image'), productController.create);
    app.get('/products', productController.getAll);
    
    // Add these BEFORE the /products/:id route
    app.get('/products/best-selling', productController.getBestSelling);
    app.get('/products/best-selling-raw', productController.getBestSellingRaw);
    
    app.get('/products/:id', productController.getById);
    app.put('/products/:id', upload.single('image'), productController.update);
    app.patch('/products/:id/status', productController.updateStatus);
    app.delete('/products/:id', productController.delete);
};




// // routes/product.routes.js
// const productController = require('../controllers/product.controller');
// const upload = require('../controllers/upload.image.controller');

// module.exports = (app) => {
//     app.post('/products', upload.single('image'), productController.create);
//     app.get('/products', productController.getAll);
//     app.get('/products/:id', productController.getById);
//     app.put('/products/:id', upload.single('image'), productController.update);
//     app.patch('/products/:id/status', productController.updateStatus);
//     app.delete('/products/:id', productController.delete);
// };