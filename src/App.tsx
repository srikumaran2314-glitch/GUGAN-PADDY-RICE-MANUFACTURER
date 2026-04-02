import React, { useEffect, useState, useRef } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, signInWithGoogle, logout, db, handleFirestoreError, OperationType } from './firebase';
import { collection, onSnapshot, query, orderBy, limit } from 'firebase/firestore';
import { useStore, isAuthorizedEmail } from './store';
import { 
  LayoutDashboard, 
  PackageSearch, 
  Truck, 
  Factory, 
  CreditCard, 
  Users, 
  TrendingUp, 
  MessageSquare, 
  FileText, 
  LogOut,
  Menu,
  X,
  UserCircle,
  Bell,
  Lock,
  Settings2,
  Shield,
  CheckCircle,
  ArrowRight,
  AlertCircle,
  ShoppingBag
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Dashboard from './components/Dashboard';
import RiceIntake from './components/RiceIntake';
import Unloading from './components/Unloading';
import Processing from './components/Processing';
import Dispatch from './components/Dispatch';
import Payments from './components/Payments';
import Customers from './components/Customers';
import InvestmentsExpenses from './components/InvestmentsExpenses';
import Reports from './components/Reports';
import Chat from './components/Chat';
import AdminPanel from './components/AdminPanel';
import RiceSales from './components/RiceSales';

export default function App() {
  const { user, loading, setUser, setLoading, fetchUserRole, activeTab, setActiveTab, logActivity } = useStore();
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [pendingUsersCount, setPendingUsersCount] = useState(0);
  const [isPinAuthenticated, setIsPinAuthenticated] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        if (isAuthorizedEmail(firebaseUser.email || '')) {
          fetchUserRole(
            firebaseUser.uid, 
            firebaseUser.email || '', 
            firebaseUser.displayName || '',
            firebaseUser.photoURL || undefined
          );
          setAuthError(null);
        } else {
          setAuthError('Access denied. Your email is not authorized to access this system.');
          setLoading(false);
          logout();
        }
      } else {
        setUser(null);
        setLoading(false);
        setIsPinAuthenticated(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // Notifications Listener
  useEffect(() => {
    if (user) {
      const q = query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(10));
      const unsub = onSnapshot(q, (snapshot) => {
        setNotifications(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, 'notifications');
      });
      return () => unsub();
    }
  }, [user]);

  // Pending Users Listener (for Super Admin)
  useEffect(() => {
    if (user?.email === 'srikumaran2314@gmail.com') {
      const unsub = onSnapshot(collection(db, 'users'), (snapshot) => {
        const pending = snapshot.docs.filter(doc => !doc.data().approved).length;
        setPendingUsersCount(pending);
      });
      return () => unsub();
    }
  }, [user]);

  // Session Timeout Logic (15 minutes of inactivity)
  useEffect(() => {
    const resetTimeout = () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => {
        handleLogout();
        alert('Session timed out due to inactivity.');
      }, 15 * 60 * 1000);
    };

    if (user && isPinAuthenticated) {
      window.addEventListener('mousemove', resetTimeout);
      window.addEventListener('keydown', resetTimeout);
      resetTimeout();
    }

    return () => {
      window.removeEventListener('mousemove', resetTimeout);
      window.removeEventListener('keydown', resetTimeout);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [user, isPinAuthenticated]);

  const handleLogout = async () => {
    logActivity('logged out');
    await logout();
    setIsPinAuthenticated(false);
  };

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (user?.pin && pinInput === user.pin) {
      setIsPinAuthenticated(true);
      setPinInput('');
      logActivity('authenticated via PIN');
    } else {
      alert('Invalid PIN');
    }
  };

  const handleGoogleLogin = async () => {
    try {
      setIsLoggingIn(true);
      setAuthError(null);
      await signInWithGoogle();
      logActivity('logged in via Google');
    } catch (error: any) {
      console.error('Login error:', error);
      if (error.code === 'auth/popup-closed-by-user') {
        setAuthError('Login cancelled. Please try again.');
      } else {
        setAuthError('An error occurred during login. Please check your connection.');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  if (loading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-bg gap-4">
        <div className="relative">
          <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-accent-green"></div>
          <PackageSearch size={24} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-accent-green animate-pulse" />
        </div>
        <p className="text-white/40 font-medium animate-pulse">Initializing Secure Session...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-bg relative overflow-hidden">
        {/* Background Elements */}
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none opacity-20">
          <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-accent-green/20 rounded-full blur-[120px]" />
          <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-accent-green/10 rounded-full blur-[120px]" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 max-w-6xl w-full h-full lg:h-auto lg:aspect-[16/10] glass-card overflow-hidden m-4 relative z-10">
          {/* Left Side: Branding & Info */}
          <div className="hidden lg:flex flex-col justify-between p-12 bg-accent-green/5 border-r border-white/5">
            <div>
              <div className="w-12 h-12 bg-accent-green/20 rounded-xl flex items-center justify-center mb-6">
                <PackageSearch size={24} className="text-accent-green" />
              </div>
              <h1 className="text-4xl font-bold mb-4">Gugan Paddy</h1>
              <p className="text-xl text-white/60 leading-relaxed mb-8">
                Enterprise-grade management system for modern rice manufacturing and distribution.
              </p>
              
              <div className="space-y-6">
                {[
                  { icon: Shield, title: 'Secure SSO', desc: 'Protected by Google Identity Services' },
                  { icon: CheckCircle, title: 'Real-time Tracking', desc: 'Monitor intake, processing, and dispatch' },
                  { icon: TrendingUp, title: 'Financial Insights', desc: 'Comprehensive ledger and report management' }
                ].map((feature, i) => (
                  <div key={i} className="flex items-start gap-4">
                    <div className="p-2 bg-white/5 rounded-lg">
                      <feature.icon size={20} className="text-accent-green" />
                    </div>
                    <div>
                      <h4 className="font-bold text-white/90">{feature.title}</h4>
                      <p className="text-sm text-white/40">{feature.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            
            <div className="text-xs text-white/20">
              © 2024 Gugan Paddy Rice Manufacturers. All rights reserved.
            </div>
          </div>

          {/* Right Side: Login Form */}
          <div className="flex flex-col items-center justify-center p-8 lg:p-12">
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="w-full max-w-sm text-center"
            >
              <div className="lg:hidden w-16 h-16 bg-accent-green/20 rounded-2xl flex items-center justify-center mx-auto mb-6">
                <PackageSearch size={32} className="text-accent-green" />
              </div>
              
              <h2 className="text-3xl font-bold mb-2">Welcome Back</h2>
              <p className="text-white/40 mb-10">Please sign in to access the management dashboard.</p>
              
              {authError && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="bg-accent-red/10 border border-accent-red/20 text-accent-red p-4 rounded-xl mb-8 text-sm flex items-center gap-3 text-left"
                >
                  <AlertCircle size={20} className="shrink-0" />
                  <span>{authError}</span>
                </motion.div>
              )}

              <div className="space-y-4">
                <button 
                  onClick={handleGoogleLogin}
                  disabled={isLoggingIn}
                  className={`btn-primary w-full flex items-center justify-center gap-3 py-4 text-lg group relative overflow-hidden ${isLoggingIn ? 'opacity-70 cursor-not-allowed' : ''}`}
                >
                  {isLoggingIn ? (
                    <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-black"></div>
                  ) : (
                    <>
                      <img src="https://www.google.com/favicon.ico" className="w-5 h-5" alt="Google" />
                      <span>Sign in with Google</span>
                      <ArrowRight size={20} className="absolute right-4 translate-x-4 opacity-0 group-hover:translate-x-0 group-hover:opacity-100 transition-all" />
                    </>
                  )}
                </button>
                
                <p className="text-xs text-white/20 mt-8">
                  By signing in, you agree to our internal security policies and data management guidelines.
                </p>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    );
  }

  // PIN Protection for sensitive roles
  if (user.pin && !isPinAuthenticated && (user.role === 'admin' || user.role === 'editor')) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-bg p-4">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass-card p-12 max-w-md w-full text-center space-y-8"
        >
          <Lock size={48} className="mx-auto text-accent-green mb-4" />
          <h2 className="text-2xl font-bold">Enter Security PIN</h2>
          <form onSubmit={handlePinSubmit} className="space-y-6">
            <input 
              type="password" 
              maxLength={4}
              placeholder="****"
              className="input-field text-center text-3xl tracking-[1em] w-full"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              autoFocus
            />
            <button type="submit" className="btn-primary w-full py-4">Unlock System</button>
            <button type="button" onClick={handleLogout} className="text-white/40 hover:text-white transition-colors">Logout</button>
          </form>
        </motion.div>
      </div>
    );
  }

  // Approval Protection
  if (!user.approved) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-bg p-4 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none opacity-20">
          <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-accent-yellow/20 rounded-full blur-[120px]" />
        </div>
        
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card p-12 max-w-md w-full text-center space-y-8 relative z-10"
        >
          <div className="w-20 h-20 bg-accent-yellow/20 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertCircle size={40} className="text-accent-yellow animate-pulse" />
          </div>
          <h2 className="text-3xl font-bold">Access Pending</h2>
          <div className="space-y-4">
            <p className="text-white/60 leading-relaxed">
              Your account has been registered successfully. However, for security reasons, an administrator must manually approve your access.
            </p>
            <div className="p-4 bg-white/5 rounded-xl border border-white/10 text-left">
              <p className="text-xs text-white/40 uppercase font-bold mb-1">Registered Email</p>
              <p className="text-sm font-medium">{user.email}</p>
            </div>
          </div>
          <div className="pt-4 space-y-4">
            <p className="text-xs text-white/20">Please contact the system administrator to expedite your approval.</p>
            <button 
              onClick={handleLogout} 
              className="w-full py-4 rounded-xl border border-white/10 hover:bg-white/5 transition-all text-white/60 hover:text-white flex items-center justify-center gap-2"
            >
              <LogOut size={18} />
              <span>Sign Out</span>
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'rice-intake', label: 'Rice Intake', icon: PackageSearch },
    { id: 'unloading', label: 'Unloading', icon: Truck },
    { id: 'processing', label: 'Processing', icon: Factory },
    { id: 'dispatch', label: 'Dispatch', icon: Truck },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'rice-sales', label: 'Rice Sales', icon: ShoppingBag },
    { id: 'investments', label: 'Investments & Expenses', icon: TrendingUp },
    { id: 'reports', label: 'Reports', icon: FileText },
    { id: 'chat', label: 'Chat', icon: MessageSquare },
  ];

  if (user.email === 'srikumaran2314@gmail.com') {
    navItems.push({ id: 'admin', label: 'Super Admin', icon: Shield });
  } else if (user.role === 'admin') {
    navItems.push({ id: 'admin', label: 'System Config', icon: Settings2 });
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard': return <Dashboard />;
      case 'rice-intake': return <RiceIntake />;
      case 'unloading': return <Unloading />;
      case 'processing': return <Processing />;
      case 'dispatch': return <Dispatch />;
      case 'payments': return <Payments />;
      case 'customers': return <Customers />;
      case 'rice-sales': return <RiceSales />;
      case 'investments': return <InvestmentsExpenses />;
      case 'reports': return <Reports />;
      case 'chat': return <Chat />;
      case 'admin': return <AdminPanel />;
      default: return <Dashboard />;
    }
  };

  return (
    <div className="flex h-screen bg-bg overflow-hidden">
      {/* Sidebar */}
      <motion.aside 
        initial={false}
        animate={{ width: isSidebarOpen ? 280 : 80 }}
        className="glass-card m-4 mr-0 flex flex-col overflow-hidden relative z-20"
      >
        <div className="p-6 flex items-center justify-between">
          {isSidebarOpen && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center gap-3"
            >
              <div className="w-8 h-8 bg-accent-green/20 rounded-lg flex items-center justify-center">
                <PackageSearch size={18} className="text-accent-green" />
              </div>
              <h1 className="text-xl font-bold whitespace-nowrap">Gugan Paddy</h1>
            </motion.div>
          )}
          <button 
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="p-2 hover:bg-white/5 rounded-xl transition-colors"
          >
            {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <nav className="flex-1 px-4 py-2 space-y-2 overflow-y-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-4 p-3 rounded-xl transition-all relative ${
                activeTab === item.id 
                  ? 'bg-accent-green text-black font-semibold' 
                  : 'text-white/60 hover:bg-white/5 hover:text-white'
              }`}
            >
              <item.icon size={20} />
              {isSidebarOpen && <span>{item.label}</span>}
              {item.id === 'admin' && pendingUsersCount > 0 && (
                <span className={`absolute ${isSidebarOpen ? 'right-4' : 'top-2 right-2'} w-5 h-5 bg-accent-red text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-bg shadow-lg animate-pulse`}>
                  {pendingUsersCount}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-white/5">
          <div className={`flex items-center gap-4 p-3 rounded-xl ${isSidebarOpen ? '' : 'justify-center'}`}>
            {user.photoURL ? (
              <img src={user.photoURL} alt={user.displayName} className="w-8 h-8 rounded-full border border-white/10" />
            ) : (
              <UserCircle size={24} className="text-white/40" />
            )}
            {isSidebarOpen && (
              <div className="flex-1 overflow-hidden">
                <p className="text-sm font-medium truncate">{user.displayName}</p>
                <p className="text-xs text-white/40 truncate capitalize">{user.role}</p>
              </div>
            )}
          </div>
          <button 
            onClick={handleLogout}
            className={`w-full flex items-center gap-4 p-3 rounded-xl text-accent-red hover:bg-accent-red/10 transition-all mt-2 ${isSidebarOpen ? '' : 'justify-center'}`}
          >
            <LogOut size={20} />
            {isSidebarOpen && <span>Logout</span>}
          </button>
        </div>
      </motion.aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="h-16 flex items-center justify-between px-8 border-b border-white/5 bg-bg/80 backdrop-blur-md sticky top-0 z-10">
          <h2 className="text-xl font-semibold capitalize">
            {activeTab.replace('-', ' ')}
          </h2>
          <div className="flex items-center gap-4">
            <div className="relative">
              <button 
                onClick={() => setShowNotifications(!showNotifications)}
                className="p-2 hover:bg-white/5 rounded-xl relative transition-colors"
              >
                <Bell size={20} className="text-white/60" />
                {notifications.some(n => !n.read) && (
                  <span className="absolute top-2 right-2 w-2 h-2 bg-accent-red rounded-full border-2 border-bg" />
                )}
              </button>
              
              <AnimatePresence>
                {showNotifications && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className="absolute right-0 mt-4 w-80 glass-card z-50 overflow-hidden"
                  >
                    <div className="p-4 border-b border-white/5 flex items-center justify-between">
                      <h4 className="font-bold">Notifications</h4>
                      <span className="text-[10px] bg-accent-red/20 text-accent-red px-2 py-0.5 rounded-full font-bold uppercase">Alerts</span>
                    </div>
                    <div className="max-h-96 overflow-y-auto">
                      {notifications.length > 0 ? (
                        notifications.map((n) => (
                          <div key={n.id} className="p-4 hover:bg-white/5 border-b border-white/5 last:border-0 transition-colors">
                            <p className="text-sm font-bold mb-1">{n.title}</p>
                            <p className="text-xs text-white/40 leading-relaxed">{n.message}</p>
                          </div>
                        ))
                      ) : (
                        <div className="p-8 text-center text-white/20">
                          <Bell size={32} className="mx-auto mb-2 opacity-20" />
                          <p className="text-sm">No new notifications</p>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <div className="h-6 w-[1px] bg-white/10 mx-2" />
            <div className="text-right hidden sm:block">
              <p className="text-xs text-white/40">{new Date().toLocaleDateString('en-GB', { dateStyle: 'full' })}</p>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.2 }}
            >
              {renderContent()}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
