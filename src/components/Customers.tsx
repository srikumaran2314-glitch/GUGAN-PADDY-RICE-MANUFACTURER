import React, { useEffect, useState } from 'react';
import { 
  Users, 
  Search, 
  Plus, 
  Phone, 
  MapPin, 
  History, 
  DollarSign, 
  Package,
  ArrowRight,
  XCircle,
  MoreVertical,
  Edit2,
  Trash2
} from 'lucide-react';
import { collection, onSnapshot, query, orderBy, addDoc, serverTimestamp, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useStore } from '../store';
import { motion, AnimatePresence } from 'motion/react';

export default function Customers() {
  const { user, logActivity, customerSearchTerm, setCustomerSearchTerm } = useStore();
  const [customers, setCustomers] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState(customerSearchTerm);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    setSearchTerm(customerSearchTerm);
  }, [customerSearchTerm]);
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    address: '',
    email: '',
    gstin: ''
  });

  useEffect(() => {
    const q = query(collection(db, 'customers'), orderBy('name', 'asc'));
    const unsub = onSnapshot(q, (snapshot) => {
      setCustomers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    return () => {
      unsub();
      setCustomerSearchTerm('');
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (selectedCustomer) {
        await updateDoc(doc(db, 'customers', selectedCustomer.id), formData);
        logActivity(`updated customer: ${formData.name}`);
      } else {
        await addDoc(collection(db, 'customers'), {
          ...formData,
          createdAt: serverTimestamp(),
          createdBy: user?.uid
        });
        logActivity(`added new customer: ${formData.name}`);
      }
      setShowForm(false);
      setSelectedCustomer(null);
      setFormData({ name: '', phone: '', address: '', email: '', gstin: '' });
    } catch (error) {
      console.error(error);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this customer?')) {
      await deleteDoc(doc(db, 'customers', id));
      logActivity(`deleted customer ${id}`);
    }
  };

  const filteredCustomers = customers.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.phone.includes(searchTerm)
  );

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-2xl font-bold">Customer Management</h3>
          <p className="text-white/40">Manage client details and order history</p>
        </div>
        <button 
          onClick={() => {
            setSelectedCustomer(null);
            setFormData({ name: '', phone: '', address: '', email: '', gstin: '' });
            setShowForm(true);
          }}
          className="btn-primary flex items-center gap-2"
        >
          <Plus size={18} />
          Add Customer
        </button>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-white/20" size={18} />
          <input 
            type="text" 
            placeholder="Search by name or phone..."
            className="input-field pl-10 w-full"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredCustomers.map((customer) => (
          <motion.div 
            key={customer.id}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-card p-6 group relative"
          >
            <div className="flex justify-between items-start mb-4">
              <div className="w-12 h-12 bg-accent-green/20 rounded-2xl flex items-center justify-center">
                <Users size={24} className="text-accent-green" />
              </div>
              <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button 
                  onClick={() => {
                    setSelectedCustomer(customer);
                    setFormData({
                      name: customer.name,
                      phone: customer.phone,
                      address: customer.address,
                      email: customer.email,
                      gstin: customer.gstin
                    });
                    setShowForm(true);
                  }}
                  className="p-2 hover:bg-white/5 rounded-lg text-white/40 hover:text-white transition-colors"
                >
                  <Edit2 size={16} />
                </button>
                <button 
                  onClick={() => handleDelete(customer.id)}
                  className="p-2 hover:bg-white/5 rounded-lg text-white/40 hover:text-accent-red transition-colors"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>

            <h4 className="text-xl font-bold mb-1">{customer.name}</h4>
            <div className="space-y-2 text-sm text-white/60 mb-6">
              <div className="flex items-center gap-2">
                <Phone size={14} className="text-white/20" />
                <span>{customer.phone}</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin size={14} className="text-white/20" />
                <span className="truncate">{customer.address}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/5">
              <div>
                <p className="text-[10px] text-white/40 uppercase font-bold mb-1">Total Orders</p>
                <p className="font-bold flex items-center gap-1">
                  <Package size={14} className="text-accent-yellow" />
                  {customer.totalOrders || 0}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-white/40 uppercase font-bold mb-1">Pending Balance</p>
                <p className="font-bold text-accent-red flex items-center gap-1">
                  <DollarSign size={14} />
                  ₹{(customer.pendingBalance || 0).toLocaleString()}
                </p>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Customer Form Modal */}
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
                <h3 className="text-xl font-bold">{selectedCustomer ? 'Edit Customer' : 'Add New Customer'}</h3>
                <button onClick={() => setShowForm(false)} className="text-white/40 hover:text-white">
                  <XCircle size={24} />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Full Name</label>
                  <input 
                    type="text" 
                    required
                    className="input-field w-full"
                    value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Phone Number</label>
                    <input 
                      type="tel" 
                      required
                      className="input-field w-full"
                      value={formData.phone}
                      onChange={(e) => setFormData({...formData, phone: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">GSTIN (Optional)</label>
                    <input 
                      type="text" 
                      className="input-field w-full"
                      value={formData.gstin}
                      onChange={(e) => setFormData({...formData, gstin: e.target.value})}
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Email Address</label>
                  <input 
                    type="email" 
                    className="input-field w-full"
                    value={formData.email}
                    onChange={(e) => setFormData({...formData, email: e.target.value})}
                  />
                </div>
                <div>
                  <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Address</label>
                  <textarea 
                    className="input-field w-full h-24 resize-none"
                    value={formData.address}
                    onChange={(e) => setFormData({...formData, address: e.target.value})}
                    placeholder="Enter full address..."
                  />
                </div>
                <button type="submit" className="btn-primary w-full py-3 mt-4">
                  {selectedCustomer ? 'Update Customer' : 'Create Customer'}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
