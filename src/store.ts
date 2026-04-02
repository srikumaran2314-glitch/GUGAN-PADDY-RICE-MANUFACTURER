import { create } from 'zustand';
import { auth, db } from './firebase';
import { doc, getDoc, setDoc, collection, addDoc, serverTimestamp } from 'firebase/firestore';

interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: 'admin' | 'editor' | 'viewer';
  pin?: string;
  disabled?: boolean;
}

interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'payment' | 'dispatch' | 'alert';
  read: boolean;
  createdAt: string;
}

interface AppState {
  user: UserProfile | null;
  loading: boolean;
  activeTab: string;
  customerSearchTerm: string;
  notifications: Notification[];
  setUser: (user: UserProfile | null) => void;
  setLoading: (loading: boolean) => void;
  setActiveTab: (tab: string) => void;
  setCustomerSearchTerm: (term: string) => void;
  fetchUserRole: (uid: string, email: string, displayName: string, photoURL?: string) => Promise<void>;
  logActivity: (action: string) => Promise<void>;
  addNotification: (notif: Omit<Notification, 'id' | 'read' | 'createdAt'>) => Promise<void>;
}

const ADMIN_EMAIL = 'srikumaran2314@gmail.com';
const EDITOR_EMAILS = [
  'owner_email@gmail.com',
  'brother_email@gmail.com',
];

const VIEWER_EMAILS = [
  'father_email@gmail.com',
  'mother_email@gmail.com',
  'partner_email@gmail.com'
];

export const useStore = create<AppState>((set, get) => ({
  user: null,
  loading: true,
  activeTab: 'dashboard',
  customerSearchTerm: '',
  notifications: [],
  setUser: (user) => set({ user }),
  setLoading: (loading) => set({ loading }),
  setActiveTab: (activeTab) => set({ activeTab }),
  setCustomerSearchTerm: (customerSearchTerm) => set({ customerSearchTerm }),
  fetchUserRole: async (uid, email, displayName, photoURL) => {
    try {
      const userDocRef = doc(db, 'users', uid);
      const userDoc = await getDoc(userDocRef);

      let profile: UserProfile;

      if (!userDoc.exists()) {
        // Default role assignment based on email
        let role: 'admin' | 'editor' | 'viewer' = 'viewer';
        if (email === ADMIN_EMAIL) {
          role = 'admin';
        } else if (EDITOR_EMAILS.includes(email)) {
          role = 'editor';
        } else if (VIEWER_EMAILS.includes(email)) {
          role = 'viewer';
        }

        profile = {
          uid,
          email,
          displayName,
          photoURL,
          role,
          disabled: false
        };

        await setDoc(userDocRef, {
          ...profile,
          createdAt: new Date().toISOString()
        });
      } else {
        const data = userDoc.data() as UserProfile;
        if (data.disabled) {
          set({ user: null, loading: false });
          return;
        }
        profile = {
          ...data,
          uid,
          email,
          displayName,
          photoURL: photoURL || data.photoURL
        };
        
        // Update profile if photoURL changed
        if (photoURL && photoURL !== data.photoURL) {
          await setDoc(userDocRef, { photoURL }, { merge: true });
        }
      }

      set({ user: profile, loading: false });
    } catch (error) {
      console.error('Error fetching user role:', error);
      set({ loading: false });
    }
  },
  logActivity: async (action) => {
    const { user } = get();
    if (!user) return;
    try {
      await addDoc(collection(db, 'activity_logs'), {
        userId: user.uid,
        userName: user.displayName,
        action,
        timestamp: serverTimestamp()
      });
    } catch (error) {
      console.error('Error logging activity:', error);
    }
  },
  addNotification: async (notif) => {
    try {
      await addDoc(collection(db, 'notifications'), {
        ...notif,
        read: false,
        createdAt: new Date().toISOString()
      });
    } catch (error) {
      console.error('Error adding notification:', error);
    }
  }
}));

export const isAuthorizedEmail = (email: string) => {
  return email === ADMIN_EMAIL || EDITOR_EMAILS.includes(email) || VIEWER_EMAILS.includes(email);
};
