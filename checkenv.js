require('dotenv').config();

console.log('KEY length:', process.env.BITKUB_API_KEY?.length);
console.log('SECRET length:', process.env.BITKUB_API_SECRET?.length);
console.log('KEY full:', JSON.stringify(process.env.BITKUB_API_KEY));
console.log('SECRET full:', JSON.stringify(process.env.BITKUB_API_SECRET));