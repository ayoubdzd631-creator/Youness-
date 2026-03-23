import { GoogleGenAI, Modality } from '@google/genai';

// Initialize the Gemini API client
const PRIMARY_KEY = 'AIzaSyAi0Jxv1SGCYdBarmzrWtikkPpoCfGSd6k';
export const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || PRIMARY_KEY });
export const aiFallback = new GoogleGenAI({ apiKey: PRIMARY_KEY });

export const MODELS = [
  {
    id: 'gemini-3-flash-preview',
    name: 'Gemini 3.0 Flash',
    description: 'متوازن وسريع لمعظم المهام والاستفسارات اليومية.',
  },
  {
    id: 'gemini-3.1-flash-lite-preview',
    name: 'Gemini 3.1 Flash Lite',
    description: 'سريع جداً وخفيف للمهام البسيطة والاستجابة الفورية.',
  },
  {
    id: 'openai/gpt-oss-120b:free',
    name: 'GPT-OSS 120B',
    description: 'نموذج ضخم ومجاني من OpenRouter، ممتاز للمهام العامة.',
    isOpenRouter: true,
  },
  {
    id: 'z-ai/glm-4.5-air:free',
    name: 'GLM 4.5 Air',
    description: 'نموذج متطور من Z-AI، قوي في التحليل والمنطق.',
    isOpenRouter: true,
  },
  {
    id: 'minimax/minimax-m2.5:free',
    name: 'Minimax M2.5',
    description: 'نموذج سريع وذكي جداً، بديل ممتاز وقوي.',
    isOpenRouter: true,
  },
  {
    id: 'nvidia/nemotron-3-super-120b-a12b:free',
    name: 'Nemotron 3 Super 120B',
    description: 'نموذج عملاق من NVIDIA، أداء فائق في المهام المعقدة.',
    isOpenRouter: true,
  },
  {
    id: 'arcee-ai/trinity-large-preview:free',
    name: 'Trinity Large Preview',
    description: 'نموذج متطور من Arcee-AI للتحليل اللغوي العميق.',
    isOpenRouter: true,
  },
  {
    id: 'stepfun/step-3.5-flash:free',
    name: 'Step 3.5 Flash',
    description: 'نموذج سريع جداً وذكي من StepFun.',
    isOpenRouter: true,
  },
  {
    id: 'liquid/lfm-2.5-1.2b-instruct:free',
    name: 'Liquid LFM 2.5',
    description: 'نموذج Liquid المتطور، كفاءة عالية في معالجة النصوص.',
    isOpenRouter: true,
  },
  {
    id: 'cognitivecomputations/dolphin-mistral-24b-venice-edition:free',
    name: 'Dolphin Mistral 24B',
    description: 'نموذج Dolphin غير المقيد المبني على Mistral.',
    isOpenRouter: true,
  },
  {
    id: 'google/gemma-3n-e4b-it:free',
    name: 'Gemma 3N E4B',
    description: 'نسخة E4B من نموذج جوجل Gemma 3N.',
    isOpenRouter: true,
  },
  {
    id: 'gemini-2.0-flash-lite',
    name: 'Gemini 2.0 Flash Lite',
    description: 'نموذج جوجل السريع والخفيف جداً.',
  },
  {
    id: 'gemini-2.0-flash',
    name: 'Gemini 2.0 Flash',
    description: 'الجيل الثاني من نماذج Flash المتوازنة.',
  },
  {
    id: 'gemini-2.5-flash-lite',
    name: 'Gemini 2.5 Flash Lite',
    description: 'أحدث نسخة خفيفة من عائلة Gemini 2.5.',
  },
  {
    id: 'gemini-2.5-flash-image',
    name: 'Gemini 2.5 Image Gen',
    description: 'نموذج مجاني لتوليد الصور بجودة عالية.',
    isImageModel: true,
  },
];

export const createChatSession = (modelId: string) => {
  return ai.chats.create({
    model: modelId,
    config: {
      systemInstruction: 'أنت مساعد ذكي ومفيد تتحدث باللغة العربية بطلاقة. اسمك NILBORN_AI.',
    },
  });
};

export const generateSpeech = async (text: string, voiceName: string = 'Aoede') => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    const base64Audio = inlineData?.data;
    const mimeType = inlineData?.mimeType || '';
    
    if (!base64Audio) throw new Error("لم يتم توليد أي صوت");

    const binaryString = atob(base64Audio);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    // Check if it's already a WAV file (starts with 'RIFF')
    const isWav = bytes.length >= 4 && bytes[0] === 82 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 70;
    
    // If it's already WAV or another playable format (like mp3), return it directly
    if (isWav || (mimeType && !mimeType.includes('pcm'))) {
      const blob = new Blob([bytes], { type: isWav ? 'audio/wav' : mimeType });
      return URL.createObjectURL(blob);
    }

    // Otherwise, assume it's raw PCM (16-bit, 24kHz, mono) and prepend WAV header
    const sampleRate = 24000;
    const numChannels = 1;
    const bitsPerSample = 16;
    const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
    const blockAlign = numChannels * (bitsPerSample / 8);
    const dataSize = bytes.length;

    const buffer = new ArrayBuffer(44);
    const view = new DataView(buffer);

    const writeString = (view: DataView, offset: number, string: string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
    };

    writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeString(view, 8, 'WAVE');
    writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitsPerSample, true);
    writeString(view, 36, 'data');
    view.setUint32(40, dataSize, true);

    const blob = new Blob([buffer, bytes], { type: 'audio/wav' });
    return URL.createObjectURL(blob);
  } catch (error) {
    console.error("Error generating speech:", error);
    throw error;
  }
};

export const diacritizeText = async (text: string) => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `قم بتشكيل النص العربي التالي تشكيلاً كاملاً ودقيقاً جداً (حركات الإعراب والبنية). أعد النص المشكل فقط بدون أي إضافات أو شروحات:\n\n${text}`,
    });
    return response.text || '';
  } catch (error) {
    console.error("Error diacritizing text:", error);
    throw error;
  }
};
