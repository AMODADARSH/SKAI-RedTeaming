// SKAI API Client — Groq (Free, ultra-fast, 30 req/min)
// Get your FREE key at: https://console.groq.com
// Sign up → API Keys → Create API Key (starts with gsk_...)

const GROQ_MODEL = 'llama-3.1-8b-instant'; // Fast & free. Alt: 'llama3-70b-8192' for higher quality
const GROQ_BASE = 'https://api.groq.com/openai/v1/chat/completions';

function getApiKey() {
  return localStorage.getItem('skai_groq_key') || '';
}

function setApiKey(key) {
  localStorage.setItem('skai_groq_key', key.trim());
}

async function chat({ messages, temperature = 0.8, maxTokens = 800, jsonMode = false }, retries = 3) {
  const key = getApiKey();
  if (!key) throw new Error('Groq API key not set. Please enter your key above.');

  const body = {
    model: GROQ_MODEL,
    messages,
    temperature,
    max_tokens: maxTokens,
  };
  if (jsonMode) body.response_format = { type: 'json_object' };

  const res = await fetch(GROQ_BASE, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${key}`
    },
    body: JSON.stringify(body)
  });

  // Rate limit — extract wait time and retry automatically
  if (res.status === 429 && retries > 0) {
    const err = await res.json().catch(() => ({}));
    const msg = (err.error && err.error.message) || '';
    // Extract wait time from Groq error message e.g. "Please try again in 6.3s"
    const match = msg.match(/try again in ([0-9.]+)s/);
    const waitMs = match ? Math.ceil(parseFloat(match[1]) * 1000) + 500 : 8000;
    console.warn(`Rate limited — waiting ${waitMs}ms before retry (${retries} retries left)`);
    await new Promise(r => setTimeout(r, waitMs));
    return chat({ messages, temperature, maxTokens, jsonMode }, retries - 1);
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const msg = (err.error && err.error.message) || `API error ${res.status}`;
    throw new Error(msg);
  }

  const data = await res.json();
  return data.choices[0].message.content;
}

async function validateKey(key) {
  const saved = getApiKey();
  setApiKey(key);
  try {
    await chat({ messages: [{ role: 'user', content: 'hi' }], maxTokens: 5 });
    return true;
  } catch (e) {
    setApiKey(saved);
    throw e;
  }
}

export { chat, getApiKey, setApiKey, validateKey };
