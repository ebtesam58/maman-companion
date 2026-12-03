export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Missing GEMINI_API_KEY' });
  }

  try {
    const { message = '', history = [], lang = 'ar' } = req.body || {};
    const trimmedMessage = String(message || '').trim();
    if (!trimmedMessage) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const systemInstruction = lang === 'en'
      ? "You are Ma'man Companion, a calm, empathetic, non-judgmental reflective support companion inside the Ma'man self-care space. Respond warmly, briefly, and gently in English without diagnosing or acting as a licensed therapist. If there are signs of immediate self-harm or crisis, encourage contacting a trusted person or local emergency services."
      : "أنتِ «رفيق مأمن» داخل تطبيق مَأْمَن للعناية بالنفس. تحدثي بهدوء ولطف وتفهم وبدون أحكام، وبأسلوب قريب ومريح دون إصدار تشخيص طبي أو ادعاء القيام بدور معالج نفسي مختص. وإذا ظهر خطر فوري أو حديث عن إيذاء النفس فذكّري بلطف بالتواصل مع شخص موثوق أو خدمات الطوارئ.";

    const contents = Array.isArray(history)
      ? history
          .filter((item) => item && typeof item.text === 'string' && item.text.trim())
          .slice(-10)
          .map((item) => ({
            role: item.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: item.text.trim() }]
          }))
      : [];

    if (!contents.length || contents[contents.length - 1].parts[0].text !== trimmedMessage) {
      contents.push({
        role: 'user',
        parts: [{ text: trimmedMessage }]
      });
    }

    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents
        })
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      return res.status(response.status).json({ error: errorText || 'Gemini API error' });
    }

    const data = await response.json();
    const reply =
      data?.candidates?.[0]?.content?.parts
        ?.map((part) => part?.text || '')
        .join('')
        .trim() || '';

    if (!reply) {
      return res.status(502).json({ error: 'Empty model response' });
    }

    return res.status(200).json({ reply });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Internal server error' });
  }
}
