// Vercel serverless function. Same logic as the Express server (lib/generateDescription.js).
const { handleGenerateDescription } = require('../lib/generateDescription');

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  const result = await handleGenerateDescription({ authorization: req.headers.authorization, body: req.body });
  res.status(result.status).json(result.body);
};
