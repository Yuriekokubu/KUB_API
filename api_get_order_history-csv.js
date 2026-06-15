require('dotenv').config({ quiet: true });
const axios = require('axios');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const API_KEY = process.env.BITKUB_API_KEY;
const API_SECRET = process.env.BITKUB_API_SECRET;
const BASE_URL = 'https://api.bitkub.com';

// ฟังก์ชันแปลงเวลา
function formatDateTime(timestamp) {
    if (!timestamp) return '-';
    const date = new Date(Number(timestamp));
    return date.toISOString().replace('T', ' ').substring(0, 19);
}

// ฟังก์ชันเซ็นชื่อ API
function sign(timestamp, method, endpoint, queryString = '') {
    const payload = `${timestamp}${method}${endpoint}${queryString}`;
    return crypto.createHmac('sha256', API_SECRET).update(payload, 'utf8').digest('hex');
}

// ดึงเวลาจาก Server
async function getServerTime() {
    const res = await axios.get(`${BASE_URL}/api/v3/servertime`);
    return res.data.toString();
}

// ดึงประวัติแบบ Pagination
async function getOrderHistoryByRange(symbol, startTime, endTime, cursor = '', limit = 100) {
    const endpoint = '/api/v3/market/my-order-history';
    const params = new URLSearchParams({
        sym: symbol,
        lmt: limit.toString(),
        start: startTime.toString(),
        end: endTime.toString(),
        pagination_type: 'keyset'
    });
    if (cursor) params.append('cursor', cursor);

    const queryString = `?${params.toString()}`;
    const timestamp = await getServerTime();
    const signature = sign(timestamp, 'GET', endpoint, queryString);

    const headers = {
        'Accept': 'application/json',
        'X-BTK-APIKEY': API_KEY,
        'X-BTK-TIMESTAMP': timestamp,
        'X-BTK-SIGN': signature
    };

    const response = await axios.get(`${BASE_URL}${endpoint}${queryString}`, { headers });
    return response.data;
}

// แปลงข้อมูลเป็น CSV
function escapeCsv(value) {
    if (value === null || value === undefined) return '';
    const str = String(value);
    return str.includes(',') || str.includes('"') || str.includes('\n') 
        ? `"${str.replace(/"/g, '""')}"` 
        : str;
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

// ขุดข้อมูลย้อนหลัง
async function getAllTimeHistory(symbol = 'BTC_THB') {
    let allOrders = [];
    let currentEnd = Date.now();
    const ninetyDaysMs = 90 * 24 * 60 * 60 * 1000;
    let currentStart = currentEnd - ninetyDaysMs;
    const minTimestamp = new Date('2020-01-01').getTime();
    let batch = 1;

    console.log(`⏳ เริ่มระบบขุดข้อมูลย้อนหลัง...`);

    while (currentEnd > minTimestamp) {
        let nextCursor = '';
        console.log(`🔄 [ช่วงที่ ${batch}] ค้นหาถึง: ${formatDateTime(currentEnd)}`);

        while (true) {
            const data = await getOrderHistoryByRange(symbol, currentStart, currentEnd, nextCursor);
            if (data.error !== 0) break;

            const orders = data.result || [];
            if (orders.length === 0) break;

            allOrders = allOrders.concat(orders.map(order => ({
                date: formatDateTime(order.ts),
                closed_date: formatDateTime(order.order_closed_at),
                ...order
            })));

            if (data.pagination?.next) {
                nextCursor = data.pagination.next;
            } else {
                break;
            }
            await new Promise(r => setTimeout(r, 400));
        }

        currentEnd = currentStart - 1;
        currentStart = currentEnd - ninetyDaysMs;
        batch++;
        await new Promise(r => setTimeout(r, 500));
    }
    return allOrders;
}

// ฟังก์ชันหลัก
async function main() {
    const symbol = 'BTC_THB';
    const outputDir = path.join(__dirname, 'data');
    
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir);
    }

    console.log(`🚀 กำลังดึงประวัติ ${symbol}...`);
    const orders = await getAllTimeHistory(symbol);

    if (orders.length === 0) {
        console.log('❌ ไม่พบข้อมูล');
        return;
    }

    const uniqueOrders = Array.from(new Map(orders.map(item => [item.txn_id || item.order_id, item])).values());
    uniqueOrders.sort((a, b) => b.ts - a.ts);

    const filename = `all_time_order_history_${symbol}.csv`;
    const filePath = path.join(outputDir, filename);
    
    fs.writeFileSync(filePath, toCsv(uniqueOrders), 'utf8');
    console.log(`💾 บันทึกไฟล์สำเร็จที่: "${filePath}"`);
}

main().catch(err => console.error(err));