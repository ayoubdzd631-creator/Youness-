
export async function callPollinationsText(model: string, messages: any[]) {
  try {
    const lastMessage = messages[messages.length - 1].content;
    const systemMessage = messages.find(m => m.role === 'system')?.content || 'You are a helpful assistant.';
    
    // Use the prompt as the path
    const url = new URL(`https://text.pollinations.ai/${encodeURIComponent(lastMessage)}`);
    
    // Only set model if it's not 'default'
    if (model && model !== 'default') {
      url.searchParams.set('model', model);
    }
    
    url.searchParams.set('system', systemMessage);
    url.searchParams.set('private', 'true');
    url.searchParams.set('seed', Math.floor(Math.random() * 1000000).toString()); // Add randomness
    
    const response = await fetch(url.toString());

    if (!response.ok) {
      const errorText = await response.text();
      // If model not found, try without model parameter (fallback to default)
      if (response.status === 404 && model !== 'default') {
        console.warn(`Model ${model} not found, falling back to default model.`);
        const fallbackUrl = new URL(`https://text.pollinations.ai/${encodeURIComponent(lastMessage)}`);
        fallbackUrl.searchParams.set('system', systemMessage);
        fallbackUrl.searchParams.set('private', 'true');
        const fallbackResponse = await fetch(fallbackUrl.toString());
        if (fallbackResponse.ok) return await fallbackResponse.text();
      }
      throw new Error(errorText || 'Pollinations API Error');
    }

    return await response.text();
  } catch (error) {
    console.error('Pollinations Text Error:', error);
    throw error;
  }
}

export async function callPollinationsImage(prompt: string, model: string = 'flux', width: number = 1024, height: number = 1024) {
  try {
    // Using the free/public image endpoint
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?model=${model}&width=${width}&height=${height}&nologo=true&private=true`;
    return url;
  } catch (error) {
    console.error('Pollinations Image Error:', error);
    throw error;
  }
}

export async function callPollinationsAudio(text: string, voice: string = 'nova') {
  try {
    // Using the free/public audio endpoint
    const url = `https://image.pollinations.ai/audio/${encodeURIComponent(text)}?voice=${voice}`;
    return url;
  } catch (error) {
    console.error('Pollinations Audio Error:', error);
    throw error;
  }
}
