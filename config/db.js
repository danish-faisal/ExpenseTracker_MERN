const mongoose = require('mongoose');

const connectDB = async () => {
    if (!process.env.MONGO_URI) {
        console.error('Error: MONGO_URI is not set. See config/config.env.example.');
        process.exit(1);
    }

    try {
        const conn = await mongoose.connect(process.env.MONGO_URI);

        console.log(`MongoDB connected: ${conn.connection.host}`);
    } catch (err) {
        // Print the error type and message only; never the connection string.
        console.error(`Error connecting to MongoDB: ${err.name}: ${err.message}`);
        process.exit(1);
    }
}

module.exports = connectDB;
