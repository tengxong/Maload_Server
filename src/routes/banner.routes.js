// routes/banner.routes.js
const bannerController = require('../controllers/banner.controller');
const upload = require('../controllers/upload.image.controller');

module.exports = (router) => {
    // Banner CRUD Routes
    router.post('/banner', upload.single('image'), bannerController.create);
    router.get('/banner', bannerController.getAll);
    router.get('/banner/active', bannerController.getActive);
    router.get('/banner/:id', bannerController.getById);
    router.put('/banner/:id', upload.single('image'), bannerController.update);
    router.patch('/banner/:id/status', bannerController.updateStatus);
    router.patch('/banner/display-order', bannerController.updateDisplayOrder);
    router.delete('/banner/:id', bannerController.delete);
};