const path = require('path');
const express = require('express');
const helmet = require('helmet');
const morgan = require('morgan');
const { rateLimit } = require('express-rate-limit');

const transactions = require('./routes/transactions');

// Builds the Express app without connecting to MongoDB or opening a port,
// so the same app can be started by server.js or exercised by the tests.
function createApp({
    env = process.env.NODE_ENV,
    trustProxyHops = Number(process.env.TRUST_PROXY_HOPS || 1),
} = {}) {
    const app = express();

    // In production the app sits behind the host's proxies, which add
    // X-Forwarded-For entries. Trusting N hops makes req.ip the Nth address from
    // the right. Trusting too many lets clients spoof their address; trusting too
    // few only makes several visitors share one rate-limit counter. Render does
    // not document its proxy chain, so the default (1) errs on the safe side:
    // there, the limits act as one shared cap for all visitors.
    // Set TRUST_PROXY_HOPS when the exact number of proxies is known.
    if (env === 'production') {
        app.set('trust proxy', trustProxyHops);
    }

    app.use(helmet({
        contentSecurityPolicy: {
            directives: {
                // The React build loads the Lato font from Google Fonts.
                'style-src': ["'self'", 'https://fonts.googleapis.com'],
                'font-src': ["'self'", 'https://fonts.gstatic.com'],
                // Not needed (the host serves HTTPS and HSTS is on), and it breaks
                // a local production run over http://localhost in some browsers.
                'upgrade-insecure-requests': null,
            },
        },
    }));

    app.use(express.json({ limit: '10kb' }));

    if (env === 'development') {
        app.use(morgan('dev'));
    }

    // The API has no user accounts, so these limits are the main protection
    // against someone flooding the shared ledger.
    const apiLimiter = rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 300,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        message: { success: false, error: 'Too many requests, please try again later' },
    });
    const writeLimiter = rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 60,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        message: { success: false, error: 'Too many changes, please try again later' },
    });
    const limitWrites = (req, res, next) =>
        (['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? next() : writeLimiter(req, res, next));

    app.use('/api', apiLimiter, limitWrites);
    app.use('/api/v1/transactions', transactions);

    // Unknown API routes get a JSON 404 instead of the React page.
    app.use('/api', (req, res) => {
        res.status(404).json({ success: false, error: 'Not found' });
    });

    if (env === 'production') {
        app.use(express.static(path.join(__dirname, 'client', 'build')));

        app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'client', 'build', 'index.html')));
    }

    // Malformed or oversized JSON bodies, and anything unexpected, return JSON.
    // eslint-disable-next-line no-unused-vars
    app.use((err, req, res, next) => {
        if (err.type === 'entity.parse.failed') {
            return res.status(400).json({ success: false, error: 'Request body must be valid JSON' });
        }
        if (err.type === 'entity.too.large') {
            return res.status(413).json({ success: false, error: 'Request body is too large' });
        }
        console.error(err);
        return res.status(500).json({ success: false, error: 'Server Error' });
    });

    return app;
}

module.exports = createApp;
