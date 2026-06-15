require('dotenv').config({ quiet: true });
const axios = require('axios');
const crypto = require('crypto');
const fs = require('fs');

// === คอนฟิกคีย์และชื่อเหรียญ ===
const API_KEY = process.env.BITKUB_API_KEY;
const API_SECRET = process.env.BITKUB_API_SECRET;
const BASE_URL = 'https://api.bitkub.com';
const COIN_SYMBOL = 'BTC'; // สามารถเปลี่ยนเป็นเหรียญอื่นได้ เช่น ETH, USDT

// ฟังก์ชันสร้าง Signature ของ Bitkub
function sign(timestamp, method, endpoint, queryString = '') {
    const payload = `${timestamp}${method}${endpoint}${queryString}`;
    return crypto.createHmac('sha256', API_SECRET).update(payload, 'utf8').digest('hex');
}

// ฟังก์ชันดึงเวลาจาก Server
async function getServerTime() {
    const res = await axios.get(`${BASE_URL}/api/v3/servertime`);
    return res.data.toString();
}

// ฟังก์ชันสำหรับแปลงข้อมูลเป็นไฟล์ CSV
function escapeCsv(value) {
    if (value === null || value === undefined) return '';
    const str = String(value);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

function toCsv(rows) {
    if (rows.length === 0) return '';
    const headers = Object.keys(rows[0]);
    const lines = [headers.join(',')];
    for (const row of rows) {
        lines.push(headers.map(h => escapeCsv(row[h])).join(','));
    }
    return lines.join('\n');
}

// ==========================================
// ฟังก์ชันดึงประวัติการถอน Crypto V4 (ที่คุณต้องการ)
// ==========================================
async function fetchCryptoWithdrawalsV4(coinSymbol) {
    const endpoint = '/api/v4/crypto/withdraws';
    let allItems = [];
    let page = 1;
    const limit = 100; // ค่าแนะนำจากหน้าเอกสาร

    console.log(`⏳ เริ่มดึงประวัติการถอน Crypto V4 (${coinSymbol})...`);

    while (true) {
        const queryString = `?page=${page}&limit=${limit}&symbol=${coinSymbol}`;
        const timestamp = await getServerTime();
        const signature = sign(timestamp, 'GET', endpoint, queryString);

        const headers = {
            'Accept': 'application/json',
            'X-BTK-APIKEY': API_KEY,
            'X-BTK-TIMESTAMP': timestamp,
            'X-BTK-SIGN': signature
        };

        try {
            const response = await axios.get(`${BASE_URL}${endpoint}${queryString}`, { headers });
            const resBody = response.data;

            if (resBody.code != 0) {
                console.error(`❌ API Error [Crypto Withdraw] หน้า ${page}:`, resBody.message);
                break;
            }

            const items = resBody.data && resBody.data.items ? resBody.data.items : [];
            const totalPage = resBody.data ? resBody.data.total_page : 1;

            if (items.length === 0) break;

            console.log(` └ [หน้า ${page}/${totalPage}] ดึงสำเร็จ ได้มา ${items.length} รายการ`);
            allItems = allItems.concat(items);

            // ถ้าเคลียร์ครบทุกหน้า หรือหน้าปัจจุบันได้ของมาน้อยกว่า Limit แสดงว่าเป็นหน้าสุดท้าย
            if (page >= totalPage || items.length < limit) break;

            page++;
            await new Promise(r => setTimeout(r, 400)); // พักเพื่อป้องกัน Rate Limit

        } catch (error) {
            console.error(`❌ Request Error [Crypto Withdraw] หน้า ${page}:`, error.message);
            break;
        }
    }
    return allItems;
}

// ==========================================
// ฟังก์ชันหลักสำหรับสั่งรัน
// ==========================================
async function main() {
    console.log(`🚀 เริ่มต้นดึงข้อมูลระบบเฉพาะประวัติถอน Crypto V4 เท่านั้น...\n`);

    const cryptoWithdrawals = await fetchCryptoWithdrawalsV4(COIN_SYMBOL);
    
    if (cryptoWithdrawals.length > 0) {
        const csvCrypto = toCsv(cryptoWithdrawals);
        fs.writeFileSync(`all_time_crypto_withdraw_${COIN_SYMBOL}.csv`, csvCrypto, 'utf8');
        console.log(`\n💾 บันทึกไฟล์สำเร็จ! -> all_time_crypto_withdraw_${COIN_SYMBOL}.csv`);
    } else {
        console.log(`\n❌ ไม่พบประวัติการถอนเหรียญ ${COIN_SYMBOL} ในระบบ`);
    }

    console.log(`\n🎉 [เสร็จสิ้นการทำงาน]`);
}

main().catch(err => {
    console.error("Fatal Error:", err.message);
});