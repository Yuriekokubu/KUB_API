const axios = require('axios');

async function checkTimeDiff() {
    const serverTimeRes = await axios.get('https://api.bitkub.com/api/v3/servertime');
    const localTime = Date.now();
    const serverTime = serverTimeRes.data; // เป็น Unix timestamp (milliseconds)

    console.log('Server time:', serverTime);
    console.log('Local time: ', localTime);
    console.log('Diff (ms):  ', localTime - serverTime);
}

checkTimeDiff();