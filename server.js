const path = require('path');
const dotenv = require('dotenv');

// Local settings live in config/config.env (git-ignored; see config/config.env.example).
// On a host such as Render the variables are set in the service itself, and
// dotenv never overrides a variable that is already set.
dotenv.config({ path: path.join(__dirname, 'config', 'config.env') });

const connectDB = require('./config/db');
const createApp = require('./app');

const PORT = process.env.PORT || 5000;

async function start() {
    await connectDB();

    const app = createApp();

    app.listen(PORT, () => console.log(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`));
}

start();
