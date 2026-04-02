import React, { useEffect, useState, useRef } from 'react';
import { 
  Send, 
  UserCircle, 
  MessageSquare, 
  Search, 
  MoreVertical,
  Clock,
  Check,
  CheckCheck
} from 'lucide-react';
import { collection, onSnapshot, query, orderBy, addDoc, serverTimestamp, limit, updateDoc, doc } from 'firebase/firestore';
import { db } from '../firebase';
import { useStore } from '../store';
import { motion, AnimatePresence } from 'motion/react';

export default function Chat() {
  const { user } = useStore();
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = query(collection(db, 'chat_messages'), orderBy('createdAt', 'asc'), limit(100));
    const unsub = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
      setMessages(msgs);
      
      // Mark as seen if it's from someone else
      msgs.forEach(msg => {
        if (msg.senderId !== user?.uid && !msg.seen) {
          updateDoc(doc(db, 'chat_messages', msg.id), { seen: true });
        }
      });
    });
    return () => unsub();
  }, [user]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    try {
      await addDoc(collection(db, 'chat_messages'), {
        text: newMessage,
        senderId: user?.uid,
        senderName: user?.displayName,
        createdAt: serverTimestamp(),
        seen: false
      });
      setNewMessage('');
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <div className="h-[calc(100vh-12rem)] flex flex-col glass-card overflow-hidden">
      {/* Chat Header */}
      <div className="p-4 border-b border-white/5 flex items-center justify-between bg-white/5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-accent-green/20 rounded-xl flex items-center justify-center">
            <MessageSquare size={20} className="text-accent-green" />
          </div>
          <div>
            <h3 className="font-bold">Internal Team Chat</h3>
            <p className="text-[10px] text-accent-green font-bold uppercase tracking-wider">Online Now</p>
          </div>
        </div>
        <button className="p-2 hover:bg-white/5 rounded-xl transition-colors">
          <MoreVertical size={20} className="text-white/40" />
        </button>
      </div>

      {/* Messages Area */}
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar"
      >
        {messages.map((msg, i) => {
          const isMe = msg.senderId === user?.uid;
          const showName = i === 0 || messages[i-1].senderId !== msg.senderId;
          
          return (
            <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
              {showName && !isMe && (
                <span className="text-[10px] font-bold text-white/40 mb-1 ml-1 uppercase tracking-wider">
                  {msg.senderName}
                </span>
              )}
              <div className={`max-w-[80%] p-4 rounded-2xl relative group ${
                isMe 
                  ? 'bg-accent-green text-black rounded-tr-none' 
                  : 'bg-white/5 text-white rounded-tl-none'
              }`}>
                <p className="text-sm leading-relaxed">{msg.text}</p>
                <div className={`flex items-center gap-1 mt-2 ${isMe ? 'justify-end' : 'justify-start'}`}>
                  <span className={`text-[9px] ${isMe ? 'text-black/40' : 'text-white/20'}`}>
                    {msg.createdAt?.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  {isMe && (
                    msg.seen ? <CheckCheck size={12} className="text-black/40" /> : <Check size={12} className="text-black/40" />
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Input Area */}
      <div className="p-4 border-t border-white/5 bg-white/5">
        <form onSubmit={handleSendMessage} className="flex gap-3">
          <input 
            type="text" 
            placeholder="Type your message..."
            className="flex-1 bg-bg border border-white/10 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-accent-green transition-colors"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
          />
          <button 
            type="submit"
            disabled={!newMessage.trim()}
            className="p-3 bg-accent-green text-black rounded-xl hover:bg-accent-green/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send size={20} />
          </button>
        </form>
      </div>
    </div>
  );
}
