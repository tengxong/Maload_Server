const controller = require('../controllers/cart.controller');

module.exports = (app) => {
    // ເພີ່ມສິນຄ້າໃສ່ກະຕ່າ
    app.post('/cart/add', controller.addToCart);
    
    // ເບິ່ງກະຕ່າຂອງລູກຄ້າ
    app.get('/cart/customer/:customerId', controller.getCustomerCart);
    
    // ອັບເດດລາຍການໃນກະຕ່າ
    app.put('/cart/item/:cartId', controller.updateCartItem);
    
    // ລົບລາຍການອອກຈາກກະຕ່າ
    app.delete('/cart/item/:cartId', controller.removeFromCart);
    
    // ລ້າງກະຕ່າທັງໝົດ
    app.delete('/cart/customer/:customerId', controller.clearCart);
    
    // ສ້າງອໍເດີຈາກກະຕ່າ (Checkout)
    app.post('/cart/checkout/:customerId', controller.checkoutCart);
    
};
