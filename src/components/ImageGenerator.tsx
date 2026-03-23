import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Send, Loader2, ChevronDown, Download, Image as ImageIcon, Sparkles } from 'lucide-react';
import { ai, aiFallback } from '../services/gemini';
import { callPollinationsImage } from '../services/pollinations';
import { db, auth, collection, addDoc, handleFirestoreError, OperationType } from '../firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

declare global {
  interface Window {
    aistudio?: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

declare const process: {
  env: {
    API_KEY?: string;
  };
};

const IMAGE_MODELS = [
  {
    id: 'gemini-2.5-flash-image',
    name: 'Gemini 2.5 Image',
    description: 'سريع وموثوق لتوليد الصور العامة.',
  },
  {
    id: 'gemini-3.1-flash-image-preview',
    name: 'Gemini 3.1 Image Pro',
    description: 'جودة احترافية ودقة عالية جداً.',
  }
];

interface GenerationItem {
  id: string;
  prompt: string;
  imageUrl?: string;
  isGenerating: boolean;
  error?: string;
}

export default function ImageGenerator() {
  const [user, setUser] = useState<User | null>(null);
  const [history, setHistory] = useState<GenerationItem[]>([]);
  const [input, setInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedModel, setSelectedModel] = useState(IMAGE_MODELS[0].id);
  const [isModelDropdownOpen, setIsModelDropdownOpen] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => setUser(u));
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [history]);

  const saveToFirestore = async (prompt: string, imageUrl: string) => {
    if (!user) return;
    try {
      await addDoc(collection(db, 'images'), {
        uid: user.uid,
        prompt,
        imageUrl,
        createdAt: new Date().toISOString()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'images');
    }
  };

  const handleGenerate = async () => {
    if (!input.trim() || isGenerating) return;

    const currentPrompt = input.trim();
    setInput('');
    setIsGenerating(true);

    const newItemId = Date.now().toString();
    setHistory((prev) => [
      ...prev,
      { id: newItemId, prompt: currentPrompt, isGenerating: true }
    ]);

    try {
      let generatedImageUrl = '';
      const modelInfo = IMAGE_MODELS.find(m => m.id === selectedModel);
      const isPollinations = (modelInfo as any)?.isPollinations;

      const tryGenerate = async (modelId: string, useFallbackKey: boolean = false) => {
        const currentAi = useFallbackKey ? aiFallback : ai;
        const response = await currentAi.models.generateContent({
          model: modelId,
          contents: {
            parts: [{ text: currentPrompt }],
          },
          config: {
            imageConfig: {
              aspectRatio: '1:1',
            }
          },
        });

        if (response.candidates && response.candidates[0]?.content?.parts) {
          for (const part of response.candidates[0].content.parts) {
            if (part.inlineData) {
              return `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
            }
          }
        }
        return '';
      };

      if (isPollinations) {
        generatedImageUrl = await callPollinationsImage(currentPrompt, selectedModel);
      } else {
        try {
          // Try primary model with primary key
          generatedImageUrl = await tryGenerate(selectedModel);
          
          if (!generatedImageUrl) {
            // Try primary model with fallback key
            generatedImageUrl = await tryGenerate(selectedModel, true);
          }

          if (!generatedImageUrl) {
            // Try fallback model (the other one in IMAGE_MODELS)
            const fallbackModel = IMAGE_MODELS.find(m => m.id !== selectedModel)?.id;
            if (fallbackModel) {
              generatedImageUrl = await tryGenerate(fallbackModel);
            }
          }
        } catch (innerError) {
          console.warn('Primary generation failed, trying fallback...', innerError);
          // Try fallback model as last resort
          const fallbackModel = IMAGE_MODELS.find(m => m.id !== selectedModel)?.id;
          if (fallbackModel) {
            try {
              generatedImageUrl = await tryGenerate(fallbackModel, true);
            } catch (finalError) {
              console.error('All generation attempts failed:', finalError);
            }
          }
        }
      }

      if (generatedImageUrl) {
        setHistory((prev) =>
          prev.map((item) =>
            item.id === newItemId
              ? { ...item, imageUrl: generatedImageUrl, isGenerating: false }
              : item
          )
        );
        if (user) {
          saveToFirestore(currentPrompt, generatedImageUrl);
        }
      } else {
        throw new Error('لم يتم العثور على صورة في الرد.');
      }
    } catch (error: any) {
      console.error('Image Generation Error:', error);
      let errorMessage = error.message || 'عذراً، حدث خطأ أثناء توليد الصورة. يرجى المحاولة بوصف مختلف.';
      
      if (errorMessage.includes('429') || errorMessage.includes('RESOURCE_EXHAUSTED')) {
        errorMessage = 'لقد تجاوزت الحد المسموح به حالياً (الباقة المجانية). يرجى الانتظار دقيقة والمحاولة مرة أخرى.';
      }

      setHistory((prev) =>
        prev.map((item) =>
          item.id === newItemId
            ? { ...item, error: errorMessage, isGenerating: false }
            : item
        )
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleGenerate();
    }
  };

  const downloadImage = (url: string, prompt: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = `generated-${prompt.substring(0, 20)}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const currentModel = IMAGE_MODELS.find((m) => m.id === selectedModel);
  const isCurrentPollinations = (currentModel as any)?.isPollinations;

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] max-w-3xl mx-auto w-full relative bg-zinc-950">
      
      {/* Background Watermark */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0 overflow-hidden">
        <div className="relative flex items-center justify-center opacity-[0.03]">
          <div className="absolute w-[300px] h-[300px] bg-purple-500 rounded-full blur-[100px]" />
          <ImageIcon className="w-[20rem] h-[20rem] text-purple-500 relative z-10 drop-shadow-2xl" />
        </div>
      </div>

      {/* Header / Model Selector */}
      <div className="absolute top-0 left-0 right-0 flex justify-center p-4 z-20 pointer-events-none">
        <div className="relative pointer-events-auto">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setIsModelDropdownOpen(!isModelDropdownOpen)}
            className={cn(
              "flex items-center gap-2 px-5 py-2.5 bg-zinc-900/90 backdrop-blur-md rounded-full border shadow-lg text-sm font-medium transition-colors hover:bg-zinc-800/90",
              isCurrentPollinations ? "border-red-500/50 text-red-400" : "border-white/10 text-zinc-200"
            )}
          >
            <Sparkles className={cn("w-4 h-4", isCurrentPollinations ? "text-red-400" : "text-purple-400")} />
            {currentModel?.name}
            <ChevronDown className={cn("w-4 h-4 transition-transform", isModelDropdownOpen && "rotate-180")} />
          </motion.button>

          <AnimatePresence>
            {isModelDropdownOpen && (
              <motion.div
                initial={{ opacity: 0, y: -10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.95 }}
                transition={{ duration: 0.2 }}
                className="absolute top-full mt-3 w-64 left-1/2 -translate-x-1/2 bg-zinc-900/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl overflow-hidden"
              >
                {IMAGE_MODELS.map((model) => {
                  const isPollinations = (model as any).isPollinations;
                  return (
                    <button
                      key={model.id}
                      onClick={() => {
                        setSelectedModel(model.id);
                        setIsModelDropdownOpen(false);
                      }}
                      className={cn(
                        "w-full text-right px-4 py-3 hover:bg-zinc-800/80 transition-colors flex flex-col gap-1 border-b border-white/5 last:border-0",
                        selectedModel === model.id ? (isPollinations ? "bg-red-500/10" : "bg-purple-500/10") : ""
                      )}
                    >
                      <span className={cn(
                        "font-bold text-sm", 
                        selectedModel === model.id 
                          ? (isPollinations ? "text-red-400" : "text-purple-400") 
                          : (isPollinations ? "text-red-500/70" : "text-zinc-200")
                      )}>
                        {model.name}
                      </span>
                      <span className="text-xs text-zinc-500">{model.description}</span>
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* History Area */}
      <div className="flex-1 overflow-y-auto p-4 pt-24 pb-6 space-y-8 z-10 custom-scrollbar">
        {history.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center opacity-50">
            <ImageIcon className="w-16 h-16 mb-4 text-zinc-500" />
            <p className="text-zinc-400 text-lg">أخبرني بما تتخيله، وسأقوم برسمه لك!</p>
            <p className="text-zinc-500 text-sm mt-2">مثال: "قطة صغيرة ترتدي قبعة رائد فضاء على سطح المريخ"</p>
          </div>
        ) : (
          history.map((item) => (
            <div key={item.id} className="flex flex-col gap-4 w-full">
              {/* User Prompt */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col gap-1 max-w-[85%] mr-auto"
              >
                <div className="px-5 py-3 text-[15px] leading-relaxed shadow-sm bg-purple-600 text-white rounded-3xl rounded-tl-sm">
                  <p className="whitespace-pre-wrap">{item.prompt}</p>
                </div>
              </motion.div>

              {/* AI Response (Image or Loading) */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col gap-1 max-w-[85%] ml-auto"
              >
                <div className="p-2 bg-zinc-800/90 backdrop-blur-sm rounded-3xl rounded-tr-sm border border-white/5 shadow-sm">
                  {item.isGenerating ? (
                    <div className="flex flex-col items-center justify-center p-8 gap-4 min-w-[200px] min-h-[200px]">
                      <Loader2 className="w-8 h-8 text-purple-400 animate-spin" />
                      <span className="text-sm text-zinc-400 animate-pulse">جاري رسم خيالك...</span>
                    </div>
                  ) : item.error ? (
                    <div className="p-4 text-red-400 text-sm text-center">
                      {item.error}
                    </div>
                  ) : item.imageUrl ? (
                    <div className="relative group overflow-hidden rounded-2xl">
                      <img 
                        src={item.imageUrl} 
                        alt={item.prompt} 
                        className="w-full h-auto max-h-[400px] object-contain bg-zinc-900 rounded-2xl"
                      />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4 backdrop-blur-sm">
                        <button 
                          onClick={() => downloadImage(item.imageUrl!, item.prompt)}
                          className="p-3 bg-white/10 hover:bg-white/20 text-white rounded-full backdrop-blur-md transition-colors"
                          title="تحميل الصورة"
                        >
                          <Download className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              </motion.div>
            </div>
          ))
        )}
        <div ref={scrollRef} />
      </div>

      {/* Input Area */}
      <div className="p-4 bg-zinc-950/80 backdrop-blur-xl border-t border-white/5 z-20">
        <div className="flex items-end gap-2">
          <div className="flex-1 relative">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="صف الصورة التي تريد توليدها... 🎨"
              className="w-full bg-zinc-900 border border-white/10 rounded-3xl py-3.5 px-5 text-[15px] text-white placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-purple-500/50 resize-none min-h-[52px] max-h-[150px] custom-scrollbar shadow-inner"
              rows={Math.min(5, input.split('\n').length || 1)}
              dir="rtl"
            />
            <AnimatePresence>
              {input.trim() && (
                <motion.button
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  onClick={handleGenerate}
                  disabled={isGenerating}
                  className="absolute left-2 bottom-2 p-2 bg-purple-600 text-white rounded-full hover:bg-purple-500 disabled:bg-zinc-800 disabled:text-zinc-500 transition-colors shadow-md"
                >
                  {isGenerating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4 rotate-180" />
                  )}
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
