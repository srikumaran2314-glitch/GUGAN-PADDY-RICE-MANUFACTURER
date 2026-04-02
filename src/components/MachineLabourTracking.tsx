import React, { useEffect, useState } from 'react';
import { 
  Settings, 
  Users, 
  Wrench, 
  Activity, 
  Plus, 
  History, 
  AlertCircle,
  CheckCircle2,
  XCircle,
  Clock,
  Zap
} from 'lucide-react';
import { collection, onSnapshot, query, orderBy, addDoc, serverTimestamp, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useStore } from '../store';
import { motion, AnimatePresence } from 'motion/react';

export default function MachineLabourTracking() {
  const { user, logActivity } = useStore();
  const [machines, setMachines] = useState<any[]>([]);
  const [labourLogs, setLabourLogs] = useState<any[]>([]);
  const [labourFilters, setLabourFilters] = useState({
    date: '',
    shift: 'All'
  });
  const [showMachineForm, setShowMachineForm] = useState(false);
  const [showLabourForm, setShowLabourForm] = useState(false);
  const [showMaintenanceForm, setShowMaintenanceForm] = useState(false);
  const [selectedMachine, setSelectedMachine] = useState<any>(null);
  const [maintenanceLogs, setMaintenanceLogs] = useState<any[]>([]);
  const [machineData, setMachineData] = useState({
    name: '',
    type: 'Processing',
    status: 'Operational',
    lastMaintenance: new Date().toISOString().split('T')[0]
  });
  const [maintenanceData, setMaintenanceData] = useState({
    date: new Date().toISOString().split('T')[0],
    serviceType: '',
    partsUsed: '',
    cost: 0
  });
  const [labourData, setLabourData] = useState({
    date: new Date().toISOString().split('T')[0],
    shift: 'Day',
    count: 0,
    costPerHead: 0,
    description: ''
  });

  useEffect(() => {
    const unsubMachines = onSnapshot(collection(db, 'machines'), (snapshot) => {
      setMachines(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const qLabour = query(collection(db, 'labour_logs'), orderBy('date', 'desc'));
    const unsubLabour = onSnapshot(qLabour, (snapshot) => {
      setLabourLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => {
      unsubMachines();
      unsubLabour();
    };
  }, []);

  useEffect(() => {
    if (selectedMachine) {
      const q = query(
        collection(db, 'machines', selectedMachine.id, 'machine_maintenance'),
        orderBy('date', 'desc')
      );
      const unsub = onSnapshot(q, (snapshot) => {
        setMaintenanceLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      });
      return () => unsub();
    } else {
      setMaintenanceLogs([]);
    }
  }, [selectedMachine]);

  const handleMachineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'machines'), {
        ...machineData,
        createdAt: serverTimestamp(),
        createdBy: user?.uid
      });
      setShowMachineForm(false);
      setMachineData({ name: '', type: 'Processing', status: 'Operational', lastMaintenance: new Date().toISOString().split('T')[0] });
      logActivity(`added machine: ${machineData.name}`);
    } catch (error) {
      console.error(error);
    }
  };

  const handleLabourSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'labour_logs'), {
        ...labourData,
        totalCost: labourData.count * labourData.costPerHead,
        createdAt: serverTimestamp(),
        createdBy: user?.uid
      });
      setShowLabourForm(false);
      setLabourData({ date: new Date().toISOString().split('T')[0], shift: 'Day', count: 0, costPerHead: 0, description: '' });
      logActivity(`logged labour for ${labourData.date}: ${labourData.count} workers`);
    } catch (error) {
      console.error(error);
    }
  };

  const handleMaintenanceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMachine) return;

    try {
      const maintenanceRef = collection(db, 'machines', selectedMachine.id, 'machine_maintenance');
      await addDoc(maintenanceRef, {
        ...maintenanceData,
        createdAt: serverTimestamp(),
        createdBy: user?.uid
      });

      // Update machine's last maintenance date and status if needed
      await updateDoc(doc(db, 'machines', selectedMachine.id), {
        lastMaintenance: maintenanceData.date,
        status: 'Operational' // Assume operational after service
      });

      setShowMaintenanceForm(false);
      setMaintenanceData({
        date: new Date().toISOString().split('T')[0],
        serviceType: '',
        partsUsed: '',
        cost: 0
      });
      logActivity(`logged maintenance for ${selectedMachine.name}: ${maintenanceData.serviceType}`);
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-2xl font-bold">Machine & Labour Tracking</h3>
          <p className="text-white/40">Monitor equipment status and workforce efficiency</p>
        </div>
        <div className="flex gap-4">
          <button 
            onClick={() => setShowMachineForm(true)}
            className="btn-primary flex items-center gap-2"
          >
            <Settings size={18} />
            Add Machine
          </button>
          <button 
            onClick={() => setShowLabourForm(true)}
            className="btn-primary flex items-center gap-2"
          >
            <Users size={18} />
            Log Labour
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Machine Status Grid */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-card p-6">
            <h4 className="font-bold mb-6 flex items-center gap-2">
              <Zap size={18} className="text-accent-yellow" />
              Equipment Status
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {machines.map((machine) => (
                <div key={machine.id} className="p-4 rounded-xl bg-white/5 border border-white/10 group hover:border-accent-green transition-all">
                  <div className="flex justify-between items-start mb-4">
                    <div className="w-10 h-10 bg-white/5 rounded-xl flex items-center justify-center">
                      <Settings size={20} className="text-white/40 group-hover:text-accent-green transition-colors" />
                    </div>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                      machine.status === 'Operational' ? 'bg-accent-green/20 text-accent-green' :
                      machine.status === 'Maintenance' ? 'bg-accent-yellow/20 text-accent-yellow' :
                      'bg-accent-red/20 text-accent-red'
                    }`}>
                      {machine.status}
                    </span>
                  </div>
                  <h5 className="font-bold mb-1">{machine.name}</h5>
                  <p className="text-xs text-white/40 mb-4">{machine.type}</p>
                  <div className="flex items-center justify-between text-[10px] text-white/20 pt-4 border-t border-white/5">
                    <span>Last Maintenance: {machine.lastMaintenance}</span>
                    <button 
                      onClick={() => {
                        setSelectedMachine(machine);
                        setShowMaintenanceForm(true);
                      }}
                      className="hover:text-accent-green transition-colors flex items-center gap-1"
                    >
                      <Wrench size={10} />
                      Log Service
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Labour Logs */}
        <div className="space-y-6">
          <div className="glass-card p-6 h-full flex flex-col">
            <div className="flex flex-col gap-4 mb-6">
              <h4 className="font-bold flex items-center gap-2">
                <History size={18} className="text-accent-green" />
                Labour History
              </h4>
              
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[10px] text-white/40 uppercase font-bold">Filter Date</label>
                  <input 
                    type="date" 
                    className="input-field w-full text-xs py-1 px-2"
                    value={labourFilters.date}
                    onChange={(e) => setLabourFilters({ ...labourFilters, date: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] text-white/40 uppercase font-bold">Filter Shift</label>
                  <select 
                    className="input-field w-full text-xs py-1 px-2"
                    value={labourFilters.shift}
                    onChange={(e) => setLabourFilters({ ...labourFilters, shift: e.target.value })}
                  >
                    <option value="All">All Shifts</option>
                    <option value="Day">Day</option>
                    <option value="Night">Night</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
              {labourLogs
                .filter(log => {
                  const dateMatch = !labourFilters.date || log.date === labourFilters.date;
                  const shiftMatch = labourFilters.shift === 'All' || log.shift === labourFilters.shift;
                  return dateMatch && shiftMatch;
                })
                .map((log) => (
                <div key={log.id} className="text-xs border-l-2 border-accent-green/30 pl-3 py-1">
                  <div className="flex justify-between items-start">
                    <div className="space-y-0.5">
                      <p className="text-white/80">
                        <span className="font-bold text-accent-green">{log.count} Workers</span> - {log.shift} Shift
                      </p>
                      <p className="text-[10px] text-white/40">
                        Cost: ₹{log.costPerHead} / head
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-accent-green font-bold block">₹{log.totalCost?.toLocaleString()}</span>
                      <span className="text-[10px] text-white/20">Total Cost</span>
                    </div>
                  </div>
                  <p className="text-[10px] text-white/20 mt-1">
                    {log.date} • {log.description}
                  </p>
                </div>
              ))}
              {labourLogs.filter(log => {
                const dateMatch = !labourFilters.date || log.date === labourFilters.date;
                const shiftMatch = labourFilters.shift === 'All' || log.shift === labourFilters.shift;
                return dateMatch && shiftMatch;
              }).length === 0 && (
                <div className="text-center py-8 text-white/20 text-xs italic">
                  No labour logs found for these filters
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Machine Form Modal */}
      <AnimatePresence>
        {showMachineForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card p-8 max-w-md w-full"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold">Add New Machine</h3>
                <button onClick={() => setShowMachineForm(false)} className="text-white/40 hover:text-white">
                  <XCircle size={24} />
                </button>
              </div>
              <form onSubmit={handleMachineSubmit} className="space-y-4">
                <div>
                  <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Machine Name</label>
                  <input 
                    type="text" 
                    required
                    className="input-field w-full"
                    value={machineData.name}
                    onChange={(e) => setMachineData({...machineData, name: e.target.value})}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Type</label>
                    <select 
                      className="input-field w-full"
                      value={machineData.type}
                      onChange={(e) => setMachineData({...machineData, type: e.target.value})}
                    >
                      <option value="Processing">Processing</option>
                      <option value="Packaging">Packaging</option>
                      <option value="Sorting">Sorting</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Status</label>
                    <select 
                      className="input-field w-full"
                      value={machineData.status}
                      onChange={(e) => setMachineData({...machineData, status: e.target.value})}
                    >
                      <option value="Operational">Operational</option>
                      <option value="Maintenance">Maintenance</option>
                      <option value="Down">Down</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Last Maintenance</label>
                  <input 
                    type="date" 
                    required
                    className="input-field w-full"
                    value={machineData.lastMaintenance}
                    onChange={(e) => setMachineData({...machineData, lastMaintenance: e.target.value})}
                  />
                </div>
                <button type="submit" className="btn-primary w-full py-3 mt-4">Register Machine</button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Machine Maintenance Form Modal */}
      <AnimatePresence>
        {showMaintenanceForm && selectedMachine && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card p-8 max-w-2xl w-full grid grid-cols-1 md:grid-cols-2 gap-8"
            >
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-bold">Log Maintenance</h3>
                  <button 
                    onClick={() => {
                      setShowMaintenanceForm(false);
                      setSelectedMachine(null);
                    }} 
                    className="md:hidden text-white/40 hover:text-white"
                  >
                    <XCircle size={24} />
                  </button>
                </div>
                <p className="text-sm text-white/40">Recording service for: <span className="text-white font-bold">{selectedMachine.name}</span></p>
                
                <form onSubmit={handleMaintenanceSubmit} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Date</label>
                      <input 
                        type="date" 
                        required
                        className="input-field w-full"
                        value={maintenanceData.date}
                        onChange={(e) => setMaintenanceData({...maintenanceData, date: e.target.value})}
                      />
                    </div>
                    <div>
                      <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Cost (₹)</label>
                      <input 
                        type="number" 
                        required
                        className="input-field w-full"
                        value={maintenanceData.cost}
                        onChange={(e) => setMaintenanceData({...maintenanceData, cost: Number(e.target.value)})}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Service Type</label>
                    <input 
                      type="text" 
                      required
                      placeholder="e.g., Oil Change, Belt Replacement"
                      className="input-field w-full"
                      value={maintenanceData.serviceType}
                      onChange={(e) => setMaintenanceData({...maintenanceData, serviceType: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Parts Used</label>
                    <textarea 
                      className="input-field w-full h-24 resize-none"
                      value={maintenanceData.partsUsed}
                      onChange={(e) => setMaintenanceData({...maintenanceData, partsUsed: e.target.value})}
                      placeholder="List parts replaced..."
                    />
                  </div>
                  <button type="submit" className="btn-primary w-full py-3 mt-4">Save Maintenance Log</button>
                </form>
              </div>

              <div className="border-l border-white/5 pl-8 hidden md:flex flex-col">
                <div className="flex items-center justify-between mb-6">
                  <h4 className="font-bold flex items-center gap-2">
                    <History size={18} className="text-accent-green" />
                    Service History
                  </h4>
                  <button 
                    onClick={() => {
                      setShowMaintenanceForm(false);
                      setSelectedMachine(null);
                    }} 
                    className="text-white/40 hover:text-white"
                  >
                    <XCircle size={24} />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
                  {maintenanceLogs.length > 0 ? (
                    maintenanceLogs.map((log) => (
                      <div key={log.id} className="text-xs border-l-2 border-accent-green/30 pl-3 py-1">
                        <div className="flex justify-between items-start">
                          <p className="font-bold text-white/90">{log.serviceType}</p>
                          <span className="text-accent-green font-bold">₹{log.cost?.toLocaleString()}</span>
                        </div>
                        <p className="text-[10px] text-white/40 mt-1">{log.date}</p>
                        {log.partsUsed && (
                          <p className="text-[10px] text-white/20 mt-1 italic">Parts: {log.partsUsed}</p>
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-12 text-white/20 text-xs italic">
                      No maintenance history found
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Labour Form Modal */}
      <AnimatePresence>
        {showLabourForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card p-8 max-w-md w-full"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold">Log Daily Labour</h3>
                <button onClick={() => setShowLabourForm(false)} className="text-white/40 hover:text-white">
                  <XCircle size={24} />
                </button>
              </div>
              <form onSubmit={handleLabourSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Date</label>
                    <input 
                      type="date" 
                      required
                      className="input-field w-full"
                      value={labourData.date}
                      onChange={(e) => setLabourData({...labourData, date: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Shift</label>
                    <select 
                      className="input-field w-full"
                      value={labourData.shift}
                      onChange={(e) => setLabourData({...labourData, shift: e.target.value})}
                    >
                      <option value="Day">Day</option>
                      <option value="Night">Night</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Worker Count</label>
                    <input 
                      type="number" 
                      required
                      className="input-field w-full"
                      value={labourData.count}
                      onChange={(e) => setLabourData({...labourData, count: Number(e.target.value)})}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Cost Per Head (₹)</label>
                    <input 
                      type="number" 
                      required
                      className="input-field w-full"
                      value={labourData.costPerHead}
                      onChange={(e) => setLabourData({...labourData, costPerHead: Number(e.target.value)})}
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Description</label>
                  <textarea 
                    className="input-field w-full h-24 resize-none"
                    value={labourData.description}
                    onChange={(e) => setLabourData({...labourData, description: e.target.value})}
                    placeholder="Enter details..."
                  />
                </div>
                <button type="submit" className="btn-primary w-full py-3 mt-4">Record Labour Entry</button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
