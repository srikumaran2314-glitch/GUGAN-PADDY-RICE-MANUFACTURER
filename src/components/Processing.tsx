import React, { useEffect, useState } from 'react';
import { 
  Factory, 
  Package, 
  History, 
  Plus, 
  Search, 
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  XCircle,
  TrendingUp,
  Scale
} from 'lucide-react';
import { collection, onSnapshot, query, orderBy, addDoc, serverTimestamp, doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useStore } from '../store';
import { motion, AnimatePresence } from 'motion/react';

export default function Processing() {
  const { user, logActivity } = useStore();
  const [entries, setEntries] = useState<any[]>([]);
  const [processingLogs, setProcessingLogs] = useState<any[]>([]);
  const [selectedEntry, setSelectedEntry] = useState<any>(null);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    whiteRiceBags: 0,
    halfBrokenBags: 0,
    halfBrokenWeight: 0,
    mixedRiceBags: 0,
    mixedRiceWeight: 0,
    blackRiceBagSize: 0,
    blackRiceTotalWeight: 0,
    blackRiceOption: 'Self',
    blackRiceSaleAmount: 0,
    blackRiceProfit: 0,
    blackRiceClientShare: 0,
    date: new Date().toISOString().split('T')[0]
  });

  useEffect(() => {
    const unsubEntries = onSnapshot(collection(db, 'rice_entries'), (snapshot) => {
      setEntries(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const qLogs = query(collection(db, 'processing_outputs'), orderBy('timestamp', 'desc'));
    const unsubLogs = onSnapshot(qLogs, (snapshot) => {
      setProcessingLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => {
      unsubEntries();
      unsubLogs();
    };
  }, []);

  const handleProcessingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEntry) return;

    const totalOutputWeight = 
      (formData.whiteRiceBags * 75) + // Assuming 75kg per white rice bag
      formData.halfBrokenWeight + 
      formData.mixedRiceWeight + 
      formData.blackRiceTotalWeight;

    const yieldPercentage = (totalOutputWeight / selectedEntry.totalWeight) * 100;

    try {
      // Log Processing
      await addDoc(collection(db, 'processing_outputs'), {
        entryId: selectedEntry.id,
        clientName: selectedEntry.clientName,
        ...formData,
        totalOutputWeight,
        yieldPercentage,
        timestamp: serverTimestamp(),
        createdBy: user?.uid
      });

      // Update Entry
      await updateDoc(doc(db, 'rice_entries', selectedEntry.id), {
        status: 'Processed',
        yieldPercentage
      });

      setShowForm(false);
      setFormData({
        whiteRiceBags: 0,
        halfBrokenBags: 0,
        halfBrokenWeight: 0,
        mixedRiceBags: 0,
        mixedRiceWeight: 0,
        blackRiceBagSize: 0,
        blackRiceTotalWeight: 0,
        blackRiceOption: 'Self',
        blackRiceSaleAmount: 0,
        blackRiceProfit: 0,
        blackRiceClientShare: 0,
        date: new Date().toISOString().split('T')[0]
      });
      logActivity(`logged processing output for ${selectedEntry.clientName}`);
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-2xl font-bold">Processing Output</h3>
          <p className="text-white/40">Record and analyze rice processing results</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Pending Processing */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-card p-6">
            <h4 className="font-bold mb-6 flex items-center gap-2">
              <Factory size={18} className="text-accent-yellow" />
              Awaiting Processing
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {entries.filter(e => e.status === 'Unloaded').map((entry) => (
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
                      Ready
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-white/40">
                    <div className="flex items-center gap-1">
                      <Package size={12} />
                      <span>{entry.bags} Bags</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Scale size={12} />
                      <span>{entry.totalWeight} kg</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Processing History */}
        <div className="space-y-6">
          <div className="glass-card p-6 h-full flex flex-col">
            <h4 className="font-bold mb-6 flex items-center gap-2">
              <History size={18} className="text-accent-green" />
              Recent Outputs
            </h4>
            <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
              {processingLogs.map((log) => (
                <div key={log.id} className="text-xs border-l-2 border-accent-green/30 pl-3 py-1">
                  <div className="flex justify-between items-start">
                    <p className="text-white/80">
                      <span className="font-bold text-accent-green">{log.yieldPercentage?.toFixed(1)}% Yield</span> for {log.clientName}
                    </p>
                  </div>
                  <p className="text-[10px] text-white/20 mt-1">
                    {log.date} • {log.whiteRiceBags} White Rice Bags
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Processing Form Modal */}
      <AnimatePresence>
        {showForm && selectedEntry && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card p-8 max-w-2xl w-full overflow-y-auto max-h-[90vh]"
            >
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-xl font-bold">Record Processing Output</h3>
                  <p className="text-xs text-white/40">{selectedEntry.clientName} - {selectedEntry.totalWeight}kg Input</p>
                </div>
                <button onClick={() => setShowForm(false)} className="text-white/40 hover:text-white">
                  <XCircle size={24} />
                </button>
              </div>
              <form onSubmit={handleProcessingSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">White Rice Bags</label>
                    <input 
                      type="number" 
                      required
                      className="input-field w-full"
                      value={formData.whiteRiceBags}
                      onChange={(e) => setFormData({...formData, whiteRiceBags: Number(e.target.value)})}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Half Broken Bags</label>
                    <input 
                      type="number" 
                      className="input-field w-full"
                      value={formData.halfBrokenBags}
                      onChange={(e) => setFormData({...formData, halfBrokenBags: Number(e.target.value)})}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Half Broken Weight (kg)</label>
                    <input 
                      type="number" 
                      className="input-field w-full"
                      value={formData.halfBrokenWeight}
                      onChange={(e) => setFormData({...formData, halfBrokenWeight: Number(e.target.value)})}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Mixed Rice Bags</label>
                    <input 
                      type="number" 
                      className="input-field w-full"
                      value={formData.mixedRiceBags}
                      onChange={(e) => setFormData({...formData, mixedRiceBags: Number(e.target.value)})}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Mixed Rice Weight (kg)</label>
                    <input 
                      type="number" 
                      className="input-field w-full"
                      value={formData.mixedRiceWeight}
                      onChange={(e) => setFormData({...formData, mixedRiceWeight: Number(e.target.value)})}
                    />
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-white/5 space-y-4">
                  <h5 className="text-sm font-bold flex items-center gap-2">
                    <TrendingUp size={16} className="text-accent-yellow" />
                    Black Rice Details
                  </h5>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Bag Size (kg)</label>
                      <input 
                        type="number" 
                        className="input-field w-full"
                        value={formData.blackRiceBagSize}
                        onChange={(e) => setFormData({...formData, blackRiceBagSize: Number(e.target.value)})}
                      />
                    </div>
                    <div>
                      <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Total Weight (kg)</label>
                      <input 
                        type="number" 
                        className="input-field w-full"
                        value={formData.blackRiceTotalWeight}
                        onChange={(e) => setFormData({...formData, blackRiceTotalWeight: Number(e.target.value)})}
                      />
                    </div>
                    <div>
                      <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Option</label>
                      <select 
                        className="input-field w-full"
                        value={formData.blackRiceOption}
                        onChange={(e) => setFormData({...formData, blackRiceOption: e.target.value})}
                      >
                        <option value="Self">Self</option>
                        <option value="Client">Client</option>
                        <option value="Sale">Sale</option>
                      </select>
                    </div>
                  </div>
                  {formData.blackRiceOption === 'Sale' && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Sale Amount (₹)</label>
                        <input 
                          type="number" 
                          className="input-field w-full"
                          value={formData.blackRiceSaleAmount}
                          onChange={(e) => setFormData({...formData, blackRiceSaleAmount: Number(e.target.value)})}
                        />
                      </div>
                      <div>
                        <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Profit (₹)</label>
                        <input 
                          type="number" 
                          className="input-field w-full"
                          value={formData.blackRiceProfit}
                          onChange={(e) => setFormData({...formData, blackRiceProfit: Number(e.target.value)})}
                        />
                      </div>
                      <div>
                        <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Client Share (₹)</label>
                        <input 
                          type="number" 
                          className="input-field w-full"
                          value={formData.blackRiceClientShare}
                          onChange={(e) => setFormData({...formData, blackRiceClientShare: Number(e.target.value)})}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <button type="submit" className="btn-primary w-full py-4 mt-4">Complete Processing Log</button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
