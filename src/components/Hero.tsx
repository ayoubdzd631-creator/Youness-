import { motion } from 'motion/react';
import { Sparkles, ArrowLeft } from 'lucide-react';

interface HeroProps {
  onStartChat: () => void;
}

export default function Hero({ onStartChat }: HeroProps) {
  return (
    <section className="relative min-h-[calc(100vh-4rem)] flex items-center justify-center overflow-hidden px-4 sm:px-6 lg:px-8">
      {/* Glowing Orbs */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-purple-600/20 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute top-1/2 left-1/4 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] bg-blue-600/20 rounded-full blur-[100px] pointer-events-none" />

      <div className="max-w-6xl mx-auto text-center z-10">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6 }}
          className="inline-flex items-center gap-2 px-6 py-2 rounded-full bg-zinc-900/50 border border-white/10 backdrop-blur-md mb-12"
        >
          <Sparkles className="w-4 h-4 text-purple-400" />
          <span className="text-[10px] font-black text-zinc-300 tracking-[0.3em] uppercase">
            The Future of Intelligence
          </span>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="relative mb-12"
        >
          <h1 className="text-7xl md:text-[12rem] font-black tracking-tighter text-white leading-[0.8] uppercase">
            NILBORN
            <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-b from-white via-white/80 to-white/20">
              STUDIO
            </span>
          </h1>
          <div className="absolute -top-6 -right-6 md:top-0 md:right-0">
            <span className="text-[10px] font-mono text-purple-500 uppercase tracking-widest bg-purple-500/10 px-3 py-1 rounded-full border border-purple-500/20">
              v3.1.0_PRO
            </span>
          </div>
        </motion.div>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="text-xl md:text-2xl text-zinc-400 mb-16 max-w-3xl mx-auto leading-relaxed font-medium italic font-serif"
        >
          "نحن لا نصنع الذكاء، نحن نمنحه شكلاً. منصة NILBORN هي بوابتك لعالم من الإمكانيات اللامحدودة، حيث يلتقي الإبداع بالخوارزميات الأكثر تطوراً في العالم."
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="flex flex-col sm:flex-row items-center justify-center gap-4"
        >
          <motion.button
            onClick={onStartChat}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="w-full sm:w-auto px-8 py-4 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white font-bold hover:from-purple-500 hover:to-blue-500 transition-all flex items-center justify-center gap-2 group shadow-lg shadow-purple-500/25 border border-white/10"
          >
            <span>ابدأ الآن</span>
            <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="w-full sm:w-auto px-8 py-4 rounded-xl bg-zinc-900/80 backdrop-blur-md border border-white/10 text-white font-medium hover:bg-zinc-800 transition-colors shadow-xl"
          >
            اكتشف الخدمات
          </motion.button>
        </motion.div>
      </div>
    </section>
  );
}
