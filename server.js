const bodyParser = require('body-parser');
const express = require('express');
// const helmet = require('helmet');
const cors = require('cors');
require('dotenv').config();

const app = express();

// Import associations BEFORE routes
require('./src/models/associations');

//import file
const router = require('./src/routes/routes');

const port = process.env.PORT || 3000;

//use library
app.use(cors(   {
    origin: '*', // Allow all origins
}));
// app.use(helmet());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ limit: "10mb", extended: true, parameterLimit: 50000000 }));

app.use("/uploads", express.static(__dirname + "/uploads"));

app.get('/upload', (req, res) => {
    res.send(req.files)
})

// use file import
app.use('/api/v1', router);

app.listen(port, () => {
    console.log("Server running on port : " + port);
})