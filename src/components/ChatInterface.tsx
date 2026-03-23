import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Send, Loader2, ChevronDown, Camera, ImageIcon, ThumbsUp, ThumbsDown, X, PlusCircle, Save } from 'lucide-react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ai, MODELS } from '../services/gemini';
import { callOpenRouter } from '../services/openrouter';
import { callPollinationsText } from '../services/pollinations';
import { db, auth, collection, addDoc, updateDoc, doc, handleFirestoreError, OperationType } from '../firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface Attachment {
  file: File;
  url: string;
  type: 'image' | 'video';
  mimeType: string;
  base64: string;
}

interface Message {
  id: string;
  role: 'user' | 'model';
  text: string;
  isStreaming?: boolean;
  attachment?: Attachment;
  timestamp: string;
}

const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      resolve(result.split(',')[1]);
    };
    reader.onerror = (error) => reject(error);
  });
};

const formatTime = () => {
  const now = new Date();
  return now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
};

export default function ChatInterface() {
  const [user, setUser] = useState<User | null>(null);
  const [chatId, setChatId] = useState<string | null>(null);
  const [chatTitle, setChatTitle] = useState('محادثة جديدة');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'model',
      text: 'مرحبا بيك 😊',
      timestamp: formatTime(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [selectedModel, setSelectedModel] = useState(MODELS[0].id);
  const [isModelDropdownOpen, setIsModelDropdownOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attachment, setAttachment] = useState<Attachment | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => setUser(u));
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const startNewChat = () => {
    setMessages([{ id: 'welcome', role: 'model', text: 'مرحبا بيك 😊', timestamp: formatTime() }]);
    setChatId(null);
    setChatTitle('محادثة جديدة');
  };

  const saveToFirestore = async (updatedMessages: Message[]) => {
    if (!user) return;

    const chatData = {
      uid: user.uid,
      title: chatTitle,
      messages: updatedMessages.map(m => ({
        role: m.role === 'model' ? 'assistant' : 'user',
        content: m.text,
        timestamp: m.timestamp
      })),
      updatedAt: new Date().toISOString()
    };

    try {
      if (chatId) {
        await updateDoc(doc(db, 'chats', chatId), chatData);
      } else {
        const docRef = await addDoc(collection(db, 'chats'), {
          ...chatData,
          createdAt: new Date().toISOString()
        });
        setChatId(docRef.id);
        
        // Generate Title
        const titleResponse = await ai.models.generateContent({
          model: 'gemini-3.1-flash-lite-preview',
          contents: `اقترح عنواناً قصيراً جداً (كلمتين أو ثلاث) لهذه المحادثة بناءً على الرسالة الأولى: "${updatedMessages[1].text}". أعد العنوان فقط بدون أي إضافات.`,
        });
        const newTitle = titleResponse.text?.trim() || 'محادثة ذكية';
        setChatTitle(newTitle);
        await updateDoc(doc(db, 'chats', docRef.id), { title: newTitle });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'chats');
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setError('حجم الملف كبير جداً. يرجى اختيار صورة بحجم أقل من 5 ميجابايت.');
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }
      if (!file.type.startsWith('image/')) {
        setError('عذراً، ندعم الصور فقط في الوقت الحالي.');
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }
      setError(null);
      const base64 = await fileToBase64(file);
      setAttachment({
        file,
        url: URL.createObjectURL(file),
        type: 'image',
        mimeType: file.type,
        base64,
      });
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSend = async () => {
    if ((!input.trim() && !attachment) || isTyping) return;

    const userText = input.trim();
    const currentAttachment = attachment;
    
    setInput('');
    setAttachment(null);
    setIsTyping(true);

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      text: userText,
      attachment: currentAttachment || undefined,
      timestamp: formatTime(),
    };

    const aiMessageId = (Date.now() + 1).toString();
    const aiMessage: Message = {
      id: aiMessageId,
      role: 'model',
      text: '',
      isStreaming: true,
      timestamp: formatTime(),
    };

    const newMessages = [...messages, userMessage, aiMessage];
    setMessages(newMessages);

    try {
      const modelInfo = MODELS.find(m => m.id === selectedModel);
      const isOR = modelInfo?.isOpenRouter;
      const isPollinations = (modelInfo as any)?.isPollinations;

      let finalAiText = '';

      if (isPollinations) {
        const pollinationsMessages = messages
          .filter(m => m.id !== 'welcome')
          .map(m => ({
            role: m.role === 'model' ? 'assistant' : 'user',
            content: m.text
          }));
        pollinationsMessages.push({ role: 'user', content: userText });
        finalAiText = await callPollinationsText(selectedModel, pollinationsMessages);
      } else if (isOR) {
        finalAiText = await callOpenRouter(selectedModel, userText);
      } else {
        const historyContents = messages
          .filter((m) => m.id !== 'welcome')
          .map((m) => {
            const parts: any[] = [];
            if (m.attachment) parts.push({ inlineData: { data: m.attachment.base64, mimeType: m.attachment.mimeType } });
            if (m.text) parts.push({ text: m.text });
            else if (!m.attachment) parts.push({ text: ' ' });
            return { role: m.role, parts };
          });

        const newParts: any[] = [];
        if (currentAttachment) newParts.push({ inlineData: { data: currentAttachment.base64, mimeType: currentAttachment.mimeType } });
        if (userText) newParts.push({ text: userText });

        const requestContents = [...historyContents, { role: 'user', parts: newParts }];
        const stream = await ai.models.generateContentStream({
          model: selectedModel,
          contents: requestContents,
          config: { systemInstruction: 'أنت مساعد ذكي ومفيد تتحدث باللغة العربية بطلاقة. اسمك NILBORN_AI.' },
        });

        for await (const chunk of stream) {
          finalAiText += chunk.text;
          setMessages((prev) => prev.map((msg) => msg.id === aiMessageId ? { ...msg, text: finalAiText } : msg));
        }
      }

      const updatedMessages = newMessages.map(m => m.id === aiMessageId ? { ...m, text: finalAiText, isStreaming: false } : m);
      setMessages(updatedMessages);
      
      if (user) {
        saveToFirestore(updatedMessages);
      }
    } catch (error: any) {
      console.error('Chat Error:', error);
      let errorMessage = 'عذراً، حدث خطأ أثناء الاتصال بالذكاء الاصطناعي. يرجى المحاولة مرة أخرى.';
      if (error.message?.includes('429') || error.message?.includes('RESOURCE_EXHAUSTED')) {
        errorMessage = 'لقد تجاوزت الحد المسموح به حالياً (الباقة المجانية). يرجى الانتظار دقيقة والمحاولة مرة أخرى.';
      }
      setMessages((prev) => prev.map((msg) => msg.id === aiMessageId ? { ...msg, text: errorMessage, isStreaming: false } : msg));
    } finally {
      setIsTyping(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const currentModel = MODELS.find((m) => m.id === selectedModel);
  const isCurrentPollinations = (currentModel as any)?.isPollinations;

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] max-w-3xl mx-auto w-full relative bg-zinc-950">
      
      {/* Background Watermark (Like the red N in the screenshot) */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0 overflow-hidden">
        <div className="relative flex items-center justify-center opacity-[0.07]">
          {/* Scribble-like shape behind the N */}
          <div className="absolute w-[300px] h-[300px] bg-white rounded-full blur-[80px]" />
          <span className="text-[15rem] font-bold text-red-500 relative z-10 drop-shadow-2xl">N</span>
        </div>
      </div>

      {/* Error Toast */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-6 py-3 bg-red-500 text-white rounded-2xl shadow-2xl flex items-center gap-3 border border-red-400/20"
          >
            <X className="w-4 h-4 cursor-pointer" onClick={() => setError(null)} />
            <span className="text-sm font-bold">{error}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Error Toast */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-6 py-3 bg-red-500 text-white rounded-2xl shadow-2xl flex items-center gap-3 border border-red-400/20"
          >
            <X className="w-4 h-4 cursor-pointer" onClick={() => setError(null)} />
            <span className="text-sm font-bold">{error}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header / Model Selector (Top Center) */}
      <div className="absolute top-0 left-0 right-0 flex justify-between items-center p-4 z-20 pointer-events-none">
        <div className="pointer-events-auto">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={startNewChat}
            className="p-2.5 bg-zinc-900/90 backdrop-blur-md rounded-xl border border-white/10 text-zinc-400 hover:text-white transition-colors"
            title="محادثة جديدة"
          >
            <PlusCircle className="w-5 h-5" />
          </motion.button>
        </div>

        <div className="relative pointer-events-auto">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setIsModelDropdownOpen(!isModelDropdownOpen)}
            className={cn(
              "flex flex-col items-center gap-0 px-6 py-2 bg-zinc-900/90 backdrop-blur-md rounded-2xl border shadow-lg transition-colors hover:bg-zinc-800/90 min-w-[180px]",
              isCurrentPollinations ? "border-red-500/50 text-red-400" : "border-white/10 text-zinc-200"
            )}
          >
            <span className="text-[9px] uppercase tracking-[0.2em] opacity-50 font-black mb-0.5">{currentModel?.name}</span>
            <div className="flex items-center gap-2">
              <span className="text-lg font-black tracking-tight">{chatTitle === 'محادثة جديدة' ? 'إشادة بطل' : chatTitle}</span>
              <ChevronDown className={cn("w-4 h-4 transition-transform opacity-50", isModelDropdownOpen && "rotate-180")} />
            </div>
          </motion.button>

          <AnimatePresence>
            {isModelDropdownOpen && (
              <motion.div
                initial={{ opacity: 0, y: -10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.95 }}
                transition={{ duration: 0.2 }}
                className="absolute top-full mt-3 w-56 left-1/2 -translate-x-1/2 bg-zinc-900/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl overflow-hidden z-50"
              >
                <div className="max-h-[60vh] overflow-y-auto custom-scrollbar">
                  {MODELS.map((model) => {
                    const isPollinations = (model as any).isPollinations;
                    return (
                      <button
                        key={model.id}
                        onClick={() => {
                          setSelectedModel(model.id);
                          setIsModelDropdownOpen(false);
                        }}
                        className={cn(
                          "w-full text-center px-4 py-4 hover:bg-zinc-800/80 transition-colors flex flex-col items-center gap-1 border-b border-white/5 last:border-0",
                          selectedModel === model.id ? (isPollinations ? "bg-red-500/10" : "bg-purple-500/10") : ""
                        )}
                      >
                        <span className={cn(
                          "font-black text-sm tracking-tight", 
                          selectedModel === model.id 
                            ? (isPollinations ? "text-red-400" : "text-white") 
                            : "text-zinc-400"
                        )}>
                          {model.name}
                        </span>
                        {model.description && (
                          <span className="text-[10px] text-zinc-600 line-clamp-1 px-2">{model.description}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex-1 overflow-y-auto p-4 pt-24 pb-6 space-y-6 z-10 custom-scrollbar">
        {messages.map((msg) => (
          <div key={msg.id} className="flex flex-col w-full">
            {/* Timestamp */}
            {msg.id === 'welcome' && (
              <div className="text-center text-xs text-zinc-500 mb-6 mt-4">
                {msg.timestamp}
              </div>
            )}

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={cn(
                "flex flex-col gap-1 max-w-[85%]",
                msg.role === 'user' ? "mr-auto" : "ml-auto"
              )}
            >
              {/* Attachment */}
              {msg.attachment && (
                <div className="mb-2 rounded-2xl overflow-hidden border border-white/10">
                  {msg.attachment.type === 'image' ? (
                    <img src={msg.attachment.url} alt="Attachment" className="max-w-full h-auto max-h-64 object-cover" />
                  ) : (
                    <video src={msg.attachment.url} controls className="max-w-full h-auto max-h-64 object-cover" />
                  )}
                </div>
              )}

              {/* Bubble */}
              <div className={cn(
                "px-5 py-3 text-[15px] leading-relaxed shadow-sm group relative",
                msg.role === 'user'
                  ? "bg-blue-600 text-white rounded-3xl rounded-tl-sm"
                  : "bg-zinc-800/90 backdrop-blur-sm text-zinc-200 rounded-3xl rounded-tr-sm border border-white/5"
              )}>
                {msg.role === 'model' ? (
                  <div className="markdown-body prose prose-invert max-w-none prose-p:leading-relaxed prose-pre:bg-zinc-950 prose-pre:border prose-pre:border-white/10 text-[15px]">
                    <Markdown remarkPlugins={[remarkGfm]}>
                      {msg.text || (msg.isStreaming ? '...' : '')}
                    </Markdown>
                    {msg.isStreaming && (
                      <span className="inline-block w-1.5 h-4 ml-1 bg-zinc-400 animate-pulse align-middle" />
                    )}
                  </div>
                ) : (
                  <>
                    <p className="whitespace-pre-wrap">{msg.text}</p>
                    <button 
                      onClick={() => {
                        setInput(msg.text);
                        // We need to trigger handleSend after setInput, 
                        // but since handleSend is async and uses 'input' state, 
                        // it's better to pass the text directly to handleSend if possible.
                        // For now, let's just set input and let user click send, 
                        // or modify handleSend to accept an optional text.
                      }}
                      className="absolute -left-8 top-1/2 -translate-y-1/2 p-1.5 bg-zinc-800/50 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-full opacity-0 group-hover:opacity-100 transition-all"
                      title="إعادة المحاولة"
                    >
                      <PlusCircle className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>

              {/* Thumbs up/down for bot messages */}
              {msg.role === 'model' && !msg.isStreaming && (
                <div className="flex gap-2 mt-1 ml-auto">
                  <button className="p-2 bg-zinc-800/50 hover:bg-zinc-800 rounded-full text-zinc-400 hover:text-zinc-200 transition-colors">
                    <ThumbsDown className="w-4 h-4" />
                  </button>
                  <button className="p-2 bg-zinc-800/50 hover:bg-zinc-800 rounded-full text-zinc-400 hover:text-zinc-200 transition-colors">
                    <ThumbsUp className="w-4 h-4" />
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-4 bg-zinc-950/80 backdrop-blur-xl border-t border-white/5 z-20">
        {/* Attachment Preview */}
        <AnimatePresence>
          {attachment && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="mb-3 relative inline-block"
            >
              {attachment.type === 'image' ? (
                <img src={attachment.url} alt="Preview" className="h-20 w-20 object-cover rounded-xl border border-white/10 shadow-lg" />
              ) : (
                <video src={attachment.url} className="h-20 w-20 object-cover rounded-xl border border-white/10 shadow-lg" />
              )}
              <button
                onClick={() => setAttachment(null)}
                className="absolute -top-2 -right-2 p-1 bg-zinc-800 text-white rounded-full border border-white/10 hover:bg-zinc-700 shadow-md"
              >
                <X className="w-3 h-3" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-end gap-2">
          {/* Input Field */}
          <div className="flex-1 relative">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="اسأل عن أي شيء.. ✨"
              className="w-full bg-zinc-900 border border-white/10 rounded-3xl py-3.5 px-5 text-[15px] text-white placeholder:text-zinc-500 focus:outline-none focus:ring-1 focus:ring-blue-500/50 resize-none min-h-[52px] max-h-[150px] custom-scrollbar shadow-inner"
              rows={Math.min(5, input.split('\n').length || 1)}
              dir="rtl"
            />
            <AnimatePresence>
              {(input.trim() || attachment || isTyping) && (
                <motion.button
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  whileHover={!isTyping ? { scale: 1.05 } : {}}
                  whileTap={!isTyping ? { scale: 0.95 } : {}}
                  onClick={handleSend}
                  disabled={isTyping}
                  className={cn(
                    "absolute left-2 bottom-2 p-2 rounded-full transition-all duration-300",
                    isTyping 
                      ? "bg-zinc-800 text-zinc-500 shadow-none cursor-not-allowed" 
                      : "bg-blue-600 text-white hover:bg-blue-500 shadow-md hover:shadow-lg hover:shadow-blue-500/30"
                  )}
                >
                  {isTyping ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4 rotate-180" />
                  )}
                </motion.button>
              )}
            </AnimatePresence>
          </div>

          {/* Action Buttons (Left side in RTL) */}
          <div className="flex items-center gap-1 pb-1">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="p-3 text-zinc-400 hover:text-blue-400 transition-colors bg-zinc-900/50 hover:bg-zinc-800 rounded-full border border-transparent hover:border-white/10"
            >
              <ImageIcon className="w-5 h-5" />
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="p-3 text-zinc-400 hover:text-blue-400 transition-colors bg-zinc-900/50 hover:bg-zinc-800 rounded-full border border-transparent hover:border-white/10"
            >
              <Camera className="w-5 h-5" />
            </button>
          </div>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            accept="image/*"
            className="hidden"
          />
        </div>
      </div>
    </div>
  );
}
