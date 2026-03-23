import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Car, Image as ImageIcon, Package, Upload, Loader2, Download, CheckCircle2, X, Sparkles, ArrowRight, Layers, Mic, Volume2, Type, Bot, CheckCircle, FileText, Palette, Newspaper, Briefcase, ShieldCheck } from 'lucide-react';
import { ai, generateSpeech, diacritizeText } from '../services/gemini';
import { runNilbornAgent, runProjectAdvisorAgent } from '../services/agent';
import { db, auth, collection, addDoc, handleFirestoreError, OperationType } from '../firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import JSZip from 'jszip';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const TABS = [
  { id: 'project-advisor', label: 'مستشار المشاريع', icon: Briefcase, description: 'تقييم احترافي لفكرة مشروعك مع قرار قاطع (نعم/لا)' },
  { id: 'nilborn-agent', label: 'باحث NILBORN', icon: Bot, description: 'نظام بحث متقدم يعتمد على 7 نماذج ذكاء اصطناعي قوية' },
  { id: 'image-gen', label: 'توليد الصور', icon: Palette, description: 'توليد صور فنية وإبداعية باستخدام الذكاء الاصطناعي' },
  { id: 'bg-remover', label: 'إزالة الخلفية', icon: ImageIcon, description: 'إزالة خلفية الصور بدقة عالية وبضغطة زر' },
  { id: 'news', label: 'الأخبار والنماذج', icon: Newspaper, description: 'آخر أخبار الذكاء الاصطناعي وتجربة النماذج الجديدة' },
  { id: 'car', label: 'تصوير السيارات', icon: Car, description: 'توليد 4 لقطات احترافية لسيارتك' },
  { id: 'product', label: 'استوديو المنتجات', icon: Package, description: 'تصميم صور احترافية لمنتجاتك' },
  { id: 'tts', label: 'التعليق الصوتي', icon: Mic, description: 'تحويل النصوص إلى تعليق صوتي بشري احترافي' },
  { id: 'tashkeel', label: 'تشكيل النصوص', icon: Type, description: 'تشكيل النصوص العربية بدقة عالية' },
];

const PRODUCT_BACKGROUNDS = [
  { id: 'white', label: 'أبيض نقي', prompt: 'pure white background, studio lighting, soft shadows' },
  { id: 'studio', label: 'استوديو احترافي', prompt: 'professional dark studio background, dramatic lighting, reflections' },
  { id: 'nature', label: 'طبيعة', prompt: 'beautiful natural outdoor background, sunlight, bokeh' },
  { id: 'marble', label: 'رخام فاخر', prompt: 'luxurious white marble surface background, elegant lighting' },
  { id: 'custom', label: 'خلفية مخصصة...', prompt: '' },
];

const CAR_PROMPTS = [
  "Professional automotive photography, front 3/4 angle, cinematic lighting, 8k resolution, photorealistic, highly detailed, showroom quality",
  "Professional automotive photography, side profile, motion blur background, dynamic lighting, 8k, highly detailed",
  "Professional automotive photography, rear 3/4 angle, dramatic sunset lighting, 8k, highly detailed, reflections",
  "Professional automotive photography, close up of the front grille and headlights, studio lighting, macro detail, 8k"
];

const getProductPrompts = (bgPrompt: string) => [
  `Professional e-commerce product photography, placed on a ${bgPrompt}, studio lighting, soft shadows, 8k resolution, highly detailed, front view, realistic integration`,
  `Professional e-commerce product photography, placed on a ${bgPrompt}, dramatic lighting, 8k resolution, highly detailed, slight angle, realistic integration`,
  `Professional e-commerce product photography, placed on a ${bgPrompt}, bright and airy lighting, 8k resolution, highly detailed, close up, realistic integration`,
  `Professional e-commerce product photography, placed on a ${bgPrompt}, cinematic lighting, 8k resolution, highly detailed, lifestyle shot, realistic integration`
];

interface ServicesProps {
  onNavigate: (view: 'home' | 'chat' | 'news' | 'image-gen' | 'services' | 'bg-remover') => void;
}

export default function Services({ onNavigate }: ServicesProps) {
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<string | null>(null);
  
  // Shared State
  const [sourceImage, setSourceImage] = useState<{ file: File; url: string; base64: string; mimeType: string } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  
  // Car & Product State
  const [generatedImages, setGeneratedImages] = useState<string[]>([]);
  
  // Product Specific State
  const [selectedBg, setSelectedBg] = useState(PRODUCT_BACKGROUNDS[0].id);
  const [customBgImage, setCustomBgImage] = useState<{ file: File; url: string; base64: string; mimeType: string } | null>(null);

  // TTS Specific State
  const [ttsText, setTtsText] = useState('');
  const [ttsVoice, setTtsVoice] = useState('Aoede');
  const [ttsAudioUrl, setTtsAudioUrl] = useState<string | null>(null);

  // Tashkeel Specific State
  const [tashkeelInput, setTashkeelInput] = useState('');
  const [tashkeelOutput, setTashkeelOutput] = useState('');

  // NILBORN Agent Specific State
  const [agentTopic, setAgentTopic] = useState('');
  const [agentAccuracy, setAgentAccuracy] = useState(90);
  const [agentLogs, setAgentLogs] = useState<{msg: string, isError?: boolean}[]>([]);
  const [agentResult, setAgentResult] = useState('');
  const agentLogsEndRef = useRef<HTMLDivElement>(null);

  // Project Advisor Specific State
  const [projectIdea, setProjectIdea] = useState('');
  const [projectLocation, setProjectLocation] = useState('');
  const [advisorLogs, setAdvisorLogs] = useState<{msg: string, isError?: boolean}[]>([]);
  const [advisorResult, setAdvisorResult] = useState('');
  const advisorLogsEndRef = useRef<HTMLDivElement>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const customBgInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => setUser(u));
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (activeTab === 'nilborn-agent') {
      agentLogsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
    if (activeTab === 'project-advisor') {
      advisorLogsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [agentLogs, advisorLogs, activeTab]);

  const saveToHistory = async (type: 'images' | 'audios' | 'reports' | 'searchResults', data: any) => {
    if (!user) return;
    try {
      await addDoc(collection(db, type), {
        uid: user.uid,
        ...data,
        createdAt: new Date().toISOString()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, type);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, isCustomBg = false) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64String = event.target?.result as string;
      const imageData = {
        file,
        url: URL.createObjectURL(file),
        base64: base64String.split(',')[1],
        mimeType: file.type,
      };

      if (isCustomBg) {
        setCustomBgImage(imageData);
      } else {
        setSourceImage(imageData);
        setGeneratedImages([]);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const generateGeminiImages = async (prompts: string[], customBgData?: any) => {
    if (!sourceImage) return;
    setIsProcessing(true);
    setError(null);
    setGeneratedImages([]);
    setProgress(10);

    try {
      const promises = prompts.map(async (promptText) => {
        const parts: any[] = [
          { inlineData: { data: sourceImage.base64, mimeType: sourceImage.mimeType } }
        ];

        if (customBgData) {
          parts.push({ inlineData: { data: customBgData.base64, mimeType: customBgData.mimeType } });
          parts.push({ text: `Professional e-commerce product photography. Place the product from the first image onto the background from the second image. Ensure realistic lighting, soft shadows, and perfect integration. ${promptText}` });
        } else {
          parts.push({ text: promptText });
        }

        const response = await ai.models.generateContent({
          model: 'gemini-2.5-flash-image',
          contents: { parts },
        });

        let imageUrl = '';
        if (response.candidates && response.candidates[0]?.content?.parts) {
          for (const part of response.candidates[0].content.parts) {
            if (part.inlineData) {
              imageUrl = `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
              break;
            }
          }
        }
        
        setProgress((prev) => prev + (90 / prompts.length));
        return imageUrl;
      });

      const results = await Promise.all(promises);
      const validImages = results.filter(Boolean) as string[];
      
      if (validImages.length === 0) {
        throw new Error('لم يتم توليد أي صور بنجاح.');
      }
      
      setGeneratedImages(validImages);
      
      if (user) {
        validImages.forEach(url => {
          saveToHistory('images', { prompt: activeTab === 'car' ? 'تصوير سيارة احترافي' : 'تصوير منتج احترافي', url });
        });
      }
    } catch (err: any) {
      console.error('Generation Error:', err);
      let errorMessage = err.message || 'حدث خطأ أثناء توليد الصور. يرجى المحاولة مرة أخرى.';
      if (errorMessage.includes('429') || errorMessage.includes('RESOURCE_EXHAUSTED')) {
        errorMessage = 'لقد تجاوزت الحد المسموح به حالياً (الباقة المجانية). يرجى الانتظار دقيقة والمحاولة مرة أخرى.';
      }
      setError(errorMessage);
    } finally {
      setIsProcessing(false);
      setProgress(0);
    }
  };

  const handleCarGeneration = () => {
    generateGeminiImages(CAR_PROMPTS);
  };

  const handleProductGeneration = () => {
    if (selectedBg === 'custom' && customBgImage) {
      generateGeminiImages([
        "Front view, highly detailed, 8k",
        "Slight angle, highly detailed, 8k",
        "Close up, highly detailed, 8k",
        "Lifestyle shot, highly detailed, 8k"
      ], customBgImage);
    } else {
      const bg = PRODUCT_BACKGROUNDS.find(b => b.id === selectedBg);
      if (bg) {
        generateGeminiImages(getProductPrompts(bg.prompt));
      }
    }
  };

  const handleGenerateTts = async () => {
    if (!ttsText.trim()) return;
    setIsProcessing(true);
    setError(null);
    try {
      const audioUrl = await generateSpeech(ttsText, ttsVoice);
      setTtsAudioUrl(audioUrl);
      if (user) {
        saveToHistory('audios', { text: ttsText, voice: ttsVoice, audioUrl });
      }
    } catch (err: any) {
      console.error('TTS Error:', err);
      if (err.message?.includes('429') || err.message?.includes('RESOURCE_EXHAUSTED')) {
        setError('لقد تجاوزت الحد المسموح به حالياً (الباقة المجانية). يرجى الانتظار دقيقة والمحاولة مرة أخرى.');
      } else {
        setError(err.message || 'حدث خطأ أثناء توليد الصوت.');
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleTashkeel = async () => {
    if (!tashkeelInput.trim()) return;
    setIsProcessing(true);
    setError(null);
    setTashkeelOutput('');
    try {
      const result = await diacritizeText(tashkeelInput);
      setTashkeelOutput(result);
    } catch (err: any) {
      console.error('Tashkeel Error:', err);
      setError('حدث خطأ أثناء تشكيل النص. يرجى المحاولة مرة أخرى.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAgentRun = async () => {
    if (!agentTopic.trim()) return;
    setIsProcessing(true);
    setError(null);
    setAgentLogs([]);
    setAgentResult('');
    try {
      const result = await runNilbornAgent(agentTopic, agentAccuracy, (msg, isError) => {
        setAgentLogs(prev => [...prev, { msg, isError }]);
      });
      setAgentResult(result);
      if (user) {
        saveToHistory('searchResults', { topic: agentTopic, content: result });
      }
    } catch (err: any) {
      console.error('Agent Error:', err);
      let errorMessage = 'حدث خطأ أثناء معالجة البحث.';
      if (err.message?.includes('429') || err.message?.includes('RESOURCE_EXHAUSTED')) {
        errorMessage = 'لقد تجاوزت الحد المسموح به حالياً (الباقة المجانية). يرجى الانتظار دقيقة والمحاولة مرة أخرى.';
      }
      setAgentLogs(prev => [...prev, { msg: errorMessage, isError: true }]);
      setError(errorMessage);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAdvisorRun = async () => {
    if (!projectIdea.trim() || !projectLocation.trim()) return;
    setIsProcessing(true);
    setError(null);
    setAdvisorLogs([]);
    setAdvisorResult('');
    try {
      const result = await runProjectAdvisorAgent(projectIdea, projectLocation, (msg, isError) => {
        setAdvisorLogs(prev => [...prev, { msg, isError }]);
      });
      setAdvisorResult(result);
      if (user) {
        saveToHistory('reports', { idea: projectIdea, location: projectLocation, content: result });
      }
    } catch (err: any) {
      console.error('Advisor Error:', err);
      let errorMessage = 'حدث خطأ أثناء تحليل المشروع.';
      if (err.message?.includes('429') || err.message?.includes('RESOURCE_EXHAUSTED')) {
        errorMessage = 'لقد تجاوزت الحد المسموح به حالياً (الباقة المجانية). يرجى الانتظار دقيقة والمحاولة مرة أخرى.';
      }
      setAdvisorLogs(prev => [...prev, { msg: errorMessage, isError: true }]);
      setError(errorMessage);
    } finally {
      setIsProcessing(false);
    }
  };

  const downloadImage = (url: string, filename: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const downloadAllImages = async () => {
    if (generatedImages.length === 0) return;
    
    setIsProcessing(true);
    try {
      const zip = new JSZip();
      
      generatedImages.forEach((url, idx) => {
        // Extract base64 data from data URL
        const base64Data = url.split(',')[1];
        zip.file(`${activeTab}-image-${idx + 1}.png`, base64Data, { base64: true });
      });
      
      const content = await zip.generateAsync({ type: 'blob' });
      const zipUrl = URL.createObjectURL(content);
      
      const a = document.createElement('a');
      a.href = zipUrl;
      a.download = `${activeTab}-collection.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(zipUrl);
    } catch (err) {
      console.error('Error creating zip:', err);
      setError('حدث خطأ أثناء تجميع الصور للتحميل.');
    } finally {
      setIsProcessing(false);
    }
  };

  const renderUploadArea = (isCustomBg = false) => {
    const currentImage = isCustomBg ? customBgImage : sourceImage;
    const title = isCustomBg ? 'ارفع صورة الخلفية' : 'ارفع الصورة هنا';
    
    return (
      <div 
        onClick={() => isCustomBg ? customBgInputRef.current?.click() : fileInputRef.current?.click()}
        className={cn(
          "relative flex flex-col items-center justify-center w-full h-64 border-2 border-dashed rounded-3xl cursor-pointer transition-all overflow-hidden group",
          currentImage ? "border-purple-500/50 bg-purple-500/5" : "border-white/10 hover:border-purple-500/50 hover:bg-white/5 bg-zinc-900/50"
        )}
      >
        {currentImage ? (
          <>
            <img src={currentImage.url} alt="Uploaded" className="absolute inset-0 w-full h-full object-contain p-2 opacity-50 group-hover:opacity-30 transition-opacity" />
            <div className="relative z-10 flex flex-col items-center gap-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-400" />
              <span className="text-white font-medium">تم رفع الصورة بنجاح</span>
              <span className="text-xs text-zinc-400">انقر لتغيير الصورة</span>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center pt-5 pb-6">
            <div className="p-4 bg-white/5 rounded-full mb-4 group-hover:scale-110 transition-transform">
              <Upload className="w-8 h-8 text-zinc-400 group-hover:text-purple-400 transition-colors" />
            </div>
            <p className="mb-2 text-sm text-zinc-300 font-medium">{title}</p>
            <p className="text-xs text-zinc-500">PNG, JPG أو WEBP (الحد الأقصى 5MB)</p>
          </div>
        )}
        <input 
          ref={isCustomBg ? customBgInputRef : fileInputRef}
          type="file" 
          className="hidden" 
          accept="image/*" 
          onChange={(e) => handleImageUpload(e, isCustomBg)} 
        />
      </div>
    );
  };

  const renderGeneratedImages = () => {
    if (generatedImages.length === 0) return null;
    return (
      <div className="mt-8 space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-white">النتائج ({generatedImages.length})</h3>
          <button 
            onClick={downloadAllImages}
            disabled={isProcessing}
            className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:bg-zinc-800 text-white rounded-xl font-medium transition-colors text-sm"
          >
            <Layers className="w-4 h-4" />
            <span>تحميل الكل (ZIP)</span>
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {generatedImages.map((url, idx) => (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: idx * 0.1 }}
              key={idx} 
              className="relative group rounded-2xl overflow-hidden bg-zinc-950 border border-white/10 aspect-[4/3] flex items-center justify-center"
            >
              <img src={url} alt={`Generated ${idx + 1}`} className="max-w-full max-h-full object-contain p-2" />
              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-sm">
                <button 
                  onClick={() => downloadImage(url, `generated-${activeTab}-${idx + 1}.png`)}
                  className="flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-full backdrop-blur-md transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>تحميل الصورة</span>
                </button>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    );
  };

  // Render Main Menu
  if (activeTab === null) {
    return (
      <div className="min-h-[calc(100vh-4rem)] max-w-5xl mx-auto w-full p-4 sm:p-6 lg:p-8 pb-20">
        <div className="text-center space-y-4 pt-4 mb-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-400 text-sm font-medium mb-2"
          >
            <Sparkles className="w-4 h-4" />
            <span>أدوات احترافية</span>
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-3xl sm:text-4xl font-bold text-white tracking-tight"
          >
            خدمات <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500">إضافية</span>
          </motion.h1>
          <p className="text-zinc-400 max-w-xl mx-auto">
            مجموعة من الأدوات الذكية لتسهيل عملك، من تصوير المنتجات والسيارات إلى إزالة الخلفيات بضغطة زر.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
          {TABS.map((tab, idx) => (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
              key={tab.id}
              className="bg-zinc-900/40 border border-white/10 rounded-3xl p-6 flex flex-col items-center text-center hover:bg-zinc-800/60 hover:border-purple-500/30 transition-all duration-300 group"
            >
              <div className="w-16 h-16 rounded-2xl bg-purple-500/10 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                <tab.icon className="w-8 h-8 text-purple-400" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3">{tab.label}</h3>
              <p className="text-zinc-400 text-sm mb-8 flex-grow leading-relaxed">
                {tab.description}
              </p>
              <button
                onClick={() => {
                  if (['image-gen', 'bg-remover', 'news'].includes(tab.id)) {
                    onNavigate(tab.id as any);
                  } else {
                    setActiveTab(tab.id);
                  }
                }}
                className="w-full py-3 bg-white/5 hover:bg-purple-600 text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-2 group-hover:bg-purple-600"
              >
                <span>ابدأ الآن</span>
                <ArrowRight className="w-4 h-4 rotate-180" />
              </button>
            </motion.div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] max-w-5xl mx-auto w-full p-4 sm:p-6 lg:p-8 pb-20">
      
      {/* Header with Back Button */}
      <div className="flex items-center justify-between mb-8">
        <button 
          onClick={() => {
            setActiveTab(null);
            setGeneratedImages([]);
            setSourceImage(null);
            setError(null);
          }}
          className="flex items-center gap-2 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-xl transition-colors text-sm font-medium border border-white/5"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة للقائمة</span>
        </button>
        
        <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 text-sm font-medium">
          {TABS.find(t => t.id === activeTab)?.icon && (() => {
            const Icon = TABS.find(t => t.id === activeTab)!.icon;
            return <Icon className="w-4 h-4" />;
          })()}
          <span>{TABS.find(t => t.id === activeTab)?.label}</span>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="bg-zinc-900/40 border border-white/10 rounded-3xl p-6 sm:p-8 backdrop-blur-xl">
        <div className="max-w-2xl mx-auto space-y-8">
          
          {/* Service Description */}
          <div className="text-center">
            <h2 className="text-2xl font-bold text-white mb-2">
              {TABS.find(t => t.id === activeTab)?.label}
            </h2>
            <p className="text-zinc-400 text-sm">
              {TABS.find(t => t.id === activeTab)?.description}
            </p>
          </div>

          {/* TTS Area */}
          {activeTab === 'tts' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">النص المراد تحويله</label>
                <textarea
                  value={ttsText}
                  onChange={(e) => setTtsText(e.target.value)}
                  placeholder="اكتب النص هنا باللغة العربية أو الإنجليزية..."
                  className="w-full h-32 bg-zinc-900/50 border border-white/10 rounded-xl p-4 text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 resize-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">اختر الصوت</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {[
                    { id: 'Aoede', label: 'صوت 1 (Aoede)' },
                    { id: 'Charon', label: 'صوت 2 (Charon)' },
                    { id: 'Fenrir', label: 'صوت 3 (Fenrir)' },
                    { id: 'Kore', label: 'صوت 4 (Kore)' },
                    { id: 'Puck', label: 'صوت 5 (Puck)' },
                    { id: 'Zephyr', label: 'صوت 6 (Zephyr)' },
                  ].map(voice => (
                    <button
                      key={voice.id}
                      onClick={() => setTtsVoice(voice.id)}
                      className={cn(
                        "px-4 py-3 rounded-xl text-sm font-medium transition-colors border",
                        ttsVoice === voice.id
                          ? "bg-purple-600/20 border-purple-500 text-purple-300"
                          : "bg-zinc-900/50 border-white/5 text-zinc-400 hover:bg-zinc-800"
                      )}
                    >
                      {voice.label}
                    </button>
                  ))}
                </div>
              </div>
              
              {error && (
                <div className="w-full p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400 text-sm text-center">
                  {error}
                </div>
              )}

              <button
                onClick={handleGenerateTts}
                disabled={isProcessing || !ttsText.trim()}
                className="w-full py-4 bg-purple-600 hover:bg-purple-500 disabled:bg-zinc-800 text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-2 shadow-xl"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>جاري توليد الصوت...</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-5 h-5" />
                    <span>توليد المقطع الصوتي</span>
                  </>
                )}
              </button>

              {ttsAudioUrl && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-8 p-6 bg-zinc-900/50 border border-white/10 rounded-2xl space-y-4">
                  <h3 className="text-lg font-medium text-white">النتيجة:</h3>
                  <audio controls src={ttsAudioUrl} className="w-full rounded-xl" />
                  <button
                    onClick={() => downloadImage(ttsAudioUrl, 'voiceover.wav')}
                    className="w-full py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>تحميل المقطع الصوتي (WAV)</span>
                  </button>
                </motion.div>
              )}
            </motion.div>
          )}

          {/* Tashkeel Area */}
          {activeTab === 'tashkeel' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">النص الأصلي (بدون تشكيل)</label>
                <textarea
                  value={tashkeelInput}
                  onChange={(e) => setTashkeelInput(e.target.value)}
                  placeholder="اكتب أو الصق النص العربي هنا..."
                  className="w-full h-40 bg-zinc-900/50 border border-white/10 rounded-xl p-4 text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 resize-none"
                  dir="rtl"
                />
              </div>

              {error && (
                <div className="w-full p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400 text-sm text-center">
                  {error}
                </div>
              )}

              <button
                onClick={handleTashkeel}
                disabled={isProcessing || !tashkeelInput.trim()}
                className="w-full py-4 bg-purple-600 hover:bg-purple-500 disabled:bg-zinc-800 text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-2 shadow-xl"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>جاري التشكيل...</span>
                  </>
                ) : (
                  <>
                    <Type className="w-5 h-5" />
                    <span>تشكيل النص</span>
                  </>
                )}
              </button>

              {tashkeelOutput && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-8 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-sm font-medium text-emerald-400">النص المُشكّل</label>
                    <button
                      onClick={() => navigator.clipboard.writeText(tashkeelOutput)}
                      className="text-xs text-zinc-400 hover:text-white transition-colors"
                    >
                      نسخ النص
                    </button>
                  </div>
                  <div className="w-full min-h-[10rem] bg-emerald-900/10 border border-emerald-500/20 rounded-xl p-4 text-white text-lg leading-relaxed whitespace-pre-wrap" dir="rtl">
                    {tashkeelOutput}
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}

          {/* NILBORN Agent Area */}
          {activeTab === 'nilborn-agent' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
              <div className="bg-blue-500/10 border border-blue-500/20 rounded-2xl p-4 mb-6">
                <h4 className="text-blue-400 font-medium mb-2 flex items-center gap-2">
                  <Bot className="w-5 h-5" />
                  كيف يعمل باحث NILBORN؟
                </h4>
                <p className="text-sm text-zinc-300 leading-relaxed">
                  يقوم هذا النظام بتكليف 4 نماذج ذكاء اصطناعي (GPT-OSS, GLM-4.5, Qwen3, Gemini) بالبحث عن موضوعك في نفس الوقت. ثم يقوم نموذج خامس بتجميع أبحاثهم في تقرير واحد، وأخيراً يقوم "المدقق" بمراجعة التقرير. إذا كانت دقة التقرير أقل من 90%، يرفضه المدقق ويطلب إعادة صياغته!
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-300 mb-2">موضوع البحث</label>
                <input
                  type="text"
                  value={agentTopic}
                  onChange={(e) => setAgentTopic(e.target.value)}
                  placeholder="اكتب موضوع البحث هنا (مثال: تأثير الذكاء الاصطناعي على الطب)..."
                  className="w-full bg-zinc-900/50 border border-white/10 rounded-xl p-4 text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  dir="rtl"
                />
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-medium text-zinc-300">نسبة الدقة المطلوبة</label>
                  <span className="text-purple-400 font-bold">{agentAccuracy}%</span>
                </div>
                <input
                  type="range"
                  min="90"
                  max="99.9"
                  step="0.1"
                  value={agentAccuracy}
                  onChange={(e) => setAgentAccuracy(parseFloat(e.target.value))}
                  className="w-full h-2 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-purple-500"
                />
                <div className="flex justify-between text-[10px] text-zinc-500 px-1">
                  <span>90% (سريع)</span>
                  <span>95% (متوازن)</span>
                  <span>99.9% (دقة قصوى)</span>
                </div>
              </div>

              {error && (
                <div className="w-full p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400 text-sm text-center">
                  {error}
                </div>
              )}

              <button
                onClick={handleAgentRun}
                disabled={isProcessing || !agentTopic.trim()}
                className="w-full py-4 bg-blue-600 hover:bg-blue-500 disabled:bg-zinc-800 text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-2 shadow-xl"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>جاري البحث والتحليل...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    <span>بدء البحث الشامل</span>
                  </>
                )}
              </button>

              {/* Agent Terminal Logs */}
              {(agentLogs.length > 0 || isProcessing) && (
                <div className="mt-8 bg-black border border-white/10 rounded-2xl p-4 font-mono text-sm h-64 overflow-y-auto custom-scrollbar">
                  {agentLogs.map((log, idx) => (
                    <motion.div
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      key={idx}
                      className={cn(
                        "mb-2 whitespace-pre-wrap",
                        log.isError ? "text-red-400" : log.msg.includes('✅') || log.msg.includes('🎉') ? "text-emerald-400" : log.msg.includes('⚠️') ? "text-yellow-400" : "text-zinc-300"
                      )}
                      dir="rtl"
                    >
                      {log.msg}
                    </motion.div>
                  ))}
                  {isProcessing && (
                    <div className="text-zinc-500 animate-pulse mt-2">_</div>
                  )}
                  <div ref={agentLogsEndRef} />
                </div>
              )}

              {/* Final Dashboard Result */}
              {agentResult && !isProcessing && (
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mt-8 bg-zinc-900/80 border border-emerald-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-emerald-900/10">
                  <div className="flex items-center gap-4 mb-8 border-b border-white/10 pb-6">
                    <div className="p-4 bg-emerald-500/10 rounded-2xl border border-emerald-500/20">
                      <CheckCircle className="w-8 h-8 text-emerald-400" />
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold text-white mb-1">لوحة معلومات البحث</h3>
                      <p className="text-emerald-400 text-sm font-medium flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" />
                        تم التحقق والاعتماد من قبل المدقق (الدقة &gt; 90%)
                      </p>
                    </div>
                  </div>
                  <div className="markdown-body prose prose-invert max-w-none prose-emerald prose-headings:text-white prose-a:text-emerald-400 prose-strong:text-emerald-300" dir="rtl">
                    <Markdown remarkPlugins={[remarkGfm]}>{agentResult}</Markdown>
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}

          {/* Project Advisor Area */}
          {activeTab === 'project-advisor' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
              <div className="bg-purple-500/10 border border-purple-500/20 rounded-2xl p-4 mb-6">
                <h4 className="text-purple-400 font-medium mb-2 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5" />
                  مستشار المشاريع الاستراتيجي
                </h4>
                <p className="text-sm text-zinc-300 leading-relaxed">
                  هذا النظام حساس جداً، حيث يقوم بتحليل فكرتك من 4 جوانب (السوق، القانون، المخاطر، والمالية) ليعطيك قراراً قاطعاً بالبدء أو التراجع.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="block text-sm font-medium text-zinc-300 mb-2">وصف فكرة المشروع</label>
                  <textarea
                    value={projectIdea}
                    onChange={(e) => setProjectIdea(e.target.value)}
                    placeholder="اشرح فكرتك بالتفصيل هنا..."
                    className="w-full h-32 bg-zinc-900/50 border border-white/10 rounded-xl p-4 text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 resize-none"
                    dir="rtl"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zinc-300 mb-2">المنطقة / الدولة</label>
                  <input
                    type="text"
                    value={projectLocation}
                    onChange={(e) => setProjectLocation(e.target.value)}
                    placeholder="مثال: الجزائر، السعودية، دبي..."
                    className="w-full bg-zinc-900/50 border border-white/10 rounded-xl p-4 text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                    dir="rtl"
                  />
                </div>
              </div>

              {error && (
                <div className="w-full p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400 text-sm text-center">
                  {error}
                </div>
              )}

              <button
                onClick={handleAdvisorRun}
                disabled={isProcessing || !projectIdea.trim() || !projectLocation.trim()}
                className="w-full py-4 bg-purple-600 hover:bg-purple-500 disabled:bg-zinc-800 text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-2 shadow-xl"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>جاري التحليل الاستراتيجي...</span>
                  </>
                ) : (
                  <>
                    <Briefcase className="w-5 h-5" />
                    <span>تحليل الجدوى والقرار النهائي</span>
                  </>
                )}
              </button>

              {/* Advisor Terminal Logs */}
              {(advisorLogs.length > 0 || isProcessing) && (
                <div className="mt-8 bg-black border border-white/10 rounded-2xl p-4 font-mono text-sm h-64 overflow-y-auto custom-scrollbar">
                  {advisorLogs.map((log, idx) => (
                    <motion.div
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      key={idx}
                      className={cn(
                        "mb-2 whitespace-pre-wrap",
                        log.isError ? "text-red-400" : log.msg.includes('📊') || log.msg.includes('⚖️') || log.msg.includes('⚠️') || log.msg.includes('💰') || log.msg.includes('🎉') ? "text-purple-400" : "text-zinc-300"
                      )}
                      dir="rtl"
                    >
                      {log.msg}
                    </motion.div>
                  ))}
                  {isProcessing && (
                    <div className="text-zinc-500 animate-pulse mt-2">_</div>
                  )}
                  <div ref={advisorLogsEndRef} />
                </div>
              )}

              {/* Final Advisor Result */}
              {advisorResult && !isProcessing && (
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mt-8 bg-zinc-900/80 border border-purple-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-purple-900/10">
                  <div className="flex items-center gap-4 mb-8 border-b border-white/10 pb-6">
                    <div className="p-4 bg-purple-500/10 rounded-2xl border border-purple-500/20">
                      <ShieldCheck className="w-8 h-8 text-purple-400" />
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold text-white mb-1">التقرير الاستراتيجي النهائي</h3>
                      <p className="text-purple-400 text-sm font-medium">قرار استشاري مبني على تحليل متعدد النماذج</p>
                    </div>
                  </div>
                  <div className="markdown-body prose prose-invert max-w-none prose-purple prose-headings:text-white prose-a:text-purple-400 prose-strong:text-purple-300" dir="rtl">
                    <Markdown remarkPlugins={[remarkGfm]}>{advisorResult}</Markdown>
                  </div>
                </motion.div>
              )}
            </motion.div>
          )}

          {/* Upload Area */}
          {activeTab !== 'tts' && activeTab !== 'tashkeel' && activeTab !== 'nilborn-agent' && activeTab !== 'project-advisor' && renderUploadArea()}

          {/* Product Specific Controls */}
          {activeTab === 'product' && sourceImage && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="space-y-4"
            >
              <label className="block text-sm font-medium text-zinc-300 mb-2">اختر الخلفية المناسبة للمنتج:</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {PRODUCT_BACKGROUNDS.map((bg) => (
                  <button
                    key={bg.id}
                    onClick={() => setSelectedBg(bg.id)}
                    className={cn(
                      "px-4 py-3 rounded-xl text-sm font-medium transition-all border text-center",
                      selectedBg === bg.id
                        ? "bg-purple-500/20 border-purple-500/50 text-purple-300"
                        : "bg-zinc-900/50 border-white/5 text-zinc-400 hover:bg-zinc-800"
                    )}
                  >
                    {bg.label}
                  </button>
                ))}
              </div>
              
              {selectedBg === 'custom' && (
                <div className="mt-4">
                  {renderUploadArea(true)}
                </div>
              )}
            </motion.div>
          )}

          {/* Action Button */}
          {sourceImage && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center gap-4"
            >
              {error && (
                <div className="w-full p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-red-400 text-sm text-center">
                  {error}
                </div>
              )}

              <button
                onClick={() => {
                  if (activeTab === 'car') handleCarGeneration();
                  else if (activeTab === 'product') handleProductGeneration();
                }}
                disabled={isProcessing || (activeTab === 'product' && selectedBg === 'custom' && !customBgImage)}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-8 py-4 bg-white text-black hover:bg-zinc-200 disabled:bg-zinc-800 disabled:text-zinc-500 rounded-2xl font-bold transition-colors shadow-xl"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>جاري المعالجة... {progress > 0 ? `${Math.round(progress)}%` : ''}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    <span>
                      {activeTab === 'car' ? 'توليد 4 لقطات احترافية' : 'تصميم 4 صور للمنتج'}
                    </span>
                  </>
                )}
              </button>
            </motion.div>
          )}

          {(activeTab === 'car' || activeTab === 'product') && renderGeneratedImages()}

        </div>
      </div>
    </div>
  );
}
