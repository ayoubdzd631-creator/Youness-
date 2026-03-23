import { motion } from 'motion/react';
import { BrainCircuit, Zap, Feather, History, TrendingUp, Cpu, Image as ImageIcon, Video, Mic } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

const benchmarkData = [
  {
    name: 'MMLU (المعرفة العامة)',
    'Gemini 2.5 Flash': 81.2,
    'Gemini 3.0 Flash': 84.5,
    'Gemini 3.1 Pro': 88.7,
  },
  {
    name: 'HumanEval (البرمجة)',
    'Gemini 2.5 Flash': 74.1,
    'Gemini 3.0 Flash': 79.2,
    'Gemini 3.1 Pro': 86.5,
  },
  {
    name: 'Math (الرياضيات)',
    'Gemini 2.5 Flash': 68.5,
    'Gemini 3.0 Flash': 75.8,
    'Gemini 3.1 Pro': 83.2,
  },
  {
    name: 'Reasoning (المنطق)',
    'Gemini 2.5 Flash': 72.0,
    'Gemini 3.0 Flash': 78.4,
    'Gemini 3.1 Pro': 89.1,
  },
];

const modelsInfo = [
  {
    family: 'Gemini 3.1 Series',
    badge: 'الأحدث والأقوى',
    badgeColor: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
    models: [
      {
        name: 'Gemini 3.1 Pro',
        icon: BrainCircuit,
        color: 'text-blue-400',
        bg: 'bg-blue-500/10',
        description: 'النموذج الأذكى والأكثر تطوراً. مصمم للمهام المعقدة جداً مثل البرمجة المتقدمة، التحليل العميق للبيانات، وحل المشكلات المنطقية المعقدة. يدعم التفكير العميق (Reasoning) بشكل افتراضي.',
        features: ['قدرات استنتاج فائقة', 'كتابة أكواد برمجية معقدة', 'تحليل نصوص طويلة جداً'],
      },
      {
        name: 'Gemini 3.1 Flash Lite',
        icon: Feather,
        color: 'text-emerald-400',
        bg: 'bg-emerald-500/10',
        description: 'نسخة خفيفة الوزن وسريعة جداً. مثالية للمهام التي تتطلب استجابة فورية وتكلفة منخفضة، مثل روبوتات الدردشة البسيطة وتلخيص النصوص القصيرة.',
        features: ['استجابة في أجزاء من الثانية', 'استهلاك موارد منخفض', 'ممتاز للمهام المتكررة'],
      },
      {
        name: 'Gemini 3.1 Flash Image',
        icon: ImageIcon,
        color: 'text-pink-400',
        bg: 'bg-pink-500/10',
        description: 'متخصص في توليد وتعديل الصور بجودة عالية (حتى 4K) مع دعم لنسب أبعاد مختلفة (1:4 إلى 8:1) والبحث المباشر في الويب للحصول على سياق أفضل.',
        features: ['توليد صور 4K', 'تعديل الصور بدقة', 'دعم البحث في الويب'],
      },
    ],
  },
  {
    family: 'Gemini 3.0 Series',
    badge: 'المتوازن',
    badgeColor: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
    models: [
      {
        name: 'Gemini 3.0 Flash',
        icon: Zap,
        color: 'text-purple-400',
        bg: 'bg-purple-500/10',
        description: 'النموذج الافتراضي المتوازن. يجمع بين السرعة العالية والذكاء المتقدم. ممتاز لمعظم المهام اليومية، كتابة المحتوى، والرد على الاستفسارات العامة.',
        features: ['توازن مثالي بين السرعة والذكاء', 'دعم ممتاز للغة العربية', 'تحليل الصور والنصوص معاً'],
      },
      {
        name: 'Gemini 3.0 Pro Image',
        icon: ImageIcon,
        color: 'text-fuchsia-400',
        bg: 'bg-fuchsia-500/10',
        description: 'إصدار Pro مخصص للصور، يوفر جودة استثنائية وتفاصيل دقيقة جداً في توليد الصور المعقدة.',
        features: ['تفاصيل دقيقة', 'فهم عميق للوصف', 'جودة احترافية'],
      },
    ],
  },
  {
    family: 'Gemini 2.5 Series & Others',
    badge: 'الجيل السابق والمتخصص',
    badgeColor: 'bg-zinc-500/20 text-zinc-400 border-zinc-500/30',
    models: [
      {
        name: 'Gemini 2.5 Flash',
        icon: History,
        color: 'text-zinc-400',
        bg: 'bg-zinc-500/10',
        description: 'الجيل السابق من نماذج Flash. لا يزال يقدم أداءً ممتازاً وموثوقاً للمهام العامة.',
        features: ['مستقر وموثوق', 'تكلفة منخفضة', 'دعم واسع'],
      },
      {
        name: 'Veo 3.1 Video',
        icon: Video,
        color: 'text-orange-400',
        bg: 'bg-orange-500/10',
        description: 'نموذج متخصص في توليد الفيديوهات عالية الجودة (1080p) من النصوص أو الصور، مع دعم لتمديد الفيديوهات.',
        features: ['توليد فيديو 1080p', 'تحريك الصور', 'تمديد المقاطع'],
      },
      {
        name: 'Gemini 2.5 Audio / TTS',
        icon: Mic,
        color: 'text-teal-400',
        bg: 'bg-teal-500/10',
        description: 'نماذج متخصصة في التفاعل الصوتي المباشر (Live API) وتحويل النص إلى كلام (TTS) بأصوات طبيعية متعددة.',
        features: ['محادثة صوتية حية', 'أصوات طبيعية', 'دعم تعدد المتحدثين'],
      },
    ],
  },
];

export default function News() {
  return (
    <div className="min-h-[calc(100vh-4rem)] max-w-6xl mx-auto w-full p-4 sm:p-6 lg:p-8 space-y-12 pb-20">
      
      {/* Header */}
      <div className="text-center space-y-4 pt-8">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-sm font-medium mb-4"
        >
          <TrendingUp className="w-4 h-4" />
          <span>تحديثات حصرية</span>
        </motion.div>
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-4xl sm:text-5xl font-bold text-white tracking-tight"
        >
          أخبار وتحديثات <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-500">النماذج</span>
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-zinc-400 max-w-2xl mx-auto text-lg"
        >
          تعرف على أحدث إصدارات عائلة Gemini، قدراتها، ومقارنة أدائها في مختلف المجالات.
        </motion.p>
      </div>

      {/* Chart Section */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="bg-zinc-900/50 border border-white/10 rounded-3xl p-6 sm:p-8 backdrop-blur-sm"
      >
        <div className="flex items-center gap-3 mb-8">
          <div className="p-3 bg-blue-500/20 rounded-xl">
            <Cpu className="w-6 h-6 text-blue-400" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white">مقارنة الأداء (Benchmarks)</h2>
            <p className="text-sm text-zinc-400">تطور الأداء بين أجيال Gemini المختلفة</p>
          </div>
        </div>

        <div className="h-[400px] w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={benchmarkData}
              margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" vertical={false} />
              <XAxis 
                dataKey="name" 
                stroke="rgba(255,255,255,0.5)" 
                tick={{ fill: 'rgba(255,255,255,0.7)', fontSize: 12 }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis 
                stroke="rgba(255,255,255,0.5)"
                tick={{ fill: 'rgba(255,255,255,0.7)', fontSize: 12 }}
                tickLine={false}
                axisLine={false}
                domain={[60, 100]}
              />
              <Tooltip 
                cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                contentStyle={{ backgroundColor: 'rgba(24, 24, 27, 0.9)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', color: '#fff' }}
                itemStyle={{ color: '#fff' }}
              />
              <Legend wrapperStyle={{ paddingTop: '20px' }} />
              <Bar dataKey="Gemini 2.5 Flash" fill="#71717a" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Gemini 3.0 Flash" fill="#a855f7" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Gemini 3.1 Pro" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </motion.div>

      {/* Models List */}
      <div className="space-y-16">
        {modelsInfo.map((family, familyIdx) => (
          <motion.div
            key={family.family}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 + familyIdx * 0.1 }}
            className="space-y-8"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-4">
                <h2 className="text-3xl font-black tracking-tighter text-white uppercase italic font-serif italic">{family.family}</h2>
                <span className={`px-3 py-0.5 rounded-sm text-[10px] font-black uppercase tracking-widest border ${family.badgeColor}`}>
                  {family.badge}
                </span>
              </div>
              <div className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">
                VER: 3.1.0 // REV: {2024 + familyIdx}
              </div>
            </div>
 
            <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-white/5 border border-white/5 rounded-3xl overflow-hidden">
              {family.models.map((model, idx) => (
                <motion.div
                  key={model.name}
                  whileHover={{ backgroundColor: 'rgba(255,255,255,0.02)' }}
                  className="bg-zinc-950 p-8 transition-all flex flex-col h-full group relative"
                >
                  <div className="absolute top-4 right-4 text-[10px] font-mono text-zinc-700 opacity-0 group-hover:opacity-100 transition-opacity">
                    ID: {model.name.replace(/\s+/g, '_').toUpperCase()}
                  </div>
                  
                  <div className="flex items-start gap-6 mb-8">
                    <div className={`p-4 rounded-2xl ${model.bg} border border-white/5`}>
                      <model.icon className={`w-8 h-8 ${model.color}`} />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-2xl font-black text-white tracking-tight">{model.name}</h3>
                      <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full animate-pulse ${model.color.replace('text-', 'bg-')}`} />
                        <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Active Status</span>
                      </div>
                    </div>
                  </div>
                  
                  <p className="text-zinc-400 text-sm leading-relaxed mb-8 flex-1 font-medium">
                    {model.description}
                  </p>
 
                  <div className="grid grid-cols-1 gap-3 pt-6 border-t border-white/5">
                    <span className="text-[10px] font-mono text-zinc-600 uppercase tracking-widest mb-2">Capabilities //</span>
                    {model.features.map((feature, i) => (
                      <div key={i} className="flex items-center gap-3 text-xs text-zinc-400 group/item">
                        <div className={`w-1 h-1 rounded-full opacity-30 group-hover/item:opacity-100 transition-opacity ${model.color.replace('text-', 'bg-')}`} />
                        <span className="font-mono tracking-tight">{feature}</span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        ))}
      </div>

    </div>
  );
}
