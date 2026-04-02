import React, { useEffect, useState } from 'react';
import { 
  Truck, 
  Package, 
  History, 
  Plus, 
  Search, 
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Navigation
} from 'lucide-react';
import { collection, onSnapshot, query, orderBy, addDoc, serverTimestamp, doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useStore } from '../store';
import { motion, AnimatePresence } from 'motion/react';

export default function Dispatch() {
  const { user, logActivity } = useStore();
  const [entries, setEntries] = useState<any[]>([]);
  const [dispatchLogs, setDispatchLogs] = useState<any[]>([]);
  const [selectedEntry, setSelectedEntry] = useState<any>(null);
  const [showForm, setShowForm] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [formData, setFormData] = useState({
    bagsDelivered: 0,
    vehicleNumber: '',
    driverName: '',
    date: new Date().toISOString().split('T')[0]
  });

  useEffect(() => {
    const unsubEntries = onSnapshot(collection(db, 'rice_entries'), (snapshot) => {
      setEntries(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const qLogs = query(collection(db, 'dispatch_logs'), orderBy('timestamp', 'desc'));
    const unsubLogs = onSnapshot(qLogs, (snapshot) => {
      setDispatchLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => {
      unsubEntries();
      unsubLogs();
    };
  }, []);

  const handleDispatchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEntry) return;

    const totalDelivered = (selectedEntry.deliveredBags || 0) + formData.bagsDelivered;
    if (totalDelivered > selectedEntry.bags) {
      alert('Cannot dispatch more bags than available.');
      return;
    }

    setShowConfirmation(true);
  };

  const executeDispatch = async () => {
    if (!selectedEntry) return;

    const totalDelivered = (selectedEntry.deliveredBags || 0) + formData.bagsDelivered;

    try {
      // Log Dispatch
      await addDoc(collection(db, 'dispatch_logs'), {
        entryId: selectedEntry.id,
        clientName: selectedEntry.clientName,
        bagsDelivered: Number(formData.bagsDelivered),
        vehicleNumber: formData.vehicleNumber,
        driverName: formData.driverName,
        date: formData.date,
        timestamp: serverTimestamp(),
        createdBy: user?.uid
      });

      // Update Entry
      await updateDoc(doc(db, 'rice_entries', selectedEntry.id), {
        deliveredBags: totalDelivered,
        status: totalDelivered === selectedEntry.bags ? 'Completed' : 'Dispatching'
      });

      setShowConfirmation(false);
      setShowForm(false);
      setFormData({ bagsDelivered: 0, vehicleNumber: '', driverName: '', date: new Date().toISOString().split('T')[0] });
      logActivity(`dispatched ${formData.bagsDelivered} bags for ${selectedEntry.clientName}`);
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-2xl font-bold">Dispatch Tracking</h3>
          <p className="text-white/40">Manage delivery of rice in parts</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Active Dispatch Entries */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-card p-6">
            <h4 className="font-bold mb-6 flex items-center gap-2">
              <Navigation size={18} className="text-accent-green" />
              Pending Dispatch
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {entries.filter(e => (e.deliveredBags || 0) < e.bags).map((entry) => (
                <div 
                  key={entry.id}
                  onClick={() => {
                    setSelectedEntry(entry);
                    setShowForm(true);
                  }}
                  className="p-4 rounded-xl bg-white/5 border border-white/10 hover:border-accent-green transition-all cursor-pointer group"
                >
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <p className="font-bold text-lg">{entry.clientName}</p>
                      <p className="text-xs text-white/40">{entry.riceMill}</p>
                    </div>
                    <span className="text-[10px] bg-accent-green/20 text-accent-green px-2 py-0.5 rounded-full font-bold uppercase">
                      {entry.bags - (entry.deliveredBags || 0)} Left
                    </span>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-white/40">Total Delivered</span>
                      <span>{entry.deliveredBags || 0} / {entry.bags}</span>
                    </div>
                    <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-accent-green transition-all duration-500"
                        style={{ width: `${((entry.deliveredBags || 0) / entry.bags) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Dispatch History */}
        <div className="space-y-6">
          <div className="glass-card p-6 h-full flex flex-col">
            <h4 className="font-bold mb-6 flex items-center gap-2">
              <History size={18} className="text-accent-green" />
              Recent Logs
            </h4>
            <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
              {dispatchLogs.map((log) => (
                <div key={log.id} className="text-xs border-l-2 border-accent-green/30 pl-3 py-1">
                  <p className="text-white/80">
                    <span className="font-bold text-accent-green">{log.bagsDelivered} Bags</span> dispatched for {log.clientName}
                  </p>
                  <p className="text-[10px] text-white/20 mt-1">
                    {log.date} • {log.vehicleNumber}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Dispatch Form Modal */}
      <AnimatePresence>
        {showForm && selectedEntry && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card p-8 max-w-md w-full"
            >
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-xl font-bold">Log Dispatch</h3>
                  <p className="text-xs text-white/40">{selectedEntry.clientName}</p>
                </div>
                <button onClick={() => setShowForm(false)} className="text-white/40 hover:text-white">
                  <XCircle size={24} />
                </button>
              </div>
              <form onSubmit={handleDispatchSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Bags to Dispatch</label>
                    <input 
                      type="number" 
                      required
                      max={selectedEntry.bags - (selectedEntry.deliveredBags || 0)}
                      className="input-field w-full"
                      value={formData.bagsDelivered}
                      onChange={(e) => setFormData({...formData, bagsDelivered: Number(e.target.value)})}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Vehicle Number</label>
                    <input 
                      type="text" 
                      required
                      className="input-field w-full"
                      value={formData.vehicleNumber}
                      onChange={(e) => setFormData({...formData, vehicleNumber: e.target.value})}
                      placeholder="TN 00 XX 0000"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Driver Name</label>
                  <input 
                    type="text" 
                    required
                    className="input-field w-full"
                    value={formData.driverName}
                    onChange={(e) => setFormData({...formData, driverName: e.target.value})}
                  />
                </div>
                <div>
                  <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Date</label>
                  <input 
                    type="date" 
                    required
                    className="input-field w-full"
                    value={formData.date}
                    onChange={(e) => setFormData({...formData, date: e.target.value})}
                  />
                </div>
                <button type="submit" className="btn-primary w-full py-3 mt-4">Record Dispatch</button>
              </form>
            </motion.div>
          </div>
        )}

        {showConfirmation && selectedEntry && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="glass-card p-8 max-w-sm w-full text-center space-y-6"
            >
              <div className="w-16 h-16 bg-accent-green/20 rounded-full flex items-center justify-center mx-auto">
                <AlertCircle size={32} className="text-accent-green" />
              </div>
              
              <div>
                <h3 className="text-xl font-bold mb-2">Confirm Dispatch</h3>
                <p className="text-sm text-white/60">Please verify the dispatch details before finalizing.</p>
              </div>

              <div className="bg-white/5 rounded-xl p-4 text-left space-y-3">
                <div className="flex justify-between text-xs">
                  <span className="text-white/40">Client</span>
                  <span className="font-bold">{selectedEntry.clientName}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-white/40">Bags</span>
                  <span className="font-bold text-accent-green">{formData.bagsDelivered} Bags</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-white/40">Vehicle</span>
                  <span className="font-bold">{formData.vehicleNumber}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-white/40">Driver</span>
                  <span className="font-bold">{formData.driverName}</span>
                </div>
              </div>

              <div className="flex gap-4">
                <button 
                  onClick={() => setShowConfirmation(false)}
                  className="flex-1 py-3 rounded-xl border border-white/10 hover:bg-white/5 transition-colors"
                >
                  Edit
                </button>
                <button 
                  onClick={executeDispatch}
                  className="flex-1 py-3 rounded-xl bg-accent-green text-black font-bold hover:bg-accent-green/90 transition-colors"
                >
                  Finalize
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
