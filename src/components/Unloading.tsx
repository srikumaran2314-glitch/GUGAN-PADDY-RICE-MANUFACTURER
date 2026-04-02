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
  XCircle
} from 'lucide-react';
import { collection, onSnapshot, query, orderBy, addDoc, serverTimestamp, doc, updateDoc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useStore } from '../store';
import { motion, AnimatePresence } from 'motion/react';

export default function Unloading() {
  const { user, logActivity } = useStore();
  const [entries, setEntries] = useState<any[]>([]);
  const [unloadingLogs, setUnloadingLogs] = useState<any[]>([]);
  const [selectedEntry, setSelectedEntry] = useState<any>(null);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    bagsUsed: 0,
    labourCount: 0,
    description: '',
    date: new Date().toISOString().split('T')[0]
  });

  useEffect(() => {
    const unsubEntries = onSnapshot(collection(db, 'rice_entries'), (snapshot) => {
      setEntries(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const qLogs = query(collection(db, 'unloading_logs'), orderBy('timestamp', 'desc'));
    const unsubLogs = onSnapshot(qLogs, (snapshot) => {
      setUnloadingLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => {
      unsubEntries();
      unsubLogs();
    };
  }, []);

  const handleUnloadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEntry) return;

    const totalUsed = (selectedEntry.unloadedBags || 0) + formData.bagsUsed;
    if (totalUsed > selectedEntry.bags) {
      alert('Cannot unload more bags than available in intake.');
      return;
    }

    try {
      // Log Unloading
      await addDoc(collection(db, 'unloading_logs'), {
        entryId: selectedEntry.id,
        clientName: selectedEntry.clientName,
        bagsUsed: Number(formData.bagsUsed),
        labourCount: Number(formData.labourCount),
        description: formData.description,
        date: formData.date,
        timestamp: serverTimestamp(),
        createdBy: user?.uid
      });

      // Update Entry
      await updateDoc(doc(db, 'rice_entries', selectedEntry.id), {
        unloadedBags: totalUsed,
        status: totalUsed === selectedEntry.bags ? 'Unloaded' : 'Processing'
      });

      setShowForm(false);
      setFormData({ bagsUsed: 0, labourCount: 0, description: '', date: new Date().toISOString().split('T')[0] });
      logActivity(`unloaded ${formData.bagsUsed} bags for ${selectedEntry.clientName}`);
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-2xl font-bold">Unloading Tracking</h3>
          <p className="text-white/40">Manage rice unloading from intake entries</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Active Intake Entries */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-card p-6">
            <h4 className="font-bold mb-6 flex items-center gap-2">
              <Package size={18} className="text-accent-yellow" />
              Pending Unloading
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {entries.filter(e => (e.unloadedBags || 0) < e.bags).map((entry) => (
                <div 
                  key={entry.id}
                  onClick={() => {
                    setSelectedEntry(entry);
                    setShowForm(true);
                  }}
                  className="p-4 rounded-xl bg-white/5 border border-white/10 hover:border-accent-yellow transition-all cursor-pointer group"
                >
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <p className="font-bold text-lg">{entry.clientName}</p>
                      <p className="text-xs text-white/40">{entry.riceMill}</p>
                    </div>
                    <span className="text-[10px] bg-accent-yellow/20 text-accent-yellow px-2 py-0.5 rounded-full font-bold uppercase">
                      {entry.bags - (entry.unloadedBags || 0)} Left
                    </span>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-white/40">Total Bags</span>
                      <span>{entry.bags}</span>
                    </div>
                    <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-accent-yellow transition-all duration-500"
                        style={{ width: `${((entry.unloadedBags || 0) / entry.bags) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Unloading History */}
        <div className="space-y-6">
          <div className="glass-card p-6 h-full flex flex-col">
            <h4 className="font-bold mb-6 flex items-center gap-2">
              <History size={18} className="text-accent-green" />
              Recent Logs
            </h4>
            <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
              {unloadingLogs.map((log) => (
                <div key={log.id} className="text-xs border-l-2 border-accent-yellow/30 pl-3 py-1">
                  <p className="text-white/80">
                    <span className="font-bold text-accent-yellow">{log.bagsUsed} Bags</span> unloaded for {log.clientName}
                  </p>
                  <p className="text-[10px] text-white/20 mt-1">
                    {log.date} • {log.labourCount} Labour
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Unloading Form Modal */}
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
                  <h3 className="text-xl font-bold">Log Unloading</h3>
                  <p className="text-xs text-white/40">{selectedEntry.clientName}</p>
                </div>
                <button onClick={() => setShowForm(false)} className="text-white/40 hover:text-white">
                  <XCircle size={24} />
                </button>
              </div>
              <form onSubmit={handleUnloadSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Bags to Unload</label>
                    <input 
                      type="number" 
                      required
                      max={selectedEntry.bags - (selectedEntry.unloadedBags || 0)}
                      className="input-field w-full"
                      value={formData.bagsUsed}
                      onChange={(e) => setFormData({...formData, bagsUsed: Number(e.target.value)})}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Labour Count</label>
                    <input 
                      type="number" 
                      required
                      className="input-field w-full"
                      value={formData.labourCount}
                      onChange={(e) => setFormData({...formData, labourCount: Number(e.target.value)})}
                    />
                  </div>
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
                <div>
                  <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Description</label>
                  <textarea 
                    className="input-field w-full h-24 resize-none"
                    value={formData.description}
                    onChange={(e) => setFormData({...formData, description: e.target.value})}
                    placeholder="Enter details..."
                  />
                </div>
                <button type="submit" className="btn-primary w-full py-3 mt-4">Record Unloading</button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
