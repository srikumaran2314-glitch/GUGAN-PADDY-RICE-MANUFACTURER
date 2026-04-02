import React, { useEffect, useState } from 'react';
import { 
  Users, 
  Shield, 
  UserPlus, 
  History, 
  Power, 
  Key, 
  Trash2,
  CheckCircle2,
  XCircle,
  Search
} from 'lucide-react';
import { collection, onSnapshot, query, orderBy, doc, updateDoc, deleteDoc, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { useStore } from '../store';
import { motion, AnimatePresence } from 'motion/react';

export default function AdminPanel() {
  const { user: currentUser, logActivity } = useStore();
  const [users, setUsers] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUser, setNewUser] = useState({
    email: '',
    displayName: '',
    role: 'viewer',
    pin: ''
  });

  useEffect(() => {
    const unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
      setUsers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const qLogs = query(collection(db, 'activity_logs'), orderBy('timestamp', 'desc'));
    const unsubLogs = onSnapshot(qLogs, (snapshot) => {
      setLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => {
      unsubUsers();
      unsubLogs();
    };
  }, []);

  const handleUpdateRole = async (userId: string, newRole: string) => {
    await updateDoc(doc(db, 'users', userId), { role: newRole });
    logActivity(`updated user role to ${newRole} for ${userId}`);
  };

  const handleApproveUser = async (userId: string) => {
    await updateDoc(doc(db, 'users', userId), { approved: true });
    logActivity(`approved user ${userId}`);
  };

  const handleToggleStatus = async (userId: string, currentStatus: boolean) => {
    await updateDoc(doc(db, 'users', userId), { disabled: !currentStatus });
    logActivity(`${currentStatus ? 'disabled' : 'enabled'} user ${userId}`);
  };

  const handleDeleteUser = async (userId: string) => {
    if (window.confirm('Are you sure you want to permanently remove this user? This action cannot be undone.')) {
      await deleteDoc(doc(db, 'users', userId));
      logActivity(`deleted user ${userId}`);
    }
  };

  const handleResetPin = async (userId: string) => {
    const newPin = Math.floor(1000 + Math.random() * 9000).toString();
    await updateDoc(doc(db, 'users', userId), { pin: newPin });
    alert(`New PIN for user: ${newPin}`);
    logActivity(`reset PIN for user ${userId}`);
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'users'), {
        ...newUser,
        approved: true,
        disabled: false,
        createdAt: serverTimestamp()
      });
      setShowAddUser(false);
      setNewUser({ email: '', displayName: '', role: 'viewer', pin: '' });
      logActivity(`added new user: ${newUser.email}`);
    } catch (error) {
      console.error(error);
    }
  };

  const filteredUsers = users.filter(u => 
    u.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.displayName?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-2xl font-bold">System Configuration</h3>
          <p className="text-white/40">Manage users, roles, and security settings</p>
        </div>
        <button 
          onClick={() => setShowAddUser(true)}
          className="btn-primary flex items-center gap-2"
        >
          <UserPlus size={18} />
          Add User
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* User Management */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-card p-6">
            <div className="flex items-center gap-4 mb-6">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-white/20" size={18} />
                <input 
                  type="text" 
                  placeholder="Search users..."
                  className="input-field pl-10 w-full"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="text-xs text-white/40 uppercase tracking-wider border-b border-white/5">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="group hover:bg-white/5 transition-colors">
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                            u.approved ? 'bg-accent-green/20 text-accent-green' : 'bg-accent-yellow/20 text-accent-yellow'
                          }`}>
                            {u.displayName?.charAt(0) || '?'}
                          </div>
                          <div>
                            <p className="font-medium flex items-center gap-2">
                              {u.displayName}
                              {u.email === 'srikumaran2314@gmail.com' && <Shield size={12} className="text-accent-green" />}
                            </p>
                            <p className="text-xs text-white/40">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <select 
                          value={u.role}
                          onChange={(e) => handleUpdateRole(u.id, e.target.value)}
                          disabled={u.email === 'srikumaran2314@gmail.com'}
                          className="bg-bg border border-white/10 rounded-lg text-xs p-1 focus:outline-none focus:border-accent-green disabled:opacity-50"
                        >
                          <option value="admin">Admin</option>
                          <option value="editor">Editor</option>
                          <option value="viewer">Viewer</option>
                        </select>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-col gap-1">
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase w-fit ${
                            u.disabled ? 'bg-accent-red/20 text-accent-red' : 'bg-accent-green/20 text-accent-green'
                          }`}>
                            {u.disabled ? 'Disabled' : 'Active'}
                          </span>
                          {!u.approved && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase bg-accent-yellow/20 text-accent-yellow w-fit">
                              Pending Approval
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-4 text-right space-x-2">
                        {!u.approved && (
                          <button 
                            onClick={() => handleApproveUser(u.id)}
                            className="p-2 hover:bg-accent-green/10 rounded-lg text-accent-green transition-colors"
                            title="Approve User"
                          >
                            <CheckCircle2 size={16} />
                          </button>
                        )}
                        <button 
                          onClick={() => handleResetPin(u.id)}
                          className="p-2 hover:bg-white/10 rounded-lg text-white/40 hover:text-white transition-colors"
                          title="Reset PIN"
                        >
                          <Key size={16} />
                        </button>
                        <button 
                          onClick={() => handleToggleStatus(u.id, u.disabled)}
                          disabled={u.email === 'srikumaran2314@gmail.com'}
                          className={`p-2 rounded-lg transition-colors disabled:opacity-50 ${
                            u.disabled ? 'text-accent-green hover:bg-accent-green/10' : 'text-accent-red hover:bg-accent-red/10'
                          }`}
                          title={u.disabled ? 'Enable User' : 'Disable User'}
                        >
                          <Power size={16} />
                        </button>
                        {currentUser?.email === 'srikumaran2314@gmail.com' && u.email !== 'srikumaran2314@gmail.com' && (
                          <button 
                            onClick={() => handleDeleteUser(u.id)}
                            className="p-2 hover:bg-accent-red/10 rounded-lg text-accent-red transition-colors"
                            title="Delete User"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Activity Logs */}
        <div className="space-y-6">
          <div className="glass-card p-6 h-full flex flex-col">
            <div className="flex items-center justify-between mb-6">
              <h4 className="font-bold flex items-center gap-2">
                <History size={18} className="text-accent-green" />
                Live Activity
              </h4>
            </div>
            <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
              {logs.map((log) => (
                <div key={log.id} className="text-xs border-l-2 border-accent-green/30 pl-3 py-1">
                  <p className="text-white/80">
                    <span className="font-bold text-accent-green">{log.userName}</span> {log.action}
                  </p>
                  <p className="text-[10px] text-white/20 mt-1">
                    {log.timestamp?.toDate().toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Add User Modal */}
      <AnimatePresence>
        {showAddUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card p-8 max-w-md w-full"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold">Add New User</h3>
                <button onClick={() => setShowAddUser(false)} className="text-white/40 hover:text-white">
                  <XCircle size={24} />
                </button>
              </div>
              <form onSubmit={handleAddUser} className="space-y-4">
                <div>
                  <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Full Name</label>
                  <input 
                    type="text" 
                    required
                    className="input-field w-full"
                    value={newUser.displayName}
                    onChange={(e) => setNewUser({...newUser, displayName: e.target.value})}
                  />
                </div>
                <div>
                  <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Email Address</label>
                  <input 
                    type="email" 
                    required
                    className="input-field w-full"
                    value={newUser.email}
                    onChange={(e) => setNewUser({...newUser, email: e.target.value})}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Initial PIN</label>
                    <input 
                      type="text" 
                      maxLength={4}
                      required
                      className="input-field w-full"
                      value={newUser.pin}
                      onChange={(e) => setNewUser({...newUser, pin: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-white/40 uppercase font-bold mb-1 block">Role</label>
                    <select 
                      className="input-field w-full"
                      value={newUser.role}
                      onChange={(e) => setNewUser({...newUser, role: e.target.value})}
                    >
                      <option value="viewer">Viewer</option>
                      <option value="editor">Editor</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                </div>
                <button type="submit" className="btn-primary w-full py-3 mt-4">Create User Account</button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
