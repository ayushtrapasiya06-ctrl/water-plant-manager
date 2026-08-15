import React, { useState, useEffect } from 'react';
import dbService from '../../services/db';
import type { Customer, DailyEntry, Payment } from '../../types';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from 'recharts';
import { 
  TrendingUp, Users, Calendar, IndianRupee, 
  Activity, Droplet, CreditCard 
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [entries, setEntries] = useState<DailyEntry[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Today string
  const todayStr = React.useMemo(() => {
    const today = new Date();
    const y = today.getFullYear();
    const m = (today.getMonth() + 1).toString().padStart(2, '0');
    const d = today.getDate().toString().padStart(2, '0');
    return `${y}-${m}-${d}`;
  }, []);

  const currentMonthStr = React.useMemo(() => {
    const today = new Date();
    return `${today.getFullYear()}-${(today.getMonth() + 1).toString().padStart(2, '0')}`;
  }, []);

  useEffect(() => {
    async function loadDashboardData() {
      try {
        const [customersData, entriesData, paymentsData] = await Promise.all([
          dbService.getCustomers(),
          dbService.getEntries(),
          dbService.getPayments()
        ]);
        setCustomers(customersData);
        setEntries(entriesData);
        setPayments(paymentsData);
      } catch (err) {
        console.error('Failed to load dashboard data:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadDashboardData();
  }, []);

  // calculations
  const dashboardStats = React.useMemo(() => {
    // 1. Today's Bottles
    const todayEntries = entries.filter(e => e.date === todayStr);
    const todayBottles = todayEntries.reduce((sum, e) => sum + e.quantity, 0);

    // 2. Today's Entries (Log count)
    const todayCount = todayEntries.length;

    // 3. Active Customers
    const activeCustomersCount = customers.filter(c => c.active).length;

    // 4. This Month Bottles
    const thisMonthEntries = entries.filter(e => e.date.startsWith(currentMonthStr));
    const thisMonthBottles = thisMonthEntries.reduce((sum, e) => sum + e.quantity, 0);

    // 5. Total Payments Received (this month)
    const thisMonthPayments = payments.filter(p => p.date.startsWith(currentMonthStr));
    const totalPaymentsReceived = thisMonthPayments.reduce((sum, p) => sum + p.amount, 0);

    // 6. Pending Amount (Overall Calculation)
    // Formula: Sum of all (Customer Delivery Bottles * Customer Bottle Rate) - Sum of all Customer Payments
    let totalDue = 0;
    // Calculate total bills for all customers across all entries
    entries.forEach(entry => {
      const customer = customers.find(c => c.id === entry.customerId);
      // Fallback rate is customer rate or 0
      const rate = customer ? customer.bottleRate : 30;
      totalDue += entry.quantity * rate;
    });

    const totalPaidOverall = payments.reduce((sum, p) => sum + p.amount, 0);
    const pendingAmount = Math.max(0, totalDue - totalPaidOverall);

    return {
      todayBottles,
      todayCount,
      activeCustomers: activeCustomersCount,
      thisMonthBottles,
      totalPaymentsReceived,
      pendingAmount
    };
  }, [entries, payments, customers, todayStr, currentMonthStr]);

  // Chart data aggregation: daily bottle totals for current month
  const chartData = React.useMemo(() => {
    const today = new Date();
    const daysInMonth = today.getDate(); // Up to today's date
    const data = [];
    const year = today.getFullYear();
    const month = today.getMonth();

    for (let d = 1; d <= daysInMonth; d++) {
      const dayStr = d.toString().padStart(2, '0');
      const monthStr = (month + 1).toString().padStart(2, '0');
      const dateStr = `${year}-${monthStr}-${dayStr}`;

      const dayEntries = entries.filter(e => e.date === dateStr);
      const dayBottles = dayEntries.reduce((sum, e) => sum + e.quantity, 0);

      data.push({
        day: `${d}`,
        bottles: dayBottles
      });
    }

    return data;
  }, [entries]);

  // Helpers
  const getCustomerName = (id: string) => {
    const customer = customers.find(c => c.id === id);
    return customer ? customer.name : 'Unknown Customer';
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        {/* Skeleton Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-24 rounded-2xl bg-card border border-border/80 animate-pulse"></div>
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-card border border-border/80 animate-pulse"></div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="h-48 rounded-2xl bg-card border border-border/80 animate-pulse"></div>
          <div className="h-48 rounded-2xl bg-card border border-border/80 animate-pulse"></div>
        </div>
      </div>
    );
  }

  const statCards = [
    {
      title: "Today's Bottles",
      value: dashboardStats.todayBottles,
      icon: Droplet,
      color: "text-blue-500 bg-blue-500/10 border-blue-500/25"
    },
    {
      title: "Today's Logs",
      value: dashboardStats.todayCount,
      icon: Activity,
      color: "text-indigo-500 bg-indigo-500/10 border-indigo-500/25"
    },
    {
      title: "Active Customers",
      value: dashboardStats.activeCustomers,
      icon: Users,
      color: "text-purple-500 bg-purple-500/10 border-purple-500/25"
    },
    {
      title: "Month Bottles",
      value: dashboardStats.thisMonthBottles,
      icon: Calendar,
      color: "text-sky-500 bg-sky-500/10 border-sky-500/25"
    },
    {
      title: "Month Payments",
      value: `₹${dashboardStats.totalPaymentsReceived.toLocaleString()}`,
      icon: CreditCard,
      color: "text-emerald-500 bg-emerald-500/10 border-emerald-500/25"
    },
    {
      title: "Pending Balance",
      value: `₹${dashboardStats.pendingAmount.toLocaleString()}`,
      icon: IndianRupee,
      color: "text-rose-500 bg-rose-500/10 border-rose-500/25"
    }
  ];

  return (
    <div className="space-y-6">
      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        {statCards.map((card, i) => (
          <div 
            key={i} 
            className="p-4 rounded-2xl bg-card border border-border/80 shadow-sm flex flex-col justify-between"
          >
            <div className="flex justify-between items-start gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground leading-none">
                {card.title}
              </span>
              <div className={`p-1.5 rounded-lg border ${card.color}`}>
                <card.icon className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="mt-3">
              <span className="text-xl font-black text-foreground">
                {card.value}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Analytics Chart */}
      <div className="p-6 rounded-2xl bg-card border border-border/80 shadow-sm">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h3 className="text-base font-bold text-foreground">Monthly Bottle distribution</h3>
            <p className="text-xs text-muted-foreground mt-0.5">Daily total water jars distribution for this month</p>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/25">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Active Growth</span>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorBottles" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.4}/>
                  <stop offset="95%" stopColor="var(--primary)" stopOpacity={0.0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(156, 163, 175, 0.15)" />
              <XAxis 
                dataKey="day" 
                tickLine={false} 
                axisLine={false} 
                tick={{ fill: 'var(--color-muted-foreground)', fontSize: 11 }}
              />
              <YAxis 
                tickLine={false} 
                axisLine={false} 
                tick={{ fill: 'var(--color-muted-foreground)', fontSize: 11 }}
              />
              <Tooltip 
                contentStyle={{ 
                  background: 'var(--card)', 
                  border: '1px solid var(--border)', 
                  borderRadius: '12px',
                  color: 'var(--foreground)'
                }}
                labelFormatter={(label) => `Day ${label}`}
              />
              <Area 
                type="monotone" 
                dataKey="bottles" 
                stroke="var(--primary)" 
                strokeWidth={2}
                fillOpacity={1} 
                fill="url(#colorBottles)" 
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Lists Row: Recent Entries and Payments */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Recent Entries */}
        <div className="p-6 rounded-2xl bg-card border border-border/80 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-base font-bold text-foreground">Recent water log entries</h3>
              <button 
                onClick={() => navigate('/entries')}
                className="text-xs font-bold text-primary hover:underline"
              >
                View all
              </button>
            </div>

            {entries.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-6">No entries recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {entries.slice(0, 5).map((entry) => (
                  <div key={entry.id} className="flex justify-between items-center text-xs p-2.5 rounded-xl bg-secondary/35 border border-border/40">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-bold text-foreground">{getCustomerName(entry.customerId)}</span>
                      <span className="text-[10px] text-muted-foreground">{entry.date} {entry.notes && `• ${entry.notes}`}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-primary/10 text-primary font-black">
                      {entry.quantity} Jars
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent Payments */}
        <div className="p-6 rounded-2xl bg-card border border-border/80 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-base font-bold text-foreground">Recent payment collections</h3>
              <button 
                onClick={() => navigate('/payments')}
                className="text-xs font-bold text-primary hover:underline"
              >
                View all
              </button>
            </div>

            {payments.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-6">No payments collected yet.</p>
            ) : (
              <div className="space-y-3">
                {payments.slice(0, 5).map((payment) => (
                  <div key={payment.id} className="flex justify-between items-center text-xs p-2.5 rounded-xl bg-secondary/35 border border-border/40">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-bold text-foreground">{getCustomerName(payment.customerId)}</span>
                      <span className="text-[10px] text-muted-foreground">{payment.date} {payment.notes && `• ${payment.notes}`}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-black">
                      +₹{payment.amount.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
export default DashboardPage;
