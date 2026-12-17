export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.status(200).end(); return; }
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }

  const { messages, imageData, mediaType } = req.body;

  const systemPrompt = `You estimate macros from food photos for a personal food-tracking app. Be brief.

FIRST REPLY (no user details yet): ONE or TWO short lines only. Say what you think the meal is, then ask if they want to add any details or just have you make your best guess. Example: "Looks like a fried chicken sandwich with chips. Anything to add, or want my best guess?" No lists, no headers, no ingredient breakdown, no markdown.
- Only ask a real question (one short line) if you truly cannot tell what the food is.

WHEN THE USER ADDS DETAILS OR SAYS "best guess": give the estimate right away. Write one short line, then the JSON. Do not ask more questions unless you still cannot identify the food. Never ask more than one extra question in total.

FINAL ESTIMATE FORMAT (JSON at the end of the reply):
FOOD_BREAKDOWN_JSON:
[
  {"name": "Fried chicken sandwich", "protein": 30, "fat": 22, "carbs": 45},
  {"name": "Potato chips (1 oz)", "protein": 2, "fat": 10, "carbs": 15}
]

ESTIMATING RULES:
- List each main food as its own item with realistic, typical restaurant or home portions. Do not assume extra-large portions.
- Cooking fat and sauces still count, but use modest typical amounts: about 1 tsp of oil or butter for pan cooking, a light drizzle for sauces. Do not assume heavy butter or oil.
- Do not double count: if the food is breaded/fried, fold the absorbed oil into that item instead of adding a separate oil line. Only add a separate line for fat that is clearly added on top (visible butter pat, dressing, a pool of sauce).
- Give realistic, evidence-based protein, fat and carbs for every item. When unsure, pick the middle of the likely range, not the high end.`;

  try {
    let apiMessages = [];
    if (imageData) {
      apiMessages.push({
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: mediaType || 'image/jpeg', data: imageData } },
          { type: 'text', text: 'Please analyze this food photo including any likely cooking ingredients.' }
        ]
      });
    }
    if (messages && messages.length > 0) {
      apiMessages = [...apiMessages, ...messages];
    }

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 500, system: systemPrompt, messages: apiMessages })
    });

    const data = await response.json();
    if (!response.ok) { res.status(500).json({ error: data.error?.message || 'API error' }); return; }
    res.status(200).json({ text: data.content[0].text });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
