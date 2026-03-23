import { useState, ReactNode, useEffect } from 'react';
import { Menu, X, Home, Settings, Grid, Folder, HelpCircle, User, LogIn, Sparkles, Newspaper, Palette, Image as ImageIcon, History, LogOut } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { auth, signInWithGoogle, logout } from '../firebase';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';

interface LayoutProps {
  children: ReactNode;
  onNavigate: (view: 'home' | 'chat' | 'news' | 'image-gen' | 'services' | 'bg-remover' | 'history') => void;
}

export default function Layout({ children, onNavigate }: LayoutProps) {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [user, setUser] = useState<FirebaseUser | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
    });
    return () => unsubscribe();
  }, []);

  const toggleDrawer = () => setIsDrawerOpen(!isDrawerOpen);

  const menuItems = [
    { name: 'الرئيسية', icon: Home, view: 'home' as const },
    { name: 'المحادثة الذكية', icon: Sparkles, view: 'chat' as const },
    { name: 'الخدمات', icon: Grid, view: 'services' as const },
    { name: 'السجل (History)', icon: History, view: 'history' as const },
    { name: 'الإعدادات', icon: Settings, view: 'settings' as const },
    { name: 'الدعم والمساعدة', icon: HelpCircle, view: 'support' as const },
  ];

  return (
    <div className="min-h-screen flex flex-col relative z-10">
      {/* Navbar */}
      <header className="sticky top-0 z-50 bg-zinc-950/80 backdrop-blur-md border-b border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            {/* Logo */}
            <div className="flex-shrink-0 flex items-center">
              <span className="font-display font-bold text-2xl tracking-wider bg-gradient-to-r from-purple-400 to-blue-500 bg-clip-text text-transparent">
                NILBORN_AI
              </span>
            </div>

            {/* Burger Menu Button */}
            <button
              onClick={toggleDrawer}
              className="p-2 rounded-xl bg-zinc-900/50 hover:bg-zinc-800 text-zinc-300 hover:text-white transition-colors focus:outline-none"
              aria-label="Open menu"
            >
              <Menu className="w-6 h-6" />
            </button>
          </div>
        </div>
      </header>

      {/* Drawer Overlay */}
      <AnimatePresence>
        {isDrawerOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={toggleDrawer}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
            />

            {/* Drawer */}
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', bounce: 0, duration: 0.4 }}
              className="fixed top-0 left-0 h-full w-[280px] bg-zinc-950/95 backdrop-blur-xl border-r border-white/10 z-50 flex flex-col shadow-[10px_0_50px_rgba(0,0,0,0.5)]"
            >
              {/* Drawer Header */}
              <div className="flex items-center justify-between p-6 border-b border-white/5">
                <button
                  onClick={toggleDrawer}
                  className="p-2 rounded-full hover:bg-white/10 text-zinc-400 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
                <span className="font-display font-bold text-xl tracking-wider bg-gradient-to-r from-purple-400 to-blue-500 bg-clip-text text-transparent">
                  NILBORN_AI
                </span>
              </div>

              {/* Menu Items */}
              <div className="flex-1 overflow-y-auto py-6 px-4 space-y-2">
                {menuItems.map((item, i) => (
                  <motion.button
                    key={item.name}
                    onClick={() => {
                      if (item.view === 'home' || item.view === 'chat' || item.view === 'services' || item.view === 'history') {
                        onNavigate(item.view);
                        setIsDrawerOpen(false);
                      }
                    }}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.1 + 0.1 }}
                    whileHover={{ scale: 1.02, backgroundColor: 'rgba(255,255,255,0.05)' }}
                    whileTap={{ scale: 0.98 }}
                    className="w-full flex items-center gap-4 px-4 py-3 rounded-xl text-zinc-300 hover:text-white transition-colors group"
                  >
                    <item.icon className="w-5 h-5 text-zinc-500 group-hover:text-purple-400 transition-colors" />
                    <span className="font-medium">{item.name}</span>
                  </motion.button>
                ))}
              </div>

              {/* User Section (Bottom) */}
              <div className="p-6 border-t border-white/5 bg-zinc-950/30">
                {user ? (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-purple-500 to-blue-500 p-[2px]">
                        <div className="w-full h-full rounded-full bg-zinc-900 flex items-center justify-center overflow-hidden">
                          {user.photoURL ? (
                            <img src={user.photoURL} alt={user.displayName || ''} className="w-full h-full object-cover" />
                          ) : (
                            <User className="w-5 h-5 text-zinc-400" />
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-sm font-semibold text-white truncate max-w-[120px]">
                          {user.displayName || 'مستخدم'}
                        </span>
                        <span className="text-xs text-zinc-500 truncate max-w-[120px]">
                          {user.email}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => logout()}
                      className="p-2 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-red-400 transition-colors"
                      title="تسجيل الخروج"
                    >
                      <LogOut className="w-5 h-5" />
                    </button>
                  </div>
                ) : (
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => signInWithGoogle()}
                    className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white font-medium transition-all shadow-lg shadow-purple-500/25"
                  >
                    <LogIn className="w-5 h-5" />
                    <span>تسجيل الدخول</span>
                  </motion.button>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1">
        {children}
      </main>
    </div>
  );
}
