const OPENROUTER_API_KEY = import.meta.env.VITE_OPENROUTER_API_KEY;

export const callOpenRouter = async (model: string, prompt: string) => {
  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: model,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    
    if (!response.ok) {
      console.warn(`Model ${model} failed, trying fallback...`);
      const fallback = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'meta-llama/llama-3.3-70b-instruct:free',
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      const data = await fallback.json();
      return data.choices?.[0]?.message?.content || 'لا توجد استجابة';
    }
    
    const data = await response.json();
    return data.choices?.[0]?.message?.content || 'لا توجد استجابة';
  } catch (e) {
    console.error(e);
    return 'حدث خطأ أثناء الاتصال بالنموذج.';
  }
};
