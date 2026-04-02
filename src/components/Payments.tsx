import React, { useEffect, useState } from 'react';
import { collection, onSnapshot, addDoc, query, where, doc, updateDoc, setDoc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useStore } from '../store';
import { CreditCard, DollarSign, Plus, X, History, CheckCircle2, AlertCircle, Calendar, Users, Phone } from 'lucide-react';
import { format } from 'date-fns';

export default function Payments() {
  const { user, setActiveTab, setCustomerSearchTerm } = useStore();
  const [entries, setEntries] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [allPayments, setAllPayments] = useState<any[]>([]);
  const [customerEntries, setCustomerEntries] = useState<any[]>([]);
  const [selectedEntry, setSelectedEntry] = useState<any>(null);
  const [paymentData, setPaymentData] = useState<any>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    amount: 0,
    date: new Date().toISOString().split('T')[0],
    method: 'Cash',
    type: 'Incoming' // Incoming (Customer to Us) or Outgoing (Us to Customer)
  });

  useEffect(() => {
    const unsubEntries = onSnapshot(collection(db, 'rice_entries'), (snapshot) => {
      setEntries(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    
    const unsubCustomers = onSnapshot(collection(db, 'customers'), (snapshot) => {
      setCustomers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubPayments = onSnapshot(collection(db, 'payments'), (snapshot) => {
      setAllPayments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => {
      unsubEntries();
      unsubCustomers();
      unsubPayments();
    };
  }, []);

  const PaymentStatusBadge = ({ entryId }: { entryId: string }) => {
    const payment = allPayments.find(p => p.entryId === entryId);
    const status = payment?.status || 'Pending';
    
    const colors = {
      'Paid': 'bg-accent-green/20 text-accent-green border-accent-green/30',
      'Partial': 'bg-accent-yellow/20 text-accent-yellow border-accent-yellow/30',
      'Pending': 'bg-accent-red/20 text-accent-red border-accent-red/30'
    };

    return (
      <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase border ${colors[status as keyof typeof colors]}`}>
        {status}
      </span>
    );
  };

  const getCustomerPhone = (name: string) => {
    const customer = customers.find(c => c.name === name);
    return customer?.phone || 'No phone';
  };

  useEffect(() => {
    if (selectedEntry) {
      const q = query(collection(db, 'payments'), where('entryId', '==', selectedEntry.id));
      const unsub = onSnapshot(q, (snapshot) => {
        if (!snapshot.empty) {
          setPaymentData({ id: snapshot.docs[0].id, ...snapshot.docs[0].data() });
        } else {
          setPaymentData(null);
        }
      });

      // Fetch all entries for this customer to show order history
      const customerQ = query(collection(db, 'rice_entries'), where('clientName', '==', selectedEntry.clientName));
      const unsubCustomer = onSnapshot(customerQ, (snapshot) => {
        setCustomerEntries(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      });

      return () => {
        unsub();
        unsubCustomer();
      };
    }
  }, [selectedEntry]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user?.role !== 'editor' || !selectedEntry) return;

    try {
      const paymentRef = paymentData 
        ? doc(db, 'payments', paymentData.id)
        : doc(collection(db, 'payments'));

      const newHistoryItem = {
        amount: formData.amount,
        date: formData.date,
        method: formData.method,
        type: formData.type,
        createdAt: new Date().toISOString()
      };

      const currentAdvance = paymentData?.advancePaid || 0;
      // If Incoming, it increases advancePaid. If Outgoing, it decreases it (or we can track it separately)
      // For simplicity, let's say Outgoing payments to the client reduce the "net" they have paid us?
      // Actually, if we pay them, it's like they have paid us less? No.
      // Let's track "Paid to Client" separately or just adjust the balance.
      const amountChange = formData.type === 'Incoming' ? formData.amount : -formData.amount;
      const newAdvance = currentAdvance + amountChange;
      const remaining = selectedEntry.totalAmount - newAdvance;
      const status = remaining <= 0 ? 'Paid' : (newAdvance > 0 ? 'Partial' : 'Pending');

      if (paymentData) {
        await updateDoc(paymentRef, {
          advancePaid: newAdvance,
          remainingAmount: remaining,
          status,
          history: [...(paymentData.history || []), newHistoryItem]
        });
      } else {
        await setDoc(paymentRef, {
          entryId: selectedEntry.id,
          totalAmount: selectedEntry.totalAmount,
          advancePaid: newAdvance,
          remainingAmount: remaining,
          status,
          history: [newHistoryItem],
          createdAt: new Date().toISOString()
        });
      }

      setIsModalOpen(false);
      setFormData({
        amount: 0,
        date: new Date().toISOString().split('T')[0],
        method: 'Cash',
        type: 'Incoming'
      });
    } catch (error) {
      console.error('Error adding payment:', error);
    }
  };

  return (
    <div className="space-y-8">
      {/* Logo Section */}
      <div className="flex justify-center mb-4">
        <div className="glass-card p-4 flex items-center gap-4">
          <div className="w-16 h-16 bg-accent-green/20 rounded-2xl flex items-center justify-center overflow-hidden">
            {/* Placeholder for the logo */}
            <CreditCard size={32} className="text-accent-green" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Financial Ledger</h1>
            <p className="text-xs text-white/40 uppercase tracking-widest">Rice Business Bill Book</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* Entries List */}
      <div className="lg:col-span-1 space-y-4">
        <h3 className="text-lg font-bold mb-4">Select Intake Entry</h3>
        <div className="space-y-3 max-h-[calc(100vh-250px)] overflow-y-auto pr-2">
          {entries.map((entry) => (
            <button
              key={entry.id}
              onClick={() => setSelectedEntry(entry)}
              className={`w-full text-left p-4 rounded-2xl transition-all border ${
                selectedEntry?.id === entry.id 
                  ? 'bg-accent-green/10 border-accent-green' 
                  : 'bg-white/5 border-white/5 hover:bg-white/10'
              }`}
            >
              <div className="flex justify-between items-start mb-2">
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <p className="font-bold">{entry.clientName}</p>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setCustomerSearchTerm(entry.clientName);
                        setActiveTab('customers');
                      }}
                      className="p-1 hover:bg-white/10 rounded-lg text-white/40 hover:text-accent-green transition-colors"
                      title="View Customer Details"
                    >
                      <Users size={14} />
                    </button>
                  </div>
                  <p className="text-[10px] text-white/40 flex items-center gap-1">
                    <Phone size={10} /> {getCustomerPhone(entry.clientName)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-accent-green font-bold">₹{entry.totalAmount.toLocaleString()}</p>
                  <div className="mt-1">
                    {/* We need to find the payment status for this entry */}
                    <PaymentStatusBadge entryId={entry.id} />
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-4 text-xs text-white/40">
                <span className="flex items-center gap-1"><Calendar size={12} /> {format(new Date(entry.createdAt), 'dd MMM')}</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Details View */}
      <div className="lg:col-span-2">
        {selectedEntry ? (
          <div className="space-y-6">
            <div className="glass-card p-8">
              <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-8">
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <h2 className="text-2xl font-bold mb-1">{selectedEntry.clientName}</h2>
                    <button 
                      onClick={() => {
                        setCustomerSearchTerm(selectedEntry.clientName);
                        setActiveTab('customers');
                      }}
                      className="p-1 hover:bg-white/10 rounded-lg text-white/40 hover:text-accent-green transition-colors"
                      title="View Customer Details"
                    >
                      <History size={18} />
                    </button>
                  </div>
                  <div className="flex items-center gap-4 text-sm text-white/40">
                    <p className="flex items-center gap-1"><Phone size={14} /> {getCustomerPhone(selectedEntry.clientName)}</p>
                    <p>Total Amount: ₹{selectedEntry.totalAmount.toLocaleString()}</p>
                  </div>
                </div>
                {user?.role === 'editor' && (!paymentData || paymentData.remainingAmount > 0) && (
                  <button 
                    onClick={() => setIsModalOpen(true)}
                    className="btn-primary flex items-center gap-2"
                  >
                    <Plus size={20} /> Add Payment
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                <div className="p-4 rounded-xl bg-white/5">
                  <p className="text-xs text-white/40 uppercase mb-1">Paid</p>
                  <p className="text-lg font-bold text-accent-green">₹{(paymentData?.advancePaid || 0).toLocaleString()}</p>
                </div>
                <div className="p-4 rounded-xl bg-white/5">
                  <p className="text-xs text-white/40 uppercase mb-1">Remaining</p>
                  <p className="text-lg font-bold text-accent-red">₹{(paymentData?.remainingAmount ?? selectedEntry.totalAmount).toLocaleString()}</p>
                </div>
                <div className="p-4 rounded-xl bg-white/5">
                  <p className="text-xs text-white/40 uppercase mb-1">Status</p>
                  <div className="flex items-center gap-2">
                    {paymentData?.status === 'Paid' ? (
                      <CheckCircle2 size={16} className="text-accent-green" />
                    ) : paymentData?.status === 'Partial' ? (
                      <AlertCircle size={16} className="text-accent-yellow" />
                    ) : (
                      <AlertCircle size={16} className="text-accent-red" />
                    )}
                    <p className={`text-lg font-bold ${
                      paymentData?.status === 'Paid' ? 'text-accent-green' : 
                      paymentData?.status === 'Partial' ? 'text-accent-yellow' : 
                      'text-accent-red'
                    }`}>
                      {paymentData?.status || 'Pending'}
                    </p>
                  </div>
                </div>
              </div>

              <h4 className="font-bold mb-4 flex items-center gap-2">
                <History size={18} className="text-white/40" />
                Payment History
              </h4>
              <div className="space-y-3 mb-8">
                {paymentData?.history?.length > 0 ? (
                  paymentData.history.map((item: any, i: number) => (
                    <div key={i} className="p-4 rounded-xl bg-white/5 flex items-center justify-between group">
                      <div className="flex items-center gap-4">
                        <div className="p-2 rounded-lg bg-white/5">
                          <CreditCard size={16} className="text-accent-green" />
                        </div>
                        <div>
                          <p className={`font-medium ${item.type === 'Outgoing' ? 'text-accent-red' : 'text-accent-green'}`}>
                            {item.type === 'Outgoing' ? '-' : '+'} ₹{item.amount.toLocaleString()}
                          </p>
                          <p className="text-xs text-white/40">
                            {format(new Date(item.date), 'dd MMM yyyy')} • {item.method} • {item.type || 'Incoming'}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setCustomerSearchTerm(selectedEntry.clientName);
                          setActiveTab('customers');
                        }}
                        className="opacity-0 group-hover:opacity-100 p-2 hover:bg-white/10 rounded-lg text-accent-green transition-all"
                        title="View Customer Profile"
                      >
                        <Users size={16} />
                      </button>
                    </div>
                  ))
                ) : (
                  <div className="p-8 text-center text-white/20 border border-dashed border-white/10 rounded-xl">
                    No payment history yet
                  </div>
                )}
              </div>

              <h4 className="font-bold mb-4 flex items-center gap-2">
                <History size={18} className="text-white/40" />
                Customer Order History
              </h4>
              <div className="space-y-3">
                {customerEntries.length > 0 ? (
                  customerEntries.map((entry) => (
                    <div key={entry.id} className={`p-4 rounded-xl border transition-all ${entry.id === selectedEntry.id ? 'bg-accent-green/10 border-accent-green' : 'bg-white/5 border-white/5'}`}>
                      <div className="flex justify-between items-center">
                        <div>
                          <p className="font-medium">{entry.bags} Bags - {entry.entryType}</p>
                          <p className="text-xs text-white/40">{format(new Date(entry.createdAt), 'dd MMM yyyy')}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-accent-green">₹{entry.totalAmount.toLocaleString()}</p>
                          <button 
                            onClick={() => setSelectedEntry(entry)}
                            className="text-[10px] uppercase tracking-wider text-accent-green hover:underline"
                          >
                            View Details
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-8 text-center text-white/20 border border-dashed border-white/10 rounded-xl">
                    No other orders found
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-white/20 glass-card p-12">
            <CreditCard size={48} className="mb-4 opacity-20" />
            <p>Select an intake entry to view payment details</p>
          </div>
        )}
      </div>
    </div>

    {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="glass-card p-8 max-w-md w-full">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-2xl font-bold">Add Payment</h3>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-white/5 rounded-xl">
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <label className="text-xs font-bold text-white/40 uppercase">Payment Type</label>
                <select 
                  className="input-field w-full"
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                >
                  <option value="Incoming">Customer Pays Us (Revenue)</option>
                  <option value="Outgoing">We Pay Customer (e.g. Black Rice Share)</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-white/40 uppercase">Amount (₹)</label>
                <input 
                  required 
                  type="number" 
                  min="1"
                  className="input-field w-full" 
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: parseInt(e.target.value) || 0 })}
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-white/40 uppercase">Date</label>
                <input 
                  required 
                  type="date" 
                  className="input-field w-full" 
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-white/40 uppercase">Payment Method</label>
                <select 
                  className="input-field w-full"
                  value={formData.method}
                  onChange={(e) => setFormData({ ...formData, method: e.target.value })}
                >
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="UPI">UPI</option>
                  <option value="Cheque">Cheque</option>
                </select>
              </div>

              <div className="flex gap-4 mt-8">
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" className="btn-primary flex-1">Save Payment</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
