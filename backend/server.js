const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

app.use('/api', require('./funcionalidades/juegos'));
app.use('/api', require('./funcionalidades/resenas'));
app.use('/api', require('./funcionalidades/biblioteca'));
app.use('/api', require('./funcionalidades/pendientes'));
app.use('/api', require('./funcionalidades/listas'));
app.use('/api', require('./funcionalidades/usuarios'));
app.use('/api', require('./funcionalidades/social'));

app.listen(4000, () => console.log("Node Server en puerto 4000"));
