const dotenv = require('dotenv');
dotenv.config();
const OpenAI = require('openai');

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// 15 Requests Per Minute (sliding 60-second window)
const MAX_RPM = 15;
const WINDOW_MS = 60 * 1000;
const requestTimestamps = [];

function checkRateLimit() {
  const now = Date.now();
  while (requestTimestamps.length > 0 && now - requestTimestamps[0] >= WINDOW_MS) {
    requestTimestamps.shift();
  }
  if (requestTimestamps.length >= MAX_RPM) {
    const retryAfterSec = Math.ceil((WINDOW_MS - (now - requestTimestamps[0])) / 1000);
    const error = new Error(`Rate limit exceeded (15 RPM). Try again in ${retryAfterSec}s.`);
    error.status = 429;
    throw error;
  }
  requestTimestamps.push(now);
}

// Real-time streaming function
async function main(question, model = 'gpt-4o-mini', onChunk) {
  if (!question) {
    throw new Error('Question is required');
  }

  checkRateLimit();

  const stream = await openai.chat.completions.create({
    model: model,
    messages: [{ role: 'user', content: question }],
    stream: true,
  });

  let fullReply = '';
  for await (const chunk of stream) {
    const token = chunk.choices[0]?.delta?.content || '';
    if (token) {
      fullReply += token;
      if (onChunk) onChunk(token); // Fires in real time as each word arrives
    }
  }

  return fullReply;
}

module.exports = main;