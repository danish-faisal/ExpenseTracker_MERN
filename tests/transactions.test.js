const { describe, test, before, after, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const createApp = require('../app');
const Transaction = require('../models/Transaction');

const API = '/api/v1/transactions';

let mongo;
let app;

before(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri('expensetracker-test'));
    app = createApp({ env: 'test' });
});

afterEach(async () => {
    await Transaction.deleteMany({});
});

after(async () => {
    await mongoose.disconnect();
    await mongo.stop();
});

describe('GET /api/v1/transactions', () => {
    test('returns an empty list when there are no transactions', async () => {
        const res = await request(app).get(API);

        assert.equal(res.status, 200);
        assert.deepEqual(res.body, { success: true, count: 0, data: [] });
    });

    test('returns transactions oldest first with a count', async () => {
        await Transaction.create({ text: 'Salary', amount: 500, createdAt: new Date('2022-01-02') });
        await Transaction.create({ text: 'Camera', amount: -100, createdAt: new Date('2022-01-01') });

        const res = await request(app).get(API);

        assert.equal(res.status, 200);
        assert.equal(res.body.count, 2);
        assert.deepEqual(res.body.data.map((t) => t.text), ['Camera', 'Salary']);
    });
});

describe('POST /api/v1/transactions', () => {
    test('creates income and expense transactions', async () => {
        const income = await request(app).post(API).send({ text: '  Payment  ', amount: 500 });
        const expense = await request(app).post(API).send({ text: 'Camera', amount: -100.5 });

        assert.equal(income.status, 201);
        assert.equal(income.body.success, true);
        assert.equal(income.body.data.text, 'Payment');
        assert.equal(income.body.data.amount, 500);
        assert.equal(typeof income.body.data._id, 'string');
        assert.equal(expense.status, 201);
        assert.equal(expense.body.data.amount, -100.5);
        assert.equal(await Transaction.countDocuments(), 2);
    });

    test('accepts a numeric string amount, as the original API did', async () => {
        const res = await request(app).post(API).send({ text: 'Refund', amount: '42' });

        assert.equal(res.status, 201);
        assert.equal(res.body.data.amount, 42);
    });

    test('ignores client-supplied _id and createdAt', async () => {
        const fakeId = new mongoose.Types.ObjectId().toString();
        const res = await request(app)
            .post(API)
            .send({ text: 'Book', amount: -10, _id: fakeId, createdAt: '2000-01-01T00:00:00.000Z' });

        assert.equal(res.status, 201);
        assert.notEqual(res.body.data._id, fakeId);
        assert.ok(new Date(res.body.data.createdAt).getFullYear() > 2000);
    });

    const invalidBodies = [
        [{}, 'Please add some text'],
        [{ text: 'Lunch' }, 'Please enter a positive or negative number'],
        [{ text: '   ', amount: 10 }, 'Please add some text'],
        [{ text: 'x'.repeat(101), amount: 10 }, 'Text must be at most 100 characters'],
        [{ text: 'Lunch', amount: 'abc' }, 'Amount must be a number'],
        [{ text: 'Lunch', amount: 1e12 }, 'Amount must be a number between -1000000000 and 1000000000'],
        [{ text: { $gt: '' }, amount: 10 }, 'Text must be a string'],
        [{ text: 'Lunch', amount: { $gt: 0 } }, 'Amount must be a number'],
    ];

    for (const [body, message] of invalidBodies) {
        test(`rejects invalid body ${JSON.stringify(body).slice(0, 60)} with 400`, async () => {
            const res = await request(app).post(API).send(body);

            assert.equal(res.status, 400);
            assert.equal(res.body.success, false);
            assert.ok(res.body.error.includes(message), `expected error to include "${message}", got ${JSON.stringify(res.body.error)}`);
            assert.equal(await Transaction.countDocuments(), 0);
        });
    }

    test('rejects a JSON array body with 400', async () => {
        const res = await request(app).post(API).send([{ text: 'a', amount: 1 }]);

        assert.equal(res.status, 400);
        assert.equal(res.body.success, false);
    });

    test('returns JSON 400 for malformed JSON', async () => {
        const res = await request(app)
            .post(API)
            .set('Content-Type', 'application/json')
            .send('{"text": "Lunch", ');

        assert.equal(res.status, 400);
        assert.deepEqual(res.body, { success: false, error: 'Request body must be valid JSON' });
    });

    test('returns JSON 413 for a body over 10 kB', async () => {
        const res = await request(app).post(API).send({ text: 'x'.repeat(20 * 1024), amount: 1 });

        assert.equal(res.status, 413);
        assert.equal(res.body.success, false);
    });
});

describe('DELETE /api/v1/transactions/:id', () => {
    test('deletes an existing transaction', async () => {
        const t = await Transaction.create({ text: 'Camera', amount: -100 });

        const res = await request(app).delete(`${API}/${t._id}`);

        assert.equal(res.status, 200);
        assert.deepEqual(res.body, { success: true, data: {} });
        assert.equal(await Transaction.findById(t._id), null);
    });

    test('returns 404 for a well-formed id that does not exist', async () => {
        const res = await request(app).delete(`${API}/${new mongoose.Types.ObjectId()}`);

        assert.equal(res.status, 404);
        assert.deepEqual(res.body, { success: false, error: 'No transaction found' });
    });

    test('returns 400 for a malformed id instead of a server error', async () => {
        const res = await request(app).delete(`${API}/not-an-id`);

        assert.equal(res.status, 400);
        assert.deepEqual(res.body, { success: false, error: 'Invalid transaction id' });
    });
});

describe('cross-cutting behaviour', () => {
    test('unknown API routes return JSON 404', async () => {
        const res = await request(app).get('/api/v1/unknown');

        assert.equal(res.status, 404);
        assert.deepEqual(res.body, { success: false, error: 'Not found' });
    });

    test('sets security headers and hides the framework header', async () => {
        const res = await request(app).get(API);

        assert.equal(res.headers['x-powered-by'], undefined);
        assert.equal(res.headers['x-content-type-options'], 'nosniff');
        assert.ok(res.headers['content-security-policy'].includes("default-src 'self'"));
    });

    test('rate-limits writes after 60 requests in the window', async () => {
        const limitedApp = createApp({ env: 'test' });
        let last;
        for (let i = 0; i < 61; i += 1) {
            // Invalid bodies keep the database untouched; they still count as writes.
            last = await request(limitedApp).post(API).send({});
        }

        assert.equal(last.status, 429);
        assert.equal(last.body.success, false);
        assert.notEqual(last.headers['ratelimit-policy'], undefined);
    });
});

describe('rate-limit keying behind proxies (production settings)', () => {
    const post = (target, forwardedFor) =>
        request(target).post(API).set('X-Forwarded-For', forwardedFor).send({});

    test('counts each visitor separately when two proxies add X-Forwarded-For entries', async () => {
        const prodApp = createApp({ env: 'production', trustProxyHops: 2 });

        const a1 = await post(prodApp, '198.51.100.1, 104.16.0.1');
        const a2 = await post(prodApp, '198.51.100.1, 104.16.0.2');
        const b1 = await post(prodApp, '198.51.100.2, 104.16.0.1');

        assert.match(a1.headers.ratelimit, /remaining=59/);
        assert.match(a2.headers.ratelimit, /remaining=58/);
        assert.match(b1.headers.ratelimit, /remaining=59/);
    });

    test('ignores an extra address a client puts in X-Forwarded-For', async () => {
        const prodApp = createApp({ env: 'production', trustProxyHops: 2 });

        await post(prodApp, '198.51.100.3, 104.16.0.1');
        const spoofed = await post(prodApp, '203.0.113.9, 198.51.100.3, 104.16.0.1');

        assert.match(spoofed.headers.ratelimit, /remaining=58/);
    });
});
