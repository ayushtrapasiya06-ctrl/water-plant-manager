import { 
  collection, 
  doc, 
  getDocs, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  setDoc,
  getDoc,
  query, 
  where, 
  serverTimestamp
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase/config';
import type { Customer, DailyEntry, Payment, Settings } from '../types';
import { compareCustomerNames } from '../utils/sortUtils';

export interface IDbService {
  isMock: boolean;
  getCustomers(): Promise<Customer[]>;
  createCustomer(customer: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>): Promise<Customer>;
  updateCustomer(id: string, customer: Partial<Customer>): Promise<void>;
  deleteCustomer(id: string): Promise<void>;
  
  getEntries(date?: string): Promise<DailyEntry[]>;
  createEntry(entry: Omit<DailyEntry, 'id' | 'createdAt'>): Promise<DailyEntry>;
  updateEntry(id: string, entry: Partial<DailyEntry>): Promise<void>;
  deleteEntry(id: string): Promise<void>;
  
  getPayments(): Promise<Payment[]>;
  createPayment(payment: Omit<Payment, 'id' | 'createdAt'>): Promise<Payment>;
  updatePayment(id: string, payment: Partial<Payment>): Promise<void>;
  deletePayment(id: string): Promise<void>;
  
  getSettings(): Promise<Settings>;
  updateSettings(settings: Settings): Promise<void>;
}

// ----------------------------------------------------
// LOCAL STORAGE MOCK DATABASE SERVICE (WITH LATENCY)
// ----------------------------------------------------

const MOCK_DELAY = 150; // Milliseconds to simulate Firestore roundtrip

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const INITIAL_SETTINGS: Settings = {
  plantName: 'Krishna Water Supply',
  defaultBottleRate: 30
};

// Generate some premium mock data if empty
const getInitialMockData = () => {
  const customers: Customer[] = [
    {
      id: 'c1',
      name: 'Balaji Temple (BT)',
      mobile: '9876543210',
      address: 'Near Town Plaza, Sector 4',
      bottleRate: 25,
      notes: 'Delivers daily morning at 6 AM',
      active: true,
      createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: 'c2',
      name: 'Rajesh Dairy (RD)',
      mobile: '9988776655',
      address: 'Main Bazar, Shop No. 12',
      bottleRate: 30,
      notes: 'Requires cold water jars',
      active: true,
      createdAt: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: 'c3',
      name: 'Zayka Multicuisine (ZM)',
      mobile: '9123456789',
      address: 'High Street Food Court',
      bottleRate: 28,
      notes: 'Alternate days delivery',
      active: true,
      createdAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: 'c4',
      name: 'Shreeji Restaurant (SR)',
      mobile: '9000011122',
      address: 'Station Road, Opp. bus stand',
      bottleRate: 30,
      notes: 'Delivered in evening slot',
      active: true,
      createdAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: 'c5',
      name: 'Prime Heights Residency (PH)',
      mobile: '8888877777',
      address: 'Clubhouse, Prime Heights Block A',
      bottleRate: 35,
      notes: 'Bulk order only',
      active: false,
      createdAt: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString()
    }
  ];

  // Generate some daily entries for the current month
  const entries: DailyEntry[] = [];
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth(); // 0-indexed

  // Populate last 10 days of entries
  for (let d = 1; d <= today.getDate(); d++) {
    const dayStr = d.toString().padStart(2, '0');
    const monthStr = (month + 1).toString().padStart(2, '0');
    const dateStr = `${year}-${monthStr}-${dayStr}`;

    // Balaji Temple: 53 + 46 + 10 = 109 bottles on some days, or random numbers
    if (d % 2 === 1) {
      entries.push({
        id: `e-c1-${d}-1`,
        customerId: 'c1',
        quantity: 53,
        date: dateStr,
        notes: 'Morning shift',
        createdAt: new Date(`${dateStr}T06:00:00Z`).toISOString()
      });
      entries.push({
        id: `e-c1-${d}-2`,
        customerId: 'c1',
        quantity: 46,
        date: dateStr,
        notes: 'Noon shift',
        createdAt: new Date(`${dateStr}T12:00:00Z`).toISOString()
      });
      entries.push({
        id: `e-c1-${d}-3`,
        customerId: 'c1',
        quantity: 10,
        date: dateStr,
        notes: 'Extra delivery',
        createdAt: new Date(`${dateStr}T17:00:00Z`).toISOString()
      });
    } else {
      entries.push({
        id: `e-c1-${d}-1`,
        customerId: 'c1',
        quantity: 35,
        date: dateStr,
        notes: 'Regular delivery',
        createdAt: new Date(`${dateStr}T06:30:00Z`).toISOString()
      });
    }

    // Rajesh Dairy: 25 + 43 = 68
    if (d % 3 !== 0) {
      entries.push({
        id: `e-c2-${d}-1`,
        customerId: 'c2',
        quantity: 25,
        date: dateStr,
        notes: 'Jars delivery',
        createdAt: new Date(`${dateStr}T07:00:00Z`).toISOString()
      });
      entries.push({
        id: `e-c2-${d}-2`,
        customerId: 'c2',
        quantity: 43,
        date: dateStr,
        notes: 'Afternoon order',
        createdAt: new Date(`${dateStr}T14:00:00Z`).toISOString()
      });
    }

    // Zayka ZM
    if (d % 4 !== 0) {
      entries.push({
        id: `e-c3-${d}-1`,
        customerId: 'c3',
        quantity: 30,
        date: dateStr,
        notes: 'Daily supply',
        createdAt: new Date(`${dateStr}T08:00:00Z`).toISOString()
      });
    }

    // Shreeji Restaurant
    if (d % 5 !== 0) {
      entries.push({
        id: `e-c4-${d}-1`,
        customerId: 'c4',
        quantity: 15,
        date: dateStr,
        notes: 'Regular',
        createdAt: new Date(`${dateStr}T09:00:00Z`).toISOString()
      });
    }
  }

  // Generate some payments for this month
  const payments: Payment[] = [];
  // Add some payments
  payments.push({
    id: 'p1',
    customerId: 'c1',
    amount: 5000,
    date: `${year}-${(month + 1).toString().padStart(2, '0')}-05`,
    notes: 'Bank transfer',
    createdAt: new Date(`${year}-${(month + 1).toString().padStart(2, '0')}-05T10:00:00Z`).toISOString()
  });
  payments.push({
    id: 'p2',
    customerId: 'c2',
    amount: 3000,
    date: `${year}-${(month + 1).toString().padStart(2, '0')}-08`,
    notes: 'Cash payment',
    createdAt: new Date(`${year}-${(month + 1).toString().padStart(2, '0')}-08T18:30:00Z`).toISOString()
  });
  payments.push({
    id: 'p3',
    customerId: 'c3',
    amount: 2000,
    date: `${year}-${(month + 1).toString().padStart(2, '0')}-12`,
    notes: 'UPI payment',
    createdAt: new Date(`${year}-${(month + 1).toString().padStart(2, '0')}-12T11:15:00Z`).toISOString()
  });

  return { customers, entries, payments };
};

class MockDbService implements IDbService {
  isMock = true;

  private getStorageItem<T>(key: string, defaultValue: T): T {
    const item = localStorage.getItem(key);
    if (!item) {
      localStorage.setItem(key, JSON.stringify(defaultValue));
      return defaultValue;
    }
    return JSON.parse(item);
  }

  private setStorageItem<T>(key: string, value: T): void {
    localStorage.setItem(key, JSON.stringify(value));
  }

  constructor() {
    // Initialize mock database tables
    if (!localStorage.getItem('wpm_settings')) {
      this.setStorageItem('wpm_settings', INITIAL_SETTINGS);
    }
    if (!localStorage.getItem('wpm_customers')) {
      const initial = getInitialMockData();
      this.setStorageItem('wpm_customers', initial.customers);
      this.setStorageItem('wpm_entries', initial.entries);
      this.setStorageItem('wpm_payments', initial.payments);
    }
  }

  async getCustomers(): Promise<Customer[]> {
    await delay(MOCK_DELAY);
    const list = this.getStorageItem<Customer[]>('wpm_customers', []);
    return list.sort((a, b) => compareCustomerNames(a.name, b.name));
  }

  async createCustomer(customer: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>): Promise<Customer> {
    await delay(MOCK_DELAY);
    const list = this.getStorageItem<Customer[]>('wpm_customers', []);
    const newCustomer: Customer = {
      ...customer,
      id: 'c_' + Math.random().toString(36).substr(2, 9),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    list.push(newCustomer);
    this.setStorageItem('wpm_customers', list);
    return newCustomer;
  }

  async updateCustomer(id: string, customer: Partial<Customer>): Promise<void> {
    await delay(MOCK_DELAY);
    const list = this.getStorageItem<Customer[]>('wpm_customers', []);
    const index = list.findIndex(c => c.id === id);
    if (index !== -1) {
      list[index] = {
        ...list[index],
        ...customer,
        updatedAt: new Date().toISOString()
      };
      this.setStorageItem('wpm_customers', list);
    }
  }

  async deleteCustomer(id: string): Promise<void> {
    await delay(MOCK_DELAY);
    const list = this.getStorageItem<Customer[]>('wpm_customers', []);
    // Soft delete: set active status to false
    const index = list.findIndex(c => c.id === id);
    if (index !== -1) {
      list[index].active = false;
      list[index].updatedAt = new Date().toISOString();
      this.setStorageItem('wpm_customers', list);
    }
  }

  async getEntries(date?: string): Promise<DailyEntry[]> {
    await delay(MOCK_DELAY);
    let list = this.getStorageItem<DailyEntry[]>('wpm_entries', []);
    if (date) {
      list = list.filter(e => e.date === date);
    }
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async createEntry(entry: Omit<DailyEntry, 'id' | 'createdAt'>): Promise<DailyEntry> {
    await delay(MOCK_DELAY);
    const list = this.getStorageItem<DailyEntry[]>('wpm_entries', []);
    const newEntry: DailyEntry = {
      ...entry,
      id: 'e_' + Math.random().toString(36).substr(2, 9),
      createdAt: new Date().toISOString()
    };
    list.push(newEntry);
    this.setStorageItem('wpm_entries', list);
    return newEntry;
  }

  async updateEntry(id: string, entry: Partial<DailyEntry>): Promise<void> {
    await delay(MOCK_DELAY);
    const list = this.getStorageItem<DailyEntry[]>('wpm_entries', []);
    const index = list.findIndex(e => e.id === id);
    if (index !== -1) {
      list[index] = {
        ...list[index],
        ...entry
      };
      this.setStorageItem('wpm_entries', list);
    }
  }

  async deleteEntry(id: string): Promise<void> {
    await delay(MOCK_DELAY);
    const list = this.getStorageItem<DailyEntry[]>('wpm_entries', []);
    const filtered = list.filter(e => e.id !== id);
    this.setStorageItem('wpm_entries', filtered);
  }

  async getPayments(): Promise<Payment[]> {
    await delay(MOCK_DELAY);
    const list = this.getStorageItem<Payment[]>('wpm_payments', []);
    return list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  async createPayment(payment: Omit<Payment, 'id' | 'createdAt'>): Promise<Payment> {
    await delay(MOCK_DELAY);
    const list = this.getStorageItem<Payment[]>('wpm_payments', []);
    const newPayment: Payment = {
      ...payment,
      id: 'p_' + Math.random().toString(36).substr(2, 9),
      createdAt: new Date().toISOString()
    };
    list.push(newPayment);
    this.setStorageItem('wpm_payments', list);
    return newPayment;
  }

  async updatePayment(id: string, payment: Partial<Payment>): Promise<void> {
    await delay(MOCK_DELAY);
    const list = this.getStorageItem<Payment[]>('wpm_payments', []);
    const index = list.findIndex(p => p.id === id);
    if (index !== -1) {
      list[index] = {
        ...list[index],
        ...payment
      };
      this.setStorageItem('wpm_payments', list);
    }
  }

  async deletePayment(id: string): Promise<void> {
    await delay(MOCK_DELAY);
    const list = this.getStorageItem<Payment[]>('wpm_payments', []);
    const filtered = list.filter(p => p.id !== id);
    this.setStorageItem('wpm_payments', filtered);
  }

  async getSettings(): Promise<Settings> {
    await delay(MOCK_DELAY);
    return this.getStorageItem<Settings>('wpm_settings', INITIAL_SETTINGS);
  }

  async updateSettings(settings: Settings): Promise<void> {
    await delay(MOCK_DELAY);
    this.setStorageItem('wpm_settings', settings);
  }
}

// ----------------------------------------------------
// REAL FIREBASE FIRESTORE DATABASE SERVICE
// ----------------------------------------------------

class FirebaseDbService implements IDbService {
  isMock = false;

  async getCustomers(): Promise<Customer[]> {
    if (!db) throw new Error('Firestore is not initialized');
    const q = query(collection(db, 'customers'));
    const querySnapshot = await getDocs(q);
    const list: Customer[] = [];
    querySnapshot.forEach((docSnap) => {
      const data = docSnap.data();
      list.push({
        id: docSnap.id,
        name: data.name || '',
        mobile: data.mobile || '',
        address: data.address || '',
        bottleRate: typeof data.bottleRate === 'number' ? data.bottleRate : 0,
        notes: data.notes || '',
        active: typeof data.active === 'boolean' ? data.active : true,
        createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt || new Date().toISOString(),
        updatedAt: data.updatedAt?.toDate?.()?.toISOString() || data.updatedAt || new Date().toISOString()
      });
    });
    return list.sort((a, b) => compareCustomerNames(a.name, b.name));
  }

  async createCustomer(customer: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>): Promise<Customer> {
    if (!db) throw new Error('Firestore is not initialized');
    const docRef = await addDoc(collection(db, 'customers'), {
      ...customer,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    
    return {
      ...customer,
      id: docRef.id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  }

  async updateCustomer(id: string, customer: Partial<Customer>): Promise<void> {
    if (!db) throw new Error('Firestore is not initialized');
    const docRef = doc(db, 'customers', id);
    const updateData: Record<string, any> = {
      ...customer,
      updatedAt: serverTimestamp()
    };
    delete updateData.id;
    delete updateData.createdAt;
    await updateDoc(docRef, updateData);
  }

  async deleteCustomer(id: string): Promise<void> {
    if (!db) throw new Error('Firestore is not initialized');
    // Soft delete: toggle active to false
    const docRef = doc(db, 'customers', id);
    await updateDoc(docRef, {
      active: false,
      updatedAt: serverTimestamp()
    });
  }

  async getEntries(date?: string): Promise<DailyEntry[]> {
    if (!db) throw new Error('Firestore is not initialized');
    let q = query(collection(db, 'entries'));
    if (date) {
      q = query(collection(db, 'entries'), where('date', '==', date));
    }
    const querySnapshot = await getDocs(q);
    const list: DailyEntry[] = [];
    querySnapshot.forEach((docSnap) => {
      const data = docSnap.data();
      list.push({
        id: docSnap.id,
        customerId: data.customerId || '',
        quantity: typeof data.quantity === 'number' ? data.quantity : 0,
        date: data.date || '',
        notes: data.notes || '',
        createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt || new Date().toISOString()
      });
    });
    // Sort descending by creation date
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async createEntry(entry: Omit<DailyEntry, 'id' | 'createdAt'>): Promise<DailyEntry> {
    if (!db) throw new Error('Firestore is not initialized');
    const docRef = await addDoc(collection(db, 'entries'), {
      ...entry,
      createdAt: serverTimestamp()
    });
    return {
      ...entry,
      id: docRef.id,
      createdAt: new Date().toISOString()
    };
  }

  async updateEntry(id: string, entry: Partial<DailyEntry>): Promise<void> {
    if (!db) throw new Error('Firestore is not initialized');
    const docRef = doc(db, 'entries', id);
    const updateData: Record<string, any> = { ...entry };
    delete updateData.id;
    delete updateData.createdAt;
    await updateDoc(docRef, updateData);
  }

  async deleteEntry(id: string): Promise<void> {
    if (!db) throw new Error('Firestore is not initialized');
    const docRef = doc(db, 'entries', id);
    await deleteDoc(docRef);
  }

  async getPayments(): Promise<Payment[]> {
    if (!db) throw new Error('Firestore is not initialized');
    const q = query(collection(db, 'payments'));
    const querySnapshot = await getDocs(q);
    const list: Payment[] = [];
    querySnapshot.forEach((docSnap) => {
      const data = docSnap.data();
      list.push({
        id: docSnap.id,
        customerId: data.customerId || '',
        amount: typeof data.amount === 'number' ? data.amount : 0,
        date: data.date || '',
        notes: data.notes || '',
        createdAt: data.createdAt?.toDate?.()?.toISOString() || data.createdAt || new Date().toISOString()
      });
    });
    return list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  async createPayment(payment: Omit<Payment, 'id' | 'createdAt'>): Promise<Payment> {
    if (!db) throw new Error('Firestore is not initialized');
    const docRef = await addDoc(collection(db, 'payments'), {
      ...payment,
      createdAt: serverTimestamp()
    });
    return {
      ...payment,
      id: docRef.id,
      createdAt: new Date().toISOString()
    };
  }

  async updatePayment(id: string, payment: Partial<Payment>): Promise<void> {
    if (!db) throw new Error('Firestore is not initialized');
    const docRef = doc(db, 'payments', id);
    const updateData: Record<string, any> = { ...payment };
    delete updateData.id;
    delete updateData.createdAt;
    await updateDoc(docRef, updateData);
  }

  async deletePayment(id: string): Promise<void> {
    if (!db) throw new Error('Firestore is not initialized');
    const docRef = doc(db, 'payments', id);
    await deleteDoc(docRef);
  }

  async getSettings(): Promise<Settings> {
    if (!db) throw new Error('Firestore is not initialized');
    const docRef = doc(db, 'settings', 'global');
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const data = docSnap.data();
      return {
        plantName: data.plantName || INITIAL_SETTINGS.plantName,
        defaultBottleRate: typeof data.defaultBottleRate === 'number' ? data.defaultBottleRate : INITIAL_SETTINGS.defaultBottleRate
      };
    } else {
      // Create default settings document
      await setDoc(docRef, INITIAL_SETTINGS);
      return INITIAL_SETTINGS;
    }
  }

  async updateSettings(settings: Settings): Promise<void> {
    if (!db) throw new Error('Firestore is not initialized');
    const docRef = doc(db, 'settings', 'global');
    await setDoc(docRef, settings);
  }
}

// Instantiate and export database service based on configuration
const useMock = !isFirebaseConfigured;
export const dbService: IDbService = useMock ? new MockDbService() : new FirebaseDbService();

export default dbService;
