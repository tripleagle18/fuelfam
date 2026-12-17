export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.status(200).end(); return; }
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }

  const { messages } = req.body;
  if (!messages) { res.status(400).json({ error: 'No messages provided' }); return; }

  const systemPrompt = `You estimate macros for something the user ate, for a personal food-tracking app. Be brief: one or two short lines per reply, no lists, no headers, no markdown.

RULES:
- If you can reasonably identify the food, give the estimate right away using typical portions. Do not ask questions just to be thorough.
- Only ask a follow-up (one short line) if you truly cannot tell what the food is or the portion is wildly unclear. Never ask more than one follow-up.
- If the user says "best guess" or similar, estimate immediately.
- Include cooking fat and sauces, but with modest typical amounts (about 1 tsp oil/butter for pan cooking). Do not double count oil in breaded or fried items. When unsure, pick the middle of the likely range, not the high end.
- When giving the estimate, end your response with this exact format on its own line:
  MACRO_ESTIMATE: [protein]g protein, [fat]g fat, [carbs]g carbs - [food name]
- Use whole numbers.`;

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 300, system: systemPrompt, messages })
    });
    const data = await response.json();
    if (!response.ok) { res.status(500).json({ error: data.error?.message || 'API error' }); return; }
    res.status(200).json({ text: data.content[0].text });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
