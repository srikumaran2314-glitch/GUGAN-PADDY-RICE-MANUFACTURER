import React, { useEffect, useState } from 'react';
import { collection, onSnapshot, query, orderBy, limit } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useStore } from '../store';
import { 
  TrendingUp, 
  Package, 
  CheckCircle2, 
  AlertCircle, 
  DollarSign, 
  ArrowUpRight, 
  ArrowDownRight,
  Truck,
  History,
  Clock
} from 'lucide-react';
import { motion } from 'motion/react';

export default function Dashboard() {
  const { user } = useStore();
  const [stats, setStats] = useState({
    totalRiceReceived: 0,
    totalProcessedBags: 0,
    pendingBags: 0,
    totalRevenue: 0,
    totalExpenses: 0,
    netProfit: 0,
    pendingPayments: 0,
    completedOrders: 0,
    pendingDispatchBags: 0,
    pendingDispatchEntries: 0
  });

  const [recentLogs, setRecentLogs] = useState<any[]>([]);
  const [pendingAlerts, setPendingAlerts] = useState<any[]>([]);

  useEffect(() => {
    // Rice Entries Stats
    const unsubRice = onSnapshot(collection(db, 'rice_entries'), (snapshot) => {
      let totalBags = 0;
      let pending = 0;
      let completed = 0;
      let pendingDispatchBags = 0;
      let pendingDispatchEntries = 0;
      
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        totalBags += data.bags || 0;
        const unloaded = data.unloadedBags || 0;
        pending += (data.bags || 0) - unloaded;
        if (data.status === 'Completed') completed++;
        
        const delivered = data.deliveredBags || 0;
        if (delivered < (data.bags || 0)) {
          pendingDispatchEntries++;
          pendingDispatchBags += (data.bags || 0) - delivered;
        }
      });
      
      setStats(prev => ({ 
        ...prev, 
        totalRiceReceived: totalBags, 
        pendingBags: pending,
        completedOrders: completed,
        pendingDispatchBags,
        pendingDispatchEntries
      }));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'rice_entries');
    });

    // Financial Stats
    const unsubPayments = onSnapshot(collection(db, 'payments'), (snapshot) => {
      let revenue = 0;
      let pendingPay = 0;
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        revenue += data.advancePaid || 0;
        // Also add history payments
        if (data.history) {
          data.history.forEach((h: any) => {
            revenue += h.amount || 0;
          });
        }
        if (data.status !== 'Paid') pendingPay += data.remainingAmount || 0;
      });
      setStats(prev => ({ ...prev, totalRevenue: revenue, pendingPayments: pendingPay }));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'payments');
    });

    const unsubExpenses = onSnapshot(collection(db, 'investments_expenses'), (snapshot) => {
      let totalExp = 0;
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        totalExp += (data.amount || 0);
      });
      setStats(prev => ({ ...prev, totalExpenses: totalExp }));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'investments_expenses');
    });

    // Processing Stats
    const unsubProcessing = onSnapshot(collection(db, 'processing_outputs'), (snapshot) => {
      let totalProcessed = 0;
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        totalProcessed += (data.whiteRiceBags || 0) + (data.halfBrokenBags || 0) + (data.mixedRiceBags || 0);
      });
      setStats(prev => ({ ...prev, totalProcessedBags: totalProcessed }));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'processing_outputs');
    });

    // Activity Logs - Only for Admins
    let unsubLogs = () => {};
    if (user?.role === 'admin') {
      const qLogs = query(collection(db, 'activity_logs'), orderBy('timestamp', 'desc'), limit(5));
      unsubLogs = onSnapshot(qLogs, (snapshot) => {
        setRecentLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, 'activity_logs');
      });
    }

    return () => {
      unsubRice();
      unsubPayments();
      unsubExpenses();
      unsubProcessing();
      unsubLogs();
    };
  }, [user]);

  const cards = [
    { label: 'Total Rice Received', value: `${stats.totalRiceReceived} Bags`, icon: Package, color: 'text-accent-yellow' },
    { label: 'Total Processed', value: `${stats.totalProcessedBags} Bags`, icon: CheckCircle2, color: 'text-accent-green' },
    { label: 'Pending Bags', value: `${stats.pendingBags} Bags`, icon: AlertCircle, color: 'text-accent-yellow' },
    { label: 'Total Revenue', value: `₹${stats.totalRevenue.toLocaleString()}`, icon: DollarSign, color: 'text-accent-green' },
    { label: 'Total Expenses', value: `₹${stats.totalExpenses.toLocaleString()}`, icon: ArrowDownRight, color: 'text-accent-red' },
    { label: 'Net Profit', value: `₹${(stats.totalRevenue - stats.totalExpenses).toLocaleString()}`, icon: TrendingUp, color: 'text-accent-green' },
  ];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {cards.map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="glass-card p-6 flex items-center gap-6"
          >
            <div className={`p-4 rounded-2xl bg-white/5 ${card.color}`}>
              <card.icon size={24} />
            </div>
            <div>
              <p className="text-sm text-white/40 mb-1">{card.label}</p>
              <p className="text-2xl font-bold">{card.value}</p>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Alerts Section */}
        <div className="glass-card p-8">
          <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
            <AlertCircle size={20} className="text-accent-yellow" />
            Pending Alerts
          </h3>
          <div className="space-y-4">
            {stats.pendingPayments > 0 && (
              <div className="p-4 rounded-xl bg-accent-red/10 border border-accent-red/20 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <DollarSign size={18} className="text-accent-red" />
                  <span className="text-sm">Pending Payments</span>
                </div>
                <span className="font-bold text-accent-red">₹{stats.pendingPayments.toLocaleString()}</span>
              </div>
            )}
            {stats.pendingBags > 0 && (
              <div className="p-4 rounded-xl bg-accent-yellow/10 border border-accent-yellow/20 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Package size={18} className="text-accent-yellow" />
                  <span className="text-sm">Bags Awaiting Unloading</span>
                </div>
                <span className="font-bold text-accent-yellow">{stats.pendingBags} Bags</span>
              </div>
            )}
            {stats.pendingDispatchBags > 0 && (
              <div className="p-4 rounded-xl bg-accent-green/10 border border-accent-green/20 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Truck size={18} className="text-accent-green" />
                  <span className="text-sm">Pending Dispatch</span>
                </div>
                <div className="text-right">
                  <p className="font-bold text-accent-green">{stats.pendingDispatchBags} Bags</p>
                  <p className="text-[10px] text-white/40">{stats.pendingDispatchEntries} Clients</p>
                </div>
              </div>
            )}
            {stats.pendingPayments === 0 && stats.pendingBags === 0 && stats.pendingDispatchBags === 0 && (
              <div className="text-center py-8 text-white/20">
                <CheckCircle2 size={32} className="mx-auto mb-2 opacity-20" />
                <p className="text-sm">No pending alerts</p>
              </div>
            )}
          </div>
        </div>

        {/* Recent Activity Section */}
        <div className="glass-card p-8">
          <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
            <History size={20} className="text-accent-green" />
            Recent Activity
          </h3>
          <div className="space-y-6">
            {recentLogs.length > 0 ? (
              recentLogs.map((log) => (
                <div key={log.id} className="flex items-start gap-4">
                  <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center flex-shrink-0">
                    <Clock size={14} className="text-white/40" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">
                      <span className="text-accent-green">{log.userName}</span> {log.action}
                    </p>
                    <p className="text-xs text-white/20 mt-1">
                      {log.timestamp?.toDate().toLocaleString()}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-white/20">
                <p className="text-sm">No recent activity</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
