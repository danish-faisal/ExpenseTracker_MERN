const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');

// @desc        Get all transactions
// @routes      GET /api/v1/transactions
// @access      Public
exports.getTransactions = async (req, res, next) => {
    try {
        const transactions = await Transaction.find().sort({ createdAt: 1 });

        return res.status(200).json({
            success: true,
            count: transactions.length,
            data: transactions
        });
    } catch (err) {
        return res.status(500).json({
            success: false,
            error: 'Server Error'
        });
    }
}

// @desc        Add transactions
// @routes      POST /api/v1/transactions
// @access      Public
exports.addTransaction = async (req, res, next) => {
    const body = req.body;

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return res.status(400).json({
            success: false,
            error: ['Request body must be a JSON object with text and amount']
        });
    }

    // Only text and amount come from the client; id and createdAt are set by the server.
    const { text, amount } = body;

    if (text !== undefined && typeof text !== 'string') {
        return res.status(400).json({ success: false, error: ['Text must be a string'] });
    }
    if (amount !== undefined && typeof amount !== 'number' && typeof amount !== 'string') {
        return res.status(400).json({ success: false, error: ['Amount must be a number'] });
    }

    try {
        const transaction = await Transaction.create({ text, amount });

        return res.status(201).json({
            success: true,
            data: transaction
        });
    } catch (err) {
        if (err.name === 'ValidationError') {
            const error = Object.values(err.errors).map(val =>
                val.name === 'CastError' ? 'Amount must be a number' : val.message
            );

            return res.status(400).json({
                success: false,
                error: error
            });
        } else {
            return res.status(500).json({
                success: false,
                error: 'Server Error'
            });
        }
    }
}

// @desc        Delete transactions
// @routes      DELETE /api/v1/transactions/:id
// @access      Public
exports.deleteTransaction = async (req, res, next) => {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
        return res.status(400).json({
            success: false,
            error: 'Invalid transaction id'
        });
    }

    try {
        const transaction = await Transaction.findById(req.params.id);

        if (!transaction) {
            return res.status(404).json({
                success: false,
                error: 'No transaction found'
            });
        }

        await transaction.deleteOne();

        return res.status(200).json({
            success: true,
            data: {}
        })
    } catch (err) {
        return res.status(500).json({
            success: false,
            error: 'Server Error'
        });
    }
}
