// Vercel Serverless Function：代理呼叫 Anthropic Messages API（串流）
// 需要的環境變數：
//   ANTHROPIC_API_KEY  必填，Anthropic API 金鑰
//   ACCESS_CODE        必填，前端需輸入的存取碼（防止他人濫用）
//   ANTHROPIC_MODEL    選填，預設 claude-opus-5-5
//   ALLOWED_ORIGINS    選填，允許跨網域呼叫的來源，逗號分隔，預設 https://kchang0312.github.io

const MAX_CHARS = 200000;
const MAX_TOKENS = 16000;

export default async function handler(req, res) {
  const origin = req.headers.origin || '';
  const allowed = (process.env.ALLOWED_ORIGINS || 'https://kchang0312.github.io')
    .split(',').map(s => s.trim()).filter(Boolean);
  if (allowed.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'content-type, x-access-code');
  }
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: '只接受 POST' });

  const key = process.env.ANTHROPIC_API_KEY;
  const code = process.env.ACCESS_CODE;
  if (!key || !code) return res.status(500).json({ error: '伺服器尚未設定 ANTHROPIC_API_KEY 或 ACCESS_CODE' });
  if (req.headers['x-access-code'] !== code) return res.status(401).json({ error: '存取碼錯誤' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  const msgs = body && body.messages;
  const ok = Array.isArray(msgs) && msgs.length >= 1 && msgs.length <= 5 &&
    msgs.every(m => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string') &&
    msgs[msgs.length - 1].role === 'user' &&
    msgs.reduce((n, m) => n + m.content.length, 0) <= MAX_CHARS;
  if (!ok) return res.status(400).json({ error: '請求格式不正確或內容過長' });

  let up;
  try {
    up = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-opus-5-5',
        max_tokens: MAX_TOKENS,
        stream: true,
        messages: msgs.map(m => ({ role: m.role, content: m.content }))
      })
    });
  } catch (e) {
    return res.status(502).json({ error: '無法連線到 Anthropic API' });
  }
  if (!up.ok) {
    let msg = 'Anthropic API 錯誤（' + up.status + '）';
    try { const j = await up.json(); if (j.error && j.error.message) msg += '：' + j.error.message; } catch {}
    return res.status(up.status === 429 ? 429 : 502).json({ error: msg });
  }

  res.status(200);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Accel-Buffering', 'no');

  // 將 SSE 轉成純文字串流；結尾以 \u0000[[...]] 標記狀態
  const reader = up.body.getReader();
  const dec = new TextDecoder();
  let buf = '', stop = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const block = buf.slice(0, i); buf = buf.slice(i + 2);
        const line = block.split('\n').find(l => l.startsWith('data:'));
        if (!line) continue;
        let ev; try { ev = JSON.parse(line.slice(5)); } catch { continue; }
        if (ev.type === 'content_block_delta' && ev.delta && ev.delta.type === 'text_delta') res.write(ev.delta.text);
        else if (ev.type === 'message_delta' && ev.delta && ev.delta.stop_reason) stop = ev.delta.stop_reason;
        else if (ev.type === 'error') res.write('\u0000[[error:' + ((ev.error && ev.error.message) || 'unknown') + ']]');
      }
    }
    res.write('\u0000[[' + (stop === 'max_tokens' ? 'max_tokens' : 'end') + ']]');
  } catch (e) {
    res.write('\u0000[[error:串流中斷]]');
  }
  res.end();
}
