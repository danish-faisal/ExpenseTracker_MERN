const mongoose = require('mongoose');

const MAX_TEXT_LENGTH = 100;
const MAX_ABS_AMOUNT = 1e9;

const TransactionSchema = new mongoose.Schema({
    text: {
        type: String,
        trim: true,
        required: [true, 'Please add some text'],
        maxlength: [MAX_TEXT_LENGTH, `Text must be at most ${MAX_TEXT_LENGTH} characters`]
    },
    amount: {
        type: Number,
        required: [true, 'Please enter a positive or negative number'],
        validate: {
            validator: (value) => Number.isFinite(value) && Math.abs(value) <= MAX_ABS_AMOUNT,
            message: `Amount must be a number between -${MAX_ABS_AMOUNT} and ${MAX_ABS_AMOUNT}`
        }
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('Transaction', TransactionSchema);
module.exports.MAX_TEXT_LENGTH = MAX_TEXT_LENGTH;
module.exports.MAX_ABS_AMOUNT = MAX_ABS_AMOUNT;
