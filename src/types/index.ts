export interface Customer {
  id: string;
  name: string;
  mobile: string;
  address: string;
  bottleRate: number;
  notes: string;
  active: boolean;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface DailyEntry {
  id: string;
  customerId: string;
  quantity: number;
  date: string; // YYYY-MM-DD
  notes: string;
  createdAt: string; // ISO string
}

export interface Payment {
  id: string;
  customerId: string;
  amount: number;
  date: string; // YYYY-MM-DD
  notes: string;
  createdAt: string; // ISO string
}

export interface Settings {
  plantName: string;
  defaultBottleRate: number;
}

export interface UserSession {
  email: string;
  loggedInAt: string;
}
