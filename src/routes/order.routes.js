const controller = require('../controllers/order.controller')

module.exports = (app) => {
    app.post('/create-order', controller.create);
}