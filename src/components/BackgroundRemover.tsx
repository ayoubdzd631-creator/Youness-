import { useState, useRef } from 'react';
import { Upload, Image as ImageIcon, Sparkles, Download, Trash2, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ai } from '../services/gemini';

export default function BackgroundRemover() {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [processedImage, setProcessedImage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
        setProcessedImage(null);
        setError(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeBackground = async () => {
    if (!selectedImage) return;

    setIsProcessing(true);
    setError(null);

    try {
      const base64Data = selectedImage.split(',')[1];
      const mimeType = selectedImage.split(';')[0].split(':')[1];

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [
            {
              inlineData: {
                data: base64Data,
                mimeType: mimeType,
              },
            },
            {
              text: "Remove the background from this image. Keep only the main subject. Return the result as an image with a transparent background if possible, or a pure white background otherwise.",
            },
          ],
        },
      });

      let foundImage = false;
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          setProcessedImage(`data:image/png;base64,${part.inlineData.data}`);
          foundImage = true;
          break;
        }
      }

      if (!foundImage) {
        throw new Error("لم يتم العثور على صورة معالجة في الرد.");
      }
    } catch (err: any) {
      console.error("Error removing background:", err);
      let errorMessage = "حدث خطأ أثناء إزالة الخلفية. يرجى المحاولة مرة أخرى.";
      if (err.message?.includes('429') || err.message?.includes('RESOURCE_EXHAUSTED')) {
        errorMessage = 'لقد تجاوزت الحد المسموح به حالياً (الباقة المجانية). يرجى الانتظار دقيقة والمحاولة مرة أخرى.';
      }
      setError(errorMessage);
    } finally {
      setIsProcessing(false);
    }
  };

  const downloadImage = () => {
    if (!processedImage) return;
    const link = document.createElement('a');
    link.href = processedImage;
    link.download = 'nilborn-no-bg.png';
    link.click();
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <div className="text-center mb-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-400 text-sm font-medium mb-4"
        >
          <Sparkles className="w-4 h-4" />
          <span>إزالة الخلفية بالذكاء الاصطناعي</span>
        </motion.div>
        <h1 className="text-4xl font-display font-bold text-white mb-4">مزيل الخلفية الذكي</h1>
        <p className="text-zinc-400 max-w-2xl mx-auto">
          قم برفع صورتك وسيقوم NILBORN_AI بإزالة الخلفية بدقة عالية في ثوانٍ معدودة.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Upload Section */}
        <div className="space-y-4">
          <div
            onClick={() => fileInputRef.current?.click()}
            className="aspect-square rounded-3xl border-2 border-dashed border-white/10 bg-zinc-900/50 hover:bg-zinc-800/50 transition-all cursor-pointer flex flex-col items-center justify-center p-8 group relative overflow-hidden"
          >
            {selectedImage ? (
              <img src={selectedImage} alt="Original" className="w-full h-full object-contain rounded-2xl" />
            ) : (
              <>
                <div className="w-16 h-16 rounded-2xl bg-zinc-800 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                  <Upload className="w-8 h-8 text-zinc-400 group-hover:text-purple-400" />
                </div>
                <span className="text-zinc-300 font-medium">اختر صورة أو اسحبها هنا</span>
                <span className="text-zinc-500 text-sm mt-2">PNG, JPG up to 5MB</span>
              </>
            )}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleImageUpload}
              accept="image/*"
              className="hidden"
            />
          </div>

          <div className="flex gap-3">
            <button
              onClick={removeBackground}
              disabled={!selectedImage || isProcessing}
              className="flex-1 h-14 rounded-2xl bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white font-bold transition-all shadow-lg shadow-purple-500/25 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>جاري المعالجة...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5" />
                  <span>إزالة الخلفية</span>
                </>
              )}
            </button>
            {selectedImage && (
              <button
                onClick={() => {
                  setSelectedImage(null);
                  setProcessedImage(null);
                }}
                className="w-14 h-14 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-red-400 transition-all flex items-center justify-center"
              >
                <Trash2 className="w-6 h-6" />
              </button>
            )}
          </div>
        </div>

        {/* Result Section */}
        <div className="space-y-4">
          <div className="aspect-square rounded-3xl border border-white/5 bg-zinc-900/30 flex flex-col items-center justify-center p-8 relative overflow-hidden">
            {processedImage ? (
              <div className="w-full h-full relative group">
                <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/checkerboard.png')] opacity-10 rounded-2xl" />
                <img src={processedImage} alt="Processed" className="w-full h-full object-contain rounded-2xl relative z-10" />
              </div>
            ) : (
              <div className="text-center">
                <div className="w-16 h-16 rounded-2xl bg-zinc-800/50 flex items-center justify-center mb-4 mx-auto">
                  <ImageIcon className="w-8 h-8 text-zinc-600" />
                </div>
                <span className="text-zinc-600 font-medium">النتيجة ستظهر هنا</span>
              </div>
            )}
          </div>

          <button
            onClick={downloadImage}
            disabled={!processedImage}
            className="w-full h-14 rounded-2xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-5 h-5" />
            <span>تحميل الصورة</span>
          </button>
        </div>
      </div>

      {error && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-8 p-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 text-center"
        >
          {error}
        </motion.div>
      )}
    </div>
  );
}
