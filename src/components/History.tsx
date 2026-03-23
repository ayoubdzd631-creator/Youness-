import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MessageSquare, Image as ImageIcon, Mic, FileText, Bot, Trash2, Download, Search, Clock, ChevronRight, ExternalLink, History as HistoryIcon, LayoutGrid as Grid, Loader2 } from 'lucide-react';
import { db, auth, collection, query, where, orderBy, onSnapshot, deleteDoc, doc, handleFirestoreError, OperationType } from '../firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface HistoryProps {
  onNavigate: (view: 'home' | 'chat' | 'news' | 'image-gen' | 'services' | 'bg-remover' | 'history') => void;
}

type HistoryItem = {
  id: string;
  type: 'chat' | 'image' | 'audio' | 'report' | 'search';
  title: string;
  content: any;
  createdAt: string;
};

export default function HistoryView({ onNavigate }: HistoryProps) {
  const [user, setUser] = useState<User | null>(null);
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [filter, setFilter] = useState<'all' | 'chat' | 'image' | 'audio' | 'report' | 'search'>('all');
  const [selectedItem, setSelectedItem] = useState<HistoryItem | null>(null);
  const [itemToDelete, setItemToDelete] = useState<HistoryItem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (!u) {
        setItems([]);
        setLoading(false);
      }
    });
    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    if (!user) return;

    setLoading(true);
    const collections = ['chats', 'images', 'audios', 'reports', 'searchResults'];
    const unsubscribes: (() => void)[] = [];

    const allItems: HistoryItem[] = [];

    collections.forEach((colName) => {
      const q = query(
        collection(db, colName),
        where('uid', '==', user.uid),
        orderBy('createdAt', 'desc')
      );

      const unsub = onSnapshot(q, (snapshot) => {
        const colItems = snapshot.docs.map(doc => {
          const data = doc.data();
          let type: HistoryItem['type'] = 'chat';
          let title = '';
          
          if (colName === 'chats') { type = 'chat'; title = data.title; }
          else if (colName === 'images') { type = 'image'; title = data.prompt; }
          else if (colName === 'audios') { type = 'audio'; title = data.text.substring(0, 50) + '...'; }
          else if (colName === 'reports') { type = 'report'; title = data.idea; }
          else if (colName === 'searchResults') { type = 'search'; title = data.topic; }

          return {
            id: doc.id,
            type,
            title,
            content: data,
            createdAt: data.createdAt
          };
        });

        // Update items state by merging and sorting
        setItems(prev => {
          const otherTypes = prev.filter(item => {
            if (colName === 'chats') return item.type !== 'chat';
            if (colName === 'images') return item.type !== 'image';
            if (colName === 'audios') return item.type !== 'audio';
            if (colName === 'reports') return item.type !== 'report';
            if (colName === 'searchResults') return item.type !== 'search';
            return true;
          });
          return [...otherTypes, ...colItems].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        });
        setLoading(false);
      }, (err) => {
        handleFirestoreError(err, OperationType.LIST, colName);
      });
      unsubscribes.push(unsub);
    });

    return () => unsubscribes.forEach(unsub => unsub());
  }, [user]);

  const handleDelete = async () => {
    if (!itemToDelete) return;
    
    try {
      let colName = '';
      if (itemToDelete.type === 'chat') colName = 'chats';
      else if (itemToDelete.type === 'image') colName = 'images';
      else if (itemToDelete.type === 'audio') colName = 'audios';
      else if (itemToDelete.type === 'report') colName = 'reports';
      else if (itemToDelete.type === 'search') colName = 'searchResults';

      await deleteDoc(doc(db, colName, itemToDelete.id));
      if (selectedItem?.id === itemToDelete.id) setSelectedItem(null);
      setItemToDelete(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, itemToDelete.type);
    }
  };

  const downloadHtml = (item: HistoryItem) => {
    const content = item.type === 'report' ? item.content.content : item.content.content;
    const title = item.type === 'report' ? item.content.idea : item.content.topic;
    
    const html = `
      <!DOCTYPE html>
      <html lang="ar" dir="rtl">
      <head>
        <meta charset="UTF-8">
        <title>${title}</title>
        <style>
          body { font-family: sans-serif; line-height: 1.6; padding: 40px; max-width: 800px; margin: auto; background: #f4f4f4; }
          .card { background: white; padding: 40px; border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }
          h1 { color: #2563eb; border-bottom: 2px solid #eee; padding-bottom: 10px; }
          pre { background: #f8f8f8; padding: 15px; border-radius: 8px; overflow-x: auto; }
          .footer { margin-top: 40px; font-size: 0.8em; color: #888; text-align: center; }
        </style>
      </head>
      <body>
        <div class="card">
          <h1>${title}</h1>
          <div class="content">${content.replace(/\n/g, '<br>')}</div>
          <div class="footer">تم التوليد بواسطة NILBORN_AI - ${new Date(item.createdAt).toLocaleString('ar-DZ')}</div>
        </div>
      </body>
      </html>
    `;
    
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.substring(0, 20)}.html`;
    a.click();
  };

  const filteredItems = filter === 'all' ? items : items.filter(i => i.type === filter);

  if (!user) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-20 h-20 bg-zinc-900 rounded-3xl flex items-center justify-center mb-6 border border-white/10">
          <HistoryIcon className="w-10 h-10 text-zinc-500" />
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">سجل العمليات</h2>
        <p className="text-zinc-400 max-w-md mb-8">يرجى تسجيل الدخول لعرض وحفظ سجل عملياتك (المحادثات، الصور، والتقارير).</p>
        <button
          onClick={() => onNavigate('home')}
          className="px-8 py-3 bg-white text-black rounded-xl font-medium hover:bg-zinc-200 transition-colors"
        >
          العودة للرئيسية
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-col md:flex-row gap-8">
        {/* Sidebar Filters */}
        <div className="w-full md:w-64 space-y-2">
          <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2">
            <HistoryIcon className="w-5 h-5 text-purple-400" />
            سجل العمليات
          </h3>
          {[
            { id: 'all', label: 'الكل', icon: Grid },
            { id: 'chat', label: 'المحادثات', icon: MessageSquare },
            { id: 'image', label: 'الصور', icon: ImageIcon },
            { id: 'audio', label: 'الصوتيات', icon: Mic },
            { id: 'report', label: 'التقارير', icon: FileText },
            { id: 'search', label: 'البحث', icon: Bot },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id as any)}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all text-right",
                filter === f.id ? "bg-purple-600 text-white shadow-lg shadow-purple-900/20" : "bg-zinc-900/50 text-zinc-400 hover:bg-zinc-900 hover:text-white"
              )}
              dir="rtl"
            >
              <f.icon className="w-5 h-5" />
              <span className="font-medium">{f.label}</span>
            </button>
          ))}
        </div>

        {/* Content Area */}
        <div className="flex-1 min-w-0">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="w-8 h-8 text-purple-500 animate-spin" />
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="bg-zinc-900/30 border border-white/5 rounded-3xl p-12 text-center">
              <div className="w-16 h-16 bg-zinc-900 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Search className="w-8 h-8 text-zinc-700" />
              </div>
              <p className="text-zinc-500">لا توجد عناصر في هذا القسم بعد.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredItems.map((item) => (
                <motion.div
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  key={item.id}
                  className={cn(
                    "group bg-zinc-900/50 border border-white/5 rounded-2xl p-4 hover:border-purple-500/30 transition-all cursor-pointer",
                    selectedItem?.id === item.id && "border-purple-500/50 bg-zinc-900"
                  )}
                  onClick={() => setSelectedItem(selectedItem?.id === item.id ? null : item)}
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className={cn(
                        "p-3 rounded-xl",
                        item.type === 'chat' ? "bg-blue-500/10 text-blue-400" :
                        item.type === 'image' ? "bg-emerald-500/10 text-emerald-400" :
                        item.type === 'audio' ? "bg-amber-500/10 text-amber-400" :
                        item.type === 'report' ? "bg-purple-500/10 text-purple-400" :
                        "bg-zinc-500/10 text-zinc-400"
                      )}>
                        {item.type === 'chat' ? <MessageSquare className="w-5 h-5" /> :
                         item.type === 'image' ? <ImageIcon className="w-5 h-5" /> :
                         item.type === 'audio' ? <Mic className="w-5 h-5" /> :
                         item.type === 'report' ? <FileText className="w-5 h-5" /> :
                         <Bot className="w-5 h-5" />}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-white font-medium truncate" dir="rtl">{item.title}</h4>
                        <div className="flex items-center gap-2 text-xs text-zinc-500 mt-1">
                          <Clock className="w-3 h-3" />
                          <span>{new Date(item.createdAt).toLocaleString('ar-DZ')}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      {(item.type === 'report' || item.type === 'search') && (
                        <button
                          onClick={(e) => { e.stopPropagation(); downloadHtml(item); }}
                          className="p-2 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-700"
                          title="تحميل HTML"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={(e) => { e.stopPropagation(); setItemToDelete(item); }}
                        className="p-2 rounded-lg bg-zinc-800 text-zinc-400 hover:text-red-400 hover:bg-red-500/10"
                        title="حذف"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <ChevronRight className={cn("w-5 h-5 text-zinc-600 transition-transform", selectedItem?.id === item.id && "rotate-90")} />
                    </div>
                  </div>

                  <AnimatePresence>
                    {selectedItem?.id === item.id && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="pt-6 mt-4 border-t border-white/5">
                          {item.type === 'chat' && (
                            <div className="space-y-4 max-h-96 overflow-y-auto pr-2 custom-scrollbar" dir="rtl">
                              {item.content.messages.map((msg: any, idx: number) => (
                                <div key={idx} className={cn(
                                  "p-3 rounded-xl text-sm",
                                  msg.role === 'user' ? "bg-zinc-800/50 text-zinc-300 mr-8" : "bg-purple-500/10 text-white ml-8 border border-purple-500/20"
                                )}>
                                  <div className="font-bold text-[10px] uppercase tracking-wider mb-1 opacity-50">
                                    {msg.role === 'user' ? 'أنت' : 'NILBORN_AI'}
                                  </div>
                                  <Markdown remarkPlugins={[remarkGfm]}>{msg.content}</Markdown>
                                </div>
                              ))}
                            </div>
                          )}
                          {item.type === 'image' && (
                            <div className="space-y-4">
                              <img src={item.content.imageUrl} alt={item.title} className="w-full rounded-xl border border-white/10" referrerPolicy="no-referrer" />
                              <p className="text-sm text-zinc-400 italic" dir="rtl">"{item.content.prompt}"</p>
                            </div>
                          )}
                          {item.type === 'audio' && (
                            <div className="space-y-4">
                              <audio controls src={item.content.audioUrl} className="w-full" />
                              <p className="text-sm text-zinc-400" dir="rtl">{item.content.text}</p>
                            </div>
                          )}
                          {(item.type === 'report' || item.type === 'search') && (
                            <div className="markdown-body prose prose-invert max-w-none prose-sm" dir="rtl">
                              <Markdown remarkPlugins={[remarkGfm]}>{item.content.content}</Markdown>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* Delete Confirmation Modal */}
        <AnimatePresence>
          {itemToDelete && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="bg-zinc-900 border border-white/10 p-8 rounded-3xl max-w-sm w-full text-center shadow-2xl"
              >
                <div className="w-16 h-16 bg-red-500/10 rounded-2xl flex items-center justify-center mx-auto mb-6">
                  <Trash2 className="w-8 h-8 text-red-500" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">حذف من السجل؟</h3>
                <p className="text-zinc-400 mb-8">هل أنت متأكد من حذف هذا العنصر؟ لا يمكن التراجع عن هذا الإجراء.</p>
                <div className="flex gap-3">
                  <button
                    onClick={() => setItemToDelete(null)}
                    className="flex-1 px-6 py-3 bg-zinc-800 text-white rounded-xl font-bold hover:bg-zinc-700 transition-colors"
                  >
                    إلغاء
                  </button>
                  <button
                    onClick={handleDelete}
                    className="flex-1 px-6 py-3 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-colors"
                  >
                    حذف
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
