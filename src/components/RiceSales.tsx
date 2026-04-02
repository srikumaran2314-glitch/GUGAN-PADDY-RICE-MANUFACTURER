import React, { useEffect, useState } from 'react';
import { 
  Plus, 
  Search, 
  Filter, 
  Download, 
  ShoppingBag, 
  ArrowUpRight, 
  ArrowDownRight, 
  User, 
  Calendar,
  MoreVertical,
  Trash2,
  Edit2,
  CheckCircle2,
  XCircle,
  Settings,
  FileText
} from 'lucide-react';
import { collection, onSnapshot, query, orderBy, addDoc, serverTimestamp, deleteDoc, doc, updateDoc, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { useStore } from '../store';
import { motion, AnimatePresence } from 'motion/react';

export default function RiceSales() {
  const { user, logActivity } = useStore();
  const [sales, setSales] = useState<any[]>([]);
  const [purchases, setPurchases] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [activeSubTab, setActiveSubTab] = useState<'sales' | 'purchases'>('sales');
  const [searchTerm, setSearchTerm] = useState('');
  const [showSaleForm, setShowSaleForm] = useState(false);
  const [showPurchaseForm, setShowPurchaseForm] = useState(false);
  const [editingSale, setEditingSale] = useState<any>(null);

  const [saleFormData, setSaleFormData] = useState({
    customerName: '',
    quantityBags: 0,
    weightPerBag: 25,
    pricePerKg: 0,
    totalAmount: 0,
    sieveSize: '',
    date: new Date().toISOString().split('T')[0]
  });

  const [purchaseFormData, setPurchaseFormData] = useState({
    vendorName: '',
    bags: 0,
    weightPerBag: 75,
    pricePerBag: 0,
    totalAmount: 0,
    description: '',
    date: new Date().toISOString().split('T')[0]
  });

  useEffect(() => {
    const qSales = query(collection(db, 'rice_sales'), orderBy('date', 'desc'));
    const unsubSales = onSnapshot(qSales, (snapshot) => {
      setSales(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const qPurchases = query(collection(db, 'rice_entries'), orderBy('createdAt', 'desc'));
    const unsubPurchases = onSnapshot(qPurchases, (snapshot) => {
      // Filter for "Self Purchase" entries
      setPurchases(snapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter((p: any) => p.entryType === 'Self Purchase')
      );
    });

    const unsubCustomers = onSnapshot(collection(db, 'customers'), (snapshot) => {
      setCustomers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => {
      unsubSales();
      unsubPurchases();
      unsubCustomers();
    };
  }, []);

  const handleSaleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const totalWeight = saleFormData.quantityBags * saleFormData.weightPerBag;
      const calculatedAmount = totalWeight * saleFormData.pricePerKg;

      if (editingSale) {
        await updateDoc(doc(db, 'rice_sales', editingSale.id), {
          ...saleFormData,
          totalWeight,
          totalAmount: calculatedAmount || saleFormData.totalAmount,
          updatedAt: serverTimestamp()
        });
        logActivity(`updated rice sale for ${saleFormData.customerName}`);
      } else {
        await addDoc(collection(db, 'rice_sales'), {
          ...saleFormData,
          totalWeight,
          totalAmount: calculatedAmount || saleFormData.totalAmount,
          createdBy: user?.uid,
          createdAt: serverTimestamp()
        });
        
        // Also record as revenue in financial entries
        await addDoc(collection(db, 'investments_expenses'), {
          type: 'Revenue',
          category: 'Rice Sale',
          amount: calculatedAmount || saleFormData.totalAmount,
          description: `Sale to ${saleFormData.customerName} (${saleFormData.quantityBags} bags)`,
          date: saleFormData.date,
          createdBy: user?.uid,
          createdAt: serverTimestamp()
        });

        logActivity(`recorded rice sale to ${saleFormData.customerName}`);
      }
      setShowSaleForm(false);
      setEditingSale(null);
      resetSaleForm();
    } catch (error) {
      console.error(error);
    }
  };

  const handlePurchaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const totalWeight = purchaseFormData.bags * purchaseFormData.weightPerBag;
      const totalAmount = purchaseFormData.bags * purchaseFormData.pricePerBag;

      await addDoc(collection(db, 'rice_entries'), {
        clientName: purchaseFormData.vendorName,
        bags: purchaseFormData.bags,
        weightPerBag: purchaseFormData.weightPerBag,
        totalWeight,
        pricePerBag: purchaseFormData.pricePerBag,
        totalAmount,
        description: purchaseFormData.description,
        entryType: 'Self Purchase',
        status: 'Pending',
        createdAt: new Date().toISOString(),
        createdBy: user?.uid
      });

      // Also record as expense in financial entries
      await addDoc(collection(db, 'investments_expenses'), {
        type: 'Expense',
        category: 'Raw Material',
        amount: totalAmount,
        description: `Purchased ${purchaseFormData.bags} bags from ${purchaseFormData.vendorName}`,
        date: purchaseFormData.date,
        createdBy: user?.uid,
        createdAt: serverTimestamp()
      });

      logActivity(`recorded rice purchase from ${purchaseFormData.vendorName}`);
      setShowPurchaseForm(false);
      resetPurchaseForm();
    } catch (error) {
      console.error(error);
    }
  };

  const resetSaleForm = () => {
    setSaleFormData({
      customerName: '',
      quantityBags: 0,
      weightPerBag: 25,
      pricePerKg: 0,
      totalAmount: 0,
      sieveSize: '',
      date: new Date().toISOString().split('T')[0]
    });
  };

  const resetPurchaseForm = () => {
    setPurchaseFormData({
      vendorName: '',
      bags: 0,
      weightPerBag: 75,
      pricePerBag: 0,
      totalAmount: 0,
      description: '',
      date: new Date().toISOString().split('T')[0]
    });
  };

  const handleDeleteSale = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this sale record?')) {
      await deleteDoc(doc(db, 'rice_sales', id));
      logActivity(`deleted rice sale record ${id}`);
    }
  };

  const handleEditSale = (sale: any) => {
    setEditingSale(sale);
    setSaleFormData({
      customerName: sale.customerName,
      quantityBags: sale.quantityBags,
      weightPerBag: sale.weightPerBag,
      pricePerKg: sale.pricePerKg,
      totalAmount: sale.totalAmount,
      sieveSize: sale.sieveSize || '',
      date: sale.date
    });
    setShowSaleForm(true);
  };

  const filteredSales = sales.filter(s => 
    s.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.sieveSize?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalSalesAmount = sales.reduce((sum, s) => sum + s.totalAmount, 0);
  const totalBagsSold = sales.reduce((sum, s) => sum + s.quantityBags, 0);

  return (
    <div className="space-y-8">
      {/* Header & Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-card p-6 border-l-4 border-accent-green">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-accent-green/10 rounded-xl text-accent-green">
              <ShoppingBag size={20} />
            </div>
            <span className="text-[10px] font-bold text-accent-green uppercase">Total Sales Revenue</span>
          </div>
          <p className="text-2xl font-bold">₹{totalSalesAmount.toLocaleString()}</p>
        </div>

        <div className="glass-card p-6 border-l-4 border-accent-yellow">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-accent-yellow/10 rounded-xl text-accent-yellow">
              <ArrowUpRight size={20} />
            </div>
            <span className="text-[10px] font-bold text-accent-yellow uppercase">Total Bags Sold</span>
          </div>
          <p className="text-2xl font-bold">{totalBagsSold.toLocaleString()} <span className="text-sm font-normal text-white/40">Bags</span></p>
        </div>

        <div className="glass-card p-6 border-l-4 border-accent-blue">
          <div className="flex items-center justify-between mb-4">
            <div className="p-3 bg-accent-blue/10 rounded-xl text-accent-blue">
              <Settings size={20} />
            </div>
            <span className="text-[10px] font-bold text-accent-blue uppercase">Active Customers</span>
          </div>
          <p className="text-2xl font-bold">{new Set(sales.map(s => s.customerName)).size}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-4 p-1 bg-white/5 rounded-2xl w-fit">
        <button 
          onClick={() => setActiveSubTab('sales')}
          className={`px-6 py-2 rounded-xl text-sm font-bold transition-all ${activeSubTab === 'sales' ? 'bg-accent-green text-black' : 'text-white/40 hover:text-white'}`}
        >
          Rice Sales
        </button>
        <button 
          onClick={() => setActiveSubTab('purchases')}
          className={`px-6 py-2 rounded-xl text-sm font-bold transition-all ${activeSubTab === 'purchases' ? 'bg-accent-green text-black' : 'text-white/40 hover:text-white'}`}
        >
          Stock Purchases
        </button>
      </div>

      {/* Controls */}
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="relative flex-1 w-full md:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-white/20" size={18} />
          <input 
            type="text" 
            placeholder={activeSubTab === 'sales' ? "Search by customer or sieve size..." : "Search purchases..."}
            className="input-field pl-10 w-full"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex gap-3 w-full md:w-auto">
          {activeSubTab === 'sales' ? (
            <button 
              onClick={() => { resetSaleForm(); setEditingSale(null); setShowSaleForm(true); }}
              className="btn-primary flex items-center gap-2 flex-1 md:flex-none justify-center"
            >
              <Plus size={18} />
              Record Sale
            </button>
          ) : (
            <button 
              onClick={() => setShowPurchaseForm(true)}
              className="btn-primary flex items-center gap-2 flex-1 md:flex-none justify-center"
            >
              <Plus size={18} />
              Record Purchase
            </button>
          )}
        </div>
      </div>

      {/* Content Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          {activeSubTab === 'sales' ? (
            <table className="w-full text-left">
              <thead className="text-xs text-white/40 uppercase tracking-wider border-b border-white/5">
                <tr>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Customer</th>
                  <th className="px-6 py-4">Quantity</th>
                  <th className="px-6 py-4">Sieve Size / Notes</th>
                  <th className="px-6 py-4 text-right">Total Amount</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredSales.map((sale) => (
                  <tr key={sale.id} className="group hover:bg-white/5 transition-colors">
                    <td className="px-6 py-4 text-sm">{sale.date}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-white/5 rounded-full flex items-center justify-center text-accent-green">
                          <User size={14} />
                        </div>
                        <span className="text-sm font-medium">{sale.customerName}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm font-bold">{sale.quantityBags} Bags</div>
                      <div className="text-[10px] text-white/40 uppercase">{sale.weightPerBag}kg per bag</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2 text-sm text-white/60">
                        <Settings size={14} className="text-accent-blue" />
                        {sale.sieveSize || <span className="italic opacity-30">No notes</span>}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="text-sm font-bold text-accent-green">₹{sale.totalAmount.toLocaleString()}</div>
                      <div className="text-[10px] text-white/40 uppercase">₹{sale.pricePerKg}/kg</div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button 
                          onClick={() => handleEditSale(sale)}
                          className="p-2 text-white/20 hover:text-accent-blue transition-colors"
                        >
                          <Edit2 size={16} />
                        </button>
                        <button 
                          onClick={() => handleDeleteSale(sale.id)}
                          className="p-2 text-white/20 hover:text-accent-red transition-colors"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredSales.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-white/20 italic">
                      No sales records found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left">
              <thead className="text-xs text-white/40 uppercase tracking-wider border-b border-white/5">
                <tr>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Vendor</th>
                  <th className="px-6 py-4">Bags</th>
                  <th className="px-6 py-4">Total Weight</th>
                  <th className="px-6 py-4 text-right">Total Cost</th>
                  <th className="px-6 py-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {purchases.map((purchase) => (
                  <tr key={purchase.id} className="group hover:bg-white/5 transition-colors">
                    <td className="px-6 py-4 text-sm">{purchase.createdAt?.split('T')[0]}</td>
                    <td className="px-6 py-4 text-sm font-medium">{purchase.clientName}</td>
                    <td className="px-6 py-4 text-sm">{purchase.bags} Bags</td>
                    <td className="px-6 py-4 text-sm text-white/60">{purchase.totalWeight.toLocaleString()} kg</td>
                    <td className="px-6 py-4 text-right text-sm font-bold text-accent-red">₹{purchase.totalAmount.toLocaleString()}</td>
                    <td className="px-6 py-4 text-right">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                        purchase.status === 'Completed' ? 'bg-accent-green/20 text-accent-green' : 'bg-accent-yellow/20 text-accent-yellow'
                      }`}>
                        {purchase.status}
                      </span>
                    </td>
                  </tr>
                ))}
                {purchases.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-white/20 italic">
                      No purchase records found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Sale Form Modal */}
      <AnimatePresence>
        {showSaleForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card p-8 max-w-lg w-full"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold">{editingSale ? 'Edit Sale Record' : 'Record New Rice Sale'}</h3>
                <button onClick={() => setShowSaleForm(false)} className="text-white/40 hover:text-white">
                  <XCircle size={24} />
                </button>
              </div>
              <form onSubmit={handleSaleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Customer Name</label>
                    <input 
                      type="text" 
                      required
                      list="customers-list"
                      className="input-field w-full"
                      value={saleFormData.customerName}
                      onChange={(e) => setSaleFormData({...saleFormData, customerName: e.target.value})}
                      placeholder="Select or enter customer name"
                    />
                    <datalist id="customers-list">
                      {customers.map(c => <option key={c.id} value={c.name} />)}
                    </datalist>
                  </div>
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Quantity (Bags)</label>
                    <input 
                      type="number" 
                      required
                      className="input-field w-full"
                      value={saleFormData.quantityBags}
                      onChange={(e) => setSaleFormData({...saleFormData, quantityBags: Number(e.target.value)})}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Weight Per Bag (kg)</label>
                    <input 
                      type="number" 
                      required
                      className="input-field w-full"
                      value={saleFormData.weightPerBag}
                      onChange={(e) => setSaleFormData({...saleFormData, weightPerBag: Number(e.target.value)})}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Price Per Kg (₹)</label>
                    <input 
                      type="number" 
                      step="0.01"
                      required
                      className="input-field w-full"
                      value={saleFormData.pricePerKg}
                      onChange={(e) => setSaleFormData({...saleFormData, pricePerKg: Number(e.target.value)})}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Sale Date</label>
                    <input 
                      type="date" 
                      required
                      className="input-field w-full"
                      value={saleFormData.date}
                      onChange={(e) => setSaleFormData({...saleFormData, date: e.target.value})}
                    />
                  </div>
                </div>

                <div className="p-4 bg-accent-green/5 rounded-xl border border-accent-green/10">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-white/60">Total Estimated Amount:</span>
                    <span className="text-xl font-bold text-accent-green">
                      ₹{(saleFormData.quantityBags * saleFormData.weightPerBag * saleFormData.pricePerKg).toLocaleString()}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Machine Config / Sieve Size Notes</label>
                  <textarea 
                    className="input-field w-full h-24 resize-none"
                    value={saleFormData.sieveSize}
                    onChange={(e) => setSaleFormData({...saleFormData, sieveSize: e.target.value})}
                    placeholder="Note down the sieve size or machine adjustments for this customer..."
                  />
                </div>

                <button type="submit" className="btn-primary w-full py-3 mt-4">
                  {editingSale ? 'Update Sale Record' : 'Confirm Sale & Record Revenue'}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Purchase Form Modal */}
      <AnimatePresence>
        {showPurchaseForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card p-8 max-w-lg w-full"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold">Record Stock Purchase</h3>
                <button onClick={() => setShowPurchaseForm(false)} className="text-white/40 hover:text-white">
                  <XCircle size={24} />
                </button>
              </div>
              <form onSubmit={handlePurchaseSubmit} className="space-y-4">
                <div>
                  <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Vendor / Source Name</label>
                  <input 
                    type="text" 
                    required
                    className="input-field w-full"
                    value={purchaseFormData.vendorName}
                    onChange={(e) => setPurchaseFormData({...purchaseFormData, vendorName: e.target.value})}
                    placeholder="Where did you buy the rice from?"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Quantity (Bags)</label>
                    <input 
                      type="number" 
                      required
                      className="input-field w-full"
                      value={purchaseFormData.bags}
                      onChange={(e) => setPurchaseFormData({...purchaseFormData, bags: Number(e.target.value)})}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Price Per Bag (₹)</label>
                    <input 
                      type="number" 
                      required
                      className="input-field w-full"
                      value={purchaseFormData.pricePerBag}
                      onChange={(e) => setPurchaseFormData({...purchaseFormData, pricePerBag: Number(e.target.value)})}
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Purchase Date</label>
                  <input 
                    type="date" 
                    required
                    className="input-field w-full"
                    value={purchaseFormData.date}
                    onChange={(e) => setPurchaseFormData({...purchaseFormData, date: e.target.value})}
                  />
                </div>
                <div>
                  <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Notes</label>
                  <textarea 
                    className="input-field w-full h-24 resize-none"
                    value={purchaseFormData.description}
                    onChange={(e) => setPurchaseFormData({...purchaseFormData, description: e.target.value})}
                    placeholder="Enter purchase details..."
                  />
                </div>
                <button type="submit" className="btn-primary w-full py-3 mt-4">Record Purchase & Expense</button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
