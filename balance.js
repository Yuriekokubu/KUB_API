require('dotenv').config();
const axios = require('axios');
const crypto = require('crypto');

const API_KEY = process.env.BITKUB_API_KEY;
const API_SECRET = process.env.BITKUB_API_SECRET;
const BASE_URL = 'https://api.bitkub.com';

async function getWallet() {
    const endpoint = '/api/v3/market/wallet';
    
    // แนะนำให้ดึง Server Time เหมือนโค้ดที่รันผ่าน เพื่อกันเรื่อง Time Drift ครับ
    const serverTimeRes = await axios.get(`${BASE_URL}/api/v3/servertime`);
    const timestamp = serverTimeRes.data.toString();

    // 1. กำหนด Body เป็น Object (แม้จะไม่มี parameter ก็ต้องส่ง {})
    const body = {}; 
    const bodyString = JSON.stringify(body);

    // 2. การต่อ String สำหรับ Signature (Timestamp + Method + Endpoint + Body)
    const payloadToSign = `${timestamp}POST${endpoint}${bodyString}`;
    
    const signature = crypto
        .createHmac('sha256', API_SECRET)
        .update(payloadToSign, 'utf8')
        .digest('hex');

    try {
        const response = await axios.post(`${BASE_URL}${endpoint}`, body, {
            headers: {
                'Accept': 'application/json',
                'Content-Type': 'application/json',
                'X-BTK-APIKEY': API_KEY,
                'X-BTK-TIMESTAMP': timestamp,
                'X-BTK-SIGN': signature
            }
        });

        if (response.data.error === 0) {
            console.log('\n--- กระเป๋าเงินของคุณ ---');
            console.log(response.data.result);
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

getWallet();