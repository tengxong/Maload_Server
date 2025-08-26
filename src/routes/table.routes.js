// routes/table.routes.js
const tableController = require('../controllers/table.controller');

module.exports = (app) => {
    app.post('/tables', tableController.create);
    app.get('/tables', tableController.getAll);
    app.get('/tables/:id', tableController.getById);
    app.put('/tables/:id', tableController.update);
    app.patch('/tables/:id/status', tableController.updateStatus);
    app.delete('/tables/:id', tableController.delete);

        // New routes for statistics
    app.get('/tables/stats/overview', tableController.getTableStats);
    app.get('/tables/stats/by-location', tableController.getTableStatsByLocation);
};