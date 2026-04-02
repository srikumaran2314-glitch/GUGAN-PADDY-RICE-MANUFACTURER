import React, { useEffect, useState } from 'react';
import { collection, onSnapshot, addDoc, query, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import { useStore } from '../store';
import { Plus, Search, Filter, Package, Calendar, User, Building2, X, History } from 'lucide-react';
import { format } from 'date-fns';

export default function RiceIntake() {
  const { user, setActiveTab, setCustomerSearchTerm } = useStore();
  const [entries, setEntries] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [formData, setFormData] = useState({
    clientName: '',
    riceMillName: '',
    bags: 0,
    weightPerBag: 0,
    pricePerBag: 0,
    description: '',
    entryType: 'Client'
  });

  useEffect(() => {
    const q = query(collection(db, 'rice_entries'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snapshot) => {
      setEntries(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    return () => unsub();
  }, []);

  const totalWeight = Number((formData.bags * formData.weightPerBag).toFixed(2));
  const totalAmount = Number((formData.bags * formData.pricePerBag).toFixed(2));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user?.role !== 'editor') return;

    try {
      await addDoc(collection(db, 'rice_entries'), {
        ...formData,
        totalWeight,
        totalAmount,
        status: 'Pending',
        createdAt: new Date().toISOString(),
        createdBy: user.uid
      });
      setIsModalOpen(false);
      setFormData({
        clientName: '',
        riceMillName: '',
        bags: 0,
        weightPerBag: 0,
        pricePerBag: 0,
        description: '',
        entryType: 'Client'
      });
    } catch (error) {
      console.error('Error adding entry:', error);
    }
  };

  const filteredEntries = entries.filter(entry => 
    entry.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    entry.riceMillName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-96">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" size={20} />
          <input 
            type="text" 
            placeholder="Search by client or mill..." 
            className="input-field w-full pl-12"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        {user?.role === 'editor' && (
          <button 
            onClick={() => setIsModalOpen(true)}
            className="btn-primary flex items-center gap-2 w-full sm:w-auto"
          >
            <Plus size={20} />
            New Intake
          </button>
        )}
      </div>

      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/5 bg-white/5">
                <th className="p-4 text-xs font-bold text-white/40 uppercase tracking-wider">Client / Mill</th>
                <th className="p-4 text-xs font-bold text-white/40 uppercase tracking-wider">Bags / Weight</th>
                <th className="p-4 text-xs font-bold text-white/40 uppercase tracking-wider">Amount</th>
                <th className="p-4 text-xs font-bold text-white/40 uppercase tracking-wider">Type / Status</th>
                <th className="p-4 text-xs font-bold text-white/40 uppercase tracking-wider">Date</th>
                <th className="p-4 text-xs font-bold text-white/40 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredEntries.map((entry) => (
                <tr key={entry.id} className="hover:bg-white/5 transition-colors">
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <p className="font-medium">{entry.clientName}</p>
                      <button 
                        onClick={() => {
                          setCustomerSearchTerm(entry.clientName);
                          setActiveTab('customers');
                        }}
                        className="p-1 hover:bg-white/10 rounded-lg text-white/40 hover:text-accent-green transition-colors"
                        title="View Customer History"
                      >
                        <History size={14} />
                      </button>
                    </div>
                    <p className="text-xs text-white/40">{entry.riceMillName}</p>
                  </td>
                  <td className="p-4">
                    <p className="font-medium">{entry.bags} Bags</p>
                    <p className="text-xs text-white/40">{entry.totalWeight} kg Total</p>
                  </td>
                  <td className="p-4">
                    <p className="font-medium text-accent-green">₹{entry.totalAmount.toLocaleString()}</p>
                    <p className="text-xs text-white/40">₹{entry.pricePerBag}/bag</p>
                  </td>
                  <td className="p-4">
                    <div className="flex flex-col gap-1">
                      <span className="text-xs px-2 py-1 rounded-full bg-white/5 w-fit">{entry.entryType}</span>
                      <span className={`text-xs px-2 py-1 rounded-full w-fit ${
                        entry.status === 'Completed' ? 'bg-accent-green/10 text-accent-green' :
                        entry.status === 'Processing' ? 'bg-accent-yellow/10 text-accent-yellow' :
                        'bg-accent-red/10 text-accent-red'
                      }`}>
                        {entry.status}
                      </span>
                    </div>
                  </td>
                  <td className="p-4 text-xs text-white/40">
                    {format(new Date(entry.createdAt), 'dd MMM yyyy, HH:mm')}
                  </td>
                  <td className="p-4">
                    <button 
                      onClick={() => {
                        setCustomerSearchTerm(entry.clientName);
                        setActiveTab('customers');
                      }}
                      className="text-[10px] font-bold text-accent-green hover:underline uppercase tracking-wider"
                    >
                      History
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="glass-card p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-2xl font-bold">New Rice Intake</h3>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-white/5 rounded-xl">
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-xs font-bold text-white/40 uppercase">Client Name</label>
                <div className="relative">
                  <User size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
                  <input 
                    required 
                    type="text" 
                    className="input-field w-full pl-12" 
                    value={formData.clientName}
                    onChange={(e) => setFormData({ ...formData, clientName: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-white/40 uppercase">Rice Mill Name</label>
                <div className="relative">
                  <Building2 size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
                  <input 
                    required 
                    type="text" 
                    className="input-field w-full pl-12" 
                    value={formData.riceMillName}
                    onChange={(e) => setFormData({ ...formData, riceMillName: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-white/40 uppercase">Number of Bags</label>
                <div className="relative">
                  <Package size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
                  <input 
                    required 
                    type="number" 
                    min="1"
                    className="input-field w-full pl-12" 
                    value={formData.bags || ''}
                    onChange={(e) => setFormData({ ...formData, bags: parseInt(e.target.value) || 0 })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-white/40 uppercase">Weight per Bag (kg)</label>
                <input 
                  required 
                  type="number" 
                  step="0.01"
                  min="0.1"
                  className="input-field w-full" 
                  value={formData.weightPerBag || ''}
                  onChange={(e) => setFormData({ ...formData, weightPerBag: parseFloat(e.target.value) || 0 })}
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-white/40 uppercase">Price per Bag (₹)</label>
                <input 
                  required 
                  type="number" 
                  step="0.01"
                  min="0.1"
                  className="input-field w-full" 
                  value={formData.pricePerBag || ''}
                  onChange={(e) => setFormData({ ...formData, pricePerBag: parseFloat(e.target.value) || 0 })}
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-white/40 uppercase">Entry Type</label>
                <select 
                  className="input-field w-full"
                  value={formData.entryType}
                  onChange={(e) => setFormData({ ...formData, entryType: e.target.value })}
                >
                  <option value="Client">Client</option>
                  <option value="Self Purchase">Self Purchase</option>
                </select>
              </div>

              <div className="sm:col-span-2 space-y-2">
                <label className="text-xs font-bold text-white/40 uppercase">Description</label>
                <textarea 
                  className="input-field w-full h-24 resize-none" 
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>

              <div className="sm:col-span-2 p-5 bg-accent-green/5 border border-accent-green/20 rounded-2xl grid grid-cols-2 gap-6 shadow-inner">
                <div className="space-y-1">
                  <p className="text-[10px] text-accent-green uppercase font-bold tracking-wider">Calculated Total Weight</p>
                  <p className="text-2xl font-bold text-white">{totalWeight.toLocaleString()} <span className="text-sm font-normal text-white/40">kg</span></p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] text-accent-green uppercase font-bold tracking-wider">Calculated Total Amount</p>
                  <p className="text-2xl font-bold text-accent-green">₹{totalAmount.toLocaleString()}</p>
                </div>
              </div>

              <div className="sm:col-span-2 flex gap-4 mt-4">
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" className="btn-primary flex-1">Save Entry</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
