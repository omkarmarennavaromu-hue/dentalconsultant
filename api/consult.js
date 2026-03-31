// /api/consult.js
// Aurora Smile Dental — AI Consultation API (Vercel + OpenRouter + Qwen)

export default async function handler(req, res) {
    // ---------- CORS ----------
    res.setHeader('Access-Control-Allow-Credentials', true);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ reply: 'POST requests only.' });
    }

    // ---------- SAFE BODY PARSE (Vercel fix) ----------
    let body = req.body;
    if (typeof body === 'string') {
        try {
            body = JSON.parse(body);
        } catch {
            body = {};
        }
    }

    const message = body?.message?.trim();

    if (!message) {
        return res.status(400).json({
            reply: 'Send message like: { "message": "your question" }'
        });
    }

    if (message.length > 2000) {
        return res.status(400).json({
            reply: 'Message too long. Keep it under 2000 characters.'
        });
    }

    // ---------- ENV ----------
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
        console.error('Missing OPENROUTER_API_KEY');
        return res.status(500).json({
            reply: 'AI service not configured.'
        });
    }

    const referer = process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : 'http://localhost';

    // ---------- SYSTEM PROMPT ----------
    const systemPrompt = `
You are a warm, polite, professional dental consultation assistant for Aurora Smile Dental Hospital.

Rules:
- Friendly, calm, reassuring tone
- 2-4 sentence answers unless detail is requested
- Never give emergency medical advice
- Encourage booking consultation when needed
- If asked about price, say it varies and suggest consultation
- Mention services like Root Canal, Whitening, Braces, Implants, Smile Design when relevant
`;

    // ---------- TIMEOUT ----------
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
                'HTTP-Referer': referer,
                'X-Title': 'Aurora Smile Dental AI Assistant'
            },
            body: JSON.stringify({
                // ✅ QWEN MODEL (powerful + stable)
                model: 'qwen/qwen-2.5-7b-instruct',
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: message }
                ],
                temperature: 0.7,
                max_tokens: 500
            }),
            signal: controller.signal
        });

        clearTimeout(timeout);

        if (!response.ok) {
            const err = await response.text();
            console.error('OpenRouter error:', err);
            return res.status(502).json({
                reply: 'AI service temporarily unavailable. Please try again.'
            });
        }

        const data = await response.json();

        const aiReply =
            data?.choices?.[0]?.message?.content?.trim() ||
            'Sorry, I could not respond. Please try again.';

        return res.status(200).json({ reply: aiReply });

    } catch (error) {
        clearTimeout(timeout);

        if (error.name === 'AbortError') {
            return res.status(504).json({
                reply: 'AI response timeout. Please try again.'
            });
        }

        console.error('Server error:', error.message);
        return res.status(500).json({
            reply: 'Server error. Please try again later.'
        });
    }
}
