const { Sequelize } = require('sequelize');
require('dotenv').config();

const sequelize = new Sequelize('maload','postgres','1234', {
    host: 'localhost',
    dialect: "postgres",
    port: 5000,
    logging: false
})

sequelize.authenticate().then(() => {
    console.log("Server connected database successfully...");
}).catch((err) => {
    console.log(err);
})

sequelize.sync();
module.exports = sequelize;