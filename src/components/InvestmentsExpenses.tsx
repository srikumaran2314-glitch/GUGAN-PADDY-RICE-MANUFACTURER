import React, { useEffect, useState } from 'react';
import { 
  Plus, 
  Search, 
  Filter, 
  Download, 
  TrendingUp, 
  TrendingDown, 
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  MoreVertical,
  Trash2,
  Edit2,
  CheckCircle2,
  XCircle
} from 'lucide-react';
import { collection, onSnapshot, query, orderBy, addDoc, serverTimestamp, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useStore } from '../store';
import { motion, AnimatePresence } from 'motion/react';

export default function InvestmentsExpenses() {
  const { user, logActivity } = useStore();
  const [entries, setEntries] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    type: 'Expense',
    category: 'Labour',
    amount: 0,
    description: '',
    date: new Date().toISOString().split('T')[0]
  });

  useEffect(() => {
    const q = query(collection(db, 'investments_expenses'), orderBy('date', 'desc'));
    const unsub = onSnapshot(q, (snapshot) => {
      setEntries(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    return () => unsub();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'investments_expenses'), {
        ...formData,
        amount: Number(formData.amount),
        createdBy: user?.uid,
        createdAt: serverTimestamp()
      });
      setShowForm(false);
      setFormData({
        type: 'Expense',
        category: 'Labour',
        amount: 0,
        description: '',
        date: new Date().toISOString().split('T')[0]
      });
      logActivity(`added ${formData.type}: ${formData.category} - ₹${formData.amount}`);
    } catch (error) {
      console.error(error);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this entry?')) {
      await deleteDoc(doc(db, 'investments_expenses', id));
      logActivity(`deleted financial entry ${id}`);
    }
  };

  const totals = entries.reduce((acc, curr) => {
    if (curr.type === 'Investment') acc.investment += curr.amount;
    else if (curr.type === 'Expense') acc.expense += curr.amount;
    else if (curr.type === 'Revenue') acc.revenue += curr.amount;
    return acc;
  }, { investment: 0, expense: 0, revenue: 0 });

  const netProfit = totals.revenue - totals.expense;

  const filteredEntries = entries.filter(e => {
    const matchesSearch = e.description.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         e.category.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = filterType === 'all' || e.type.toLowerCase() === filterType.toLowerCase();
    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-8">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="glass-card p-6 border-l-4 border-accent-yellow">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-accent-yellow/10 rounded-xl text-accent-yellow">
              <Wallet size={20} />
            </div>
            <span className="text-[10px] font-bold text-accent-yellow uppercase">Total Investment</span>
          </div>
          <p className="text-2xl font-bold">₹{totals.investment.toLocaleString()}</p>
        </div>

        <div className="glass-card p-6 border-l-4 border-accent-red">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-accent-red/10 rounded-xl text-accent-red">
              <ArrowDownRight size={20} />
            </div>
            <span className="text-[10px] font-bold text-accent-red uppercase">Total Expenses</span>
          </div>
          <p className="text-2xl font-bold">₹{totals.expense.toLocaleString()}</p>
        </div>

        <div className="glass-card p-6 border-l-4 border-accent-green">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-accent-green/10 rounded-xl text-accent-green">
              <ArrowUpRight size={20} />
            </div>
            <span className="text-[10px] font-bold text-accent-green uppercase">Total Revenue</span>
          </div>
          <p className="text-2xl font-bold">₹{totals.revenue.toLocaleString()}</p>
        </div>

        <div className="glass-card p-6 border-l-4 border-accent-green">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-accent-green/10 rounded-xl text-accent-green">
              <TrendingUp size={20} />
            </div>
            <span className="text-[10px] font-bold text-accent-green uppercase">Net Profit</span>
          </div>
          <p className="text-2xl font-bold">₹{netProfit.toLocaleString()}</p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="flex items-center gap-4 w-full md:w-auto">
          <div className="relative flex-1 md:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-white/20" size={18} />
            <input 
              type="text" 
              placeholder="Search transactions..."
              className="input-field pl-10 w-full"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <select 
            className="input-field"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
          >
            <option value="all">All Types</option>
            <option value="investment">Investment</option>
            <option value="expense">Expense</option>
            <option value="revenue">Revenue</option>
          </select>
        </div>
        <button 
          onClick={() => setShowForm(true)}
          className="btn-primary flex items-center gap-2 w-full md:w-auto justify-center"
        >
          <Plus size={18} />
          New Transaction
        </button>
      </div>

      {/* Transactions Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="text-xs text-white/40 uppercase tracking-wider border-b border-white/5">
              <tr>
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4">Type</th>
                <th className="px-6 py-4">Category</th>
                <th className="px-6 py-4">Description</th>
                <th className="px-6 py-4 text-right">Amount</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredEntries.map((entry) => (
                <tr key={entry.id} className="group hover:bg-white/5 transition-colors">
                  <td className="px-6 py-4 text-sm font-medium">{entry.date}</td>
                  <td className="px-6 py-4">
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                      entry.type === 'Investment' ? 'bg-accent-yellow/20 text-accent-yellow' :
                      entry.type === 'Expense' ? 'bg-accent-red/20 text-accent-red' :
                      'bg-accent-green/20 text-accent-green'
                    }`}>
                      {entry.type}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-white/60">{entry.category}</td>
                  <td className="px-6 py-4 text-sm text-white/60 max-w-xs truncate">{entry.description}</td>
                  <td className={`px-6 py-4 text-sm font-bold text-right ${
                    entry.type === 'Expense' ? 'text-accent-red' : 'text-accent-green'
                  }`}>
                    {entry.type === 'Expense' ? '-' : '+'}₹{entry.amount.toLocaleString()}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button 
                      onClick={() => handleDelete(entry.id)}
                      className="p-2 text-white/20 hover:text-accent-red transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Transaction Form Modal */}
      <AnimatePresence>
        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card p-8 max-w-md w-full"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold">New Transaction</h3>
                <button onClick={() => setShowForm(false)} className="text-white/40 hover:text-white">
                  <XCircle size={24} />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Type</label>
                    <select 
                      className="input-field w-full"
                      value={formData.type}
                      onChange={(e) => setFormData({...formData, type: e.target.value})}
                    >
                      <option value="Expense">Expense</option>
                      <option value="Investment">Investment</option>
                      <option value="Revenue">Revenue</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Category</label>
                    <select 
                      className="input-field w-full"
                      value={formData.category}
                      onChange={(e) => setFormData({...formData, category: e.target.value})}
                    >
                      {formData.type === 'Expense' ? (
                        <>
                          <option value="Labour">Labour</option>
                          <option value="Transport">Transport</option>
                          <option value="Maintenance">Maintenance</option>
                          <option value="Current Bill">Current Bill</option>
                          <option value="Utility">Utility</option>
                          <option value="Fuel">Fuel</option>
                          <option value="Tax/Govt Fees">Tax/Govt Fees</option>
                          <option value="Raw Material">Raw Material</option>
                          <option value="Other">Other</option>
                        </>
                      ) : formData.type === 'Investment' ? (
                        <>
                          <option value="Capital">Capital</option>
                          <option value="Machine">Machine</option>
                          <option value="Infrastructure">Infrastructure</option>
                        </>
                      ) : (
                        <>
                          <option value="Rice Sale">Rice Sale</option>
                          <option value="Black Rice Sale">Black Rice Sale</option>
                          <option value="Service Fee">Service Fee</option>
                        </>
                      )}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Amount (₹)</label>
                  <input 
                    type="number" 
                    required
                    className="input-field w-full"
                    value={formData.amount}
                    onChange={(e) => setFormData({...formData, amount: Number(e.target.value)})}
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
                <div>
                  <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Description</label>
                  <textarea 
                    className="input-field w-full h-24 resize-none"
                    value={formData.description}
                    onChange={(e) => setFormData({...formData, description: e.target.value})}
                    placeholder="Enter details..."
                  />
                </div>
                <button type="submit" className="btn-primary w-full py-3 mt-4">Save Transaction</button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
