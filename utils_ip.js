const axios = require('axios');

async function checkIP() {
    const res = await axios.get('https://api.ipify.org?format=json');
    console.log('Your IP:', res.data.ip);
}

checkIP();