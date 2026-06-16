import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic();

const CATEGORIES = [
  'Groceries',
  'Subscriptions',
  'Transport',
  'Eating out',
  'Fitness',
  'Entertainment',
  'Shopping',
  'Other',
];

const SYSTEM = `You are a personal-finance assistant. You are given the raw text of a CSV bank statement.
Categorize every transaction into exactly one of these spending categories: ${CATEGORIES.join(', ')}.
Only count money spent (outgoing payments / debits). Ignore income, deposits, refunds, and transfers in.
Sum the amount spent per category and the overall total.

Return ONLY valid JSON — no markdown, no commentary — in this exact shape:
{"categories": [{"name": "Groceries", "total": 298.60}, ...], "totalSpend": 751.87}

Include every category listed, even when its total is 0. Round all totals to 2 decimal places.`;

// The model is told to return only JSON, but parse defensively in case it
// wraps the object in prose or a code fence.
function extractJson(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1) {
    throw new Error('No JSON object found in model response');
  }
  return JSON.parse(text.slice(start, end + 1));
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { csv } = req.body;
  if (!csv) {
    return res.status(400).json({ error: 'csv is required' });
  }

  try {
    const message = await client.messages.create({
      model: 'claude-haiku-4-5',
      max_tokens: 1024,
      system: SYSTEM,
      messages: [{ role: 'user', content: csv }],
    });

    const text = message.content.find((b) => b.type === 'text')?.text ?? '';
    res.json(extractJson(text));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
