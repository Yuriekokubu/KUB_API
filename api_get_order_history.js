require('dotenv').config();
const axios = require('axios');
const crypto = require('crypto');

const API_KEY = process.env.BITKUB_API_KEY;
const API_SECRET = process.env.BITKUB_API_SECRET;
const BASE_URL = 'https://api.bitkub.com';

async function getMyOrderHistory(sym = 'BTC_THB', lmt = 10) {
    const endpoint = '/api/v3/market/my-order-history';

    const serverTimeRes = await axios.get(`${BASE_URL}/api/v3/servertime`);
    const timestamp = serverTimeRes.data.toString();

    const params = new URLSearchParams({ sym, lmt });
    const query = '?' + params.toString();
    const payloadToSign = `${timestamp}GET${endpoint}${query}`;

    const signature = crypto
        .createHmac('sha256', API_SECRET)
        .update(payloadToSign, 'utf8')
        .digest('hex');

    try {
        const response = await axios.get(`${BASE_URL}${endpoint}${query}`, {
            headers: {
                'Accept': 'application/json',
                'X-BTK-APIKEY': API_KEY,
                'X-BTK-TIMESTAMP': timestamp,
                'X-BTK-SIGN': signature
            }
        });

        if (response.data.error === 0) {
            const orders = response.data.result;
            console.log(`\n--- ประวัติการซื้อขาย (${orders.length} รายการ) ---\n`);

            orders.forEach((order, i) => {
                console.log(`[${i + 1}] ${order.side.toUpperCase()} ${order.type}`);
                console.log(`    Rate   : ${Number(order.rate).toLocaleString()} THB`);
                console.log(`    Amount : ${order.amount} BTC`);
                console.log(`    Fee    : ${order.fee} THB`);
                console.log(`    Time   : ${new Date(order.ts).toLocaleString('th-TH')}`);
                console.log('');
            });
        } else {
            console.error('API Error:', response.data);
        }
    } catch (error) {
        if (error.response) {
            console.error('Status:', error.response.status);
            console.error('Message:', error.response.data);
        } else {
            console.error('Error:', error.message);
        }
    }
}

getMyOrderHistory('BTC_THB', 1000);