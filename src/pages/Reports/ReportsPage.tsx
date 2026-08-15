import React, { useState, useEffect } from 'react';
import dbService from '../../services/db';
import type { Customer, DailyEntry, Payment } from '../../types';
import { Printer, FileSpreadsheet } from 'lucide-react';

type DateFilterType = 'today' | 'yesterday' | 'week' | 'month' | 'custom';
type ReportTabType = 'bottles' | 'payments' | 'pending' | 'customers';

export const ReportsPage: React.FC = () => {
  const [dateFilter, setDateFilter] = useState<DateFilterType>('month');
  const [reportTab, setReportTab] = useState<ReportTabType>('bottles');
  
  // Custom Date Range
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(() => {
    return new Date().toISOString().split('T')[0];
  });

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [entries, setEntries] = useState<DailyEntry[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadReportsData();
  }, []);

  const loadReportsData = async () => {
    setIsLoading(true);
    try {
      const [entriesData, customersData, paymentsData] = await Promise.all([
        dbService.getEntries(),
        dbService.getCustomers(),
        dbService.getPayments()
      ]);
      setEntries(entriesData);
      setCustomers(customersData);
      setPayments(paymentsData);
    } catch (err) {
      console.error('Failed to load reports ledger data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Helper date calculators
  const getFilterDateRange = () => {
    const today = new Date();
    const start = new Date(today);
    const end = new Date(today);
    
    // Set hours to start/end of day
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);

    switch (dateFilter) {
      case 'today':
        return { start, end };
      case 'yesterday':
        start.setDate(today.getDate() - 1);
        end.setDate(today.getDate() - 1);
        return { start, end };
      case 'week':
        // Start of current week (e.g. 7 days ago)
        start.setDate(today.getDate() - 7);
        return { start, end };
      case 'month':
        // Start of current month
        start.setDate(1);
        return { start, end };
      case 'custom':
        const s = new Date(startDate);
        s.setHours(0,0,0,0);
        const e = new Date(endDate);
        e.setHours(23,59,59,999);
        return { start: s, end: e };
      default:
        return { start, end };
    }
  };

  const getCustomerName = (id: string) => {
    const match = customers.find(c => c.id === id);
    return match ? match.name : 'Unknown Customer';
  };

  // Filtered dataset compiled
  const filteredData = React.useMemo(() => {
    const { start, end } = getFilterDateRange();

    // 1. Daily Entries filter
    const activeEntries = entries.filter(entry => {
      const d = new Date(entry.date);
      return d >= start && d <= end;
    });

    // 2. Payments filter
    const activePayments = payments.filter(p => {
      const d = new Date(p.date);
      return d >= start && d <= end;
    });

    // 3. Customers (active during this period - all for simplicity)
    const activeCustomers = customers;

    return {
      entries: activeEntries,
      payments: activePayments,
      customers: activeCustomers
    };
  }, [dateFilter, startDate, endDate, entries, payments, customers]);

  // Aggregate values
  const aggregates = React.useMemo(() => {
    const jarsSum = filteredData.entries.reduce((sum, e) => sum + e.quantity, 0);
    
    let totalDueSum = 0;
    filteredData.entries.forEach(e => {
      const customer = customers.find(c => c.id === e.customerId);
      const rate = customer ? customer.bottleRate : 30;
      totalDueSum += e.quantity * rate;
    });

    const receivedSum = filteredData.payments.reduce((sum, p) => sum + p.amount, 0);
    const pendingSum = Math.max(0, totalDueSum - receivedSum);

    return {
      jarsSum,
      totalDueSum,
      receivedSum,
      pendingSum
    };
  }, [filteredData, customers]);

  // Excel CSV export handler
  const handleExportCSV = () => {
    let headers: string[] = [];
    let rows: string[][] = [];
    let filename = `Report_${reportTab}_${dateFilter}.csv`;

    if (reportTab === 'bottles') {
      headers = ['Customer Name', 'Quantity (Jars)', 'Delivery Date', 'Delivery Notes'];
      rows = filteredData.entries.map(e => [
        getCustomerName(e.customerId),
        e.quantity.toString(),
        e.date,
        e.notes
      ]);
    } else if (reportTab === 'payments') {
      headers = ['Customer Name', 'Collected Amount (INR)', 'Payment Date', 'Payment Notes'];
      rows = filteredData.payments.map(p => [
        getCustomerName(p.customerId),
        p.amount.toString(),
        p.date,
        p.notes
      ]);
    } else if (reportTab === 'pending') {
      headers = ['Customer Name', 'Total Jars Delivered', 'Total Amount Due', 'Total Amount Paid', 'Net Outstanding'];
      
      // Compile outstanding statements per customer
      const map = new Map<string, { bottles: number; paid: number; rate: number }>();
      filteredData.entries.forEach(e => {
        const val = map.get(e.customerId) || { bottles: 0, paid: 0, rate: 30 };
        const customer = customers.find(c => c.id === e.customerId);
        val.bottles += e.quantity;
        val.rate = customer ? customer.bottleRate : 30;
        map.set(e.customerId, val);
      });

      filteredData.payments.forEach(p => {
        const val = map.get(p.customerId) || { bottles: 0, paid: 0, rate: 30 };
        val.paid += p.amount;
        map.set(p.customerId, val);
      });

      map.forEach((val, cId) => {
        const name = getCustomerName(cId);
        const due = val.bottles * val.rate;
        const outstanding = due - val.paid;
        rows.push([
          name,
          val.bottles.toString(),
          `Rs.${due}`,
          `Rs.${val.paid}`,
          `Rs.${outstanding}`
        ]);
      });
    } else {
      headers = ['Customer Name', 'Mobile Number', 'Billing Rate (INR)', 'Active Status', 'Notes'];
      rows = filteredData.customers.map(c => [
        c.name,
        c.mobile,
        c.bottleRate.toString(),
        c.active ? 'Active' : 'Inactive',
        c.notes
      ]);
    }

    // CSV format downloader
    const content = [
      headers.join(','),
      ...rows.map(r => r.map(val => `"${val.replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Upper Header (Hidden during print) */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 no-print">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Ledger Statements & Reports</h2>
          <p className="text-sm text-muted-foreground">Export distribution logs and payment summaries</p>
        </div>

        <div className="flex gap-2 shrink-0">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-border bg-card hover:bg-secondary text-foreground text-sm font-semibold shadow-sm transition-all"
            title="Download CSV file for Microsoft Excel"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Export Excel</span>
          </button>
          
          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-border bg-card hover:bg-secondary text-foreground text-sm font-semibold shadow-sm transition-all"
          >
            <Printer className="w-4 h-4" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Reports Tabs navigation (Hidden during print) */}
      <div className="flex bg-secondary p-1 rounded-xl items-center text-sm font-medium no-print">
        <button
          onClick={() => setReportTab('bottles')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs text-center transition-all ${
            reportTab === 'bottles' 
              ? 'bg-card text-foreground shadow-sm font-bold' 
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Bottles Report
        </button>
        <button
          onClick={() => setReportTab('payments')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs text-center transition-all ${
            reportTab === 'payments' 
              ? 'bg-card text-foreground shadow-sm font-bold' 
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Payments Report
        </button>
        <button
          onClick={() => setReportTab('pending')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs text-center transition-all ${
            reportTab === 'pending' 
              ? 'bg-card text-foreground shadow-sm font-bold' 
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Pending Balances
        </button>
        <button
          onClick={() => setReportTab('customers')}
          className={`flex-1 py-2 px-3 rounded-lg text-xs text-center transition-all ${
            reportTab === 'customers' 
              ? 'bg-card text-foreground shadow-sm font-bold' 
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Customer Profiles
        </button>
      </div>

      {/* Filters Area (Hidden during print) */}
      <div className="p-4 rounded-2xl bg-card border border-border/80 shadow-sm space-y-4 no-print">
        {/* Quick Date Filters */}
        <div className="flex flex-wrap gap-2 text-xs font-bold">
          {(['today', 'yesterday', 'week', 'month', 'custom'] as DateFilterType[]).map((f) => (
            <button
              key={f}
              onClick={() => setDateFilter(f)}
              className={`px-4 py-2 rounded-xl uppercase tracking-wider transition-all
                ${dateFilter === f 
                  ? 'bg-primary text-primary-foreground shadow-sm' 
                  : 'bg-secondary text-muted-foreground hover:bg-secondary/70 hover:text-foreground'
                }
              `}
            >
              {f === 'week' ? 'Last 7 Days' : f}
            </button>
          ))}
        </div>

        {/* Custom date range inputs */}
        {dateFilter === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border/60">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-muted-foreground uppercase">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-lg bg-input text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-muted-foreground uppercase">End Date</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-lg bg-input text-xs"
              />
            </div>
          </div>
        )}
      </div>

      {/* Aggregate Indicators (Hidden during print) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 no-print">
        <div className="bg-card p-3 px-4 rounded-2xl border border-border/80 shadow-sm">
          <span className="text-[10px] font-bold text-muted-foreground uppercase">Total Distribution</span>
          <h4 className="text-lg font-black text-foreground mt-1">{aggregates.jarsSum} jars</h4>
        </div>
        <div className="bg-card p-3 px-4 rounded-2xl border border-border/80 shadow-sm">
          <span className="text-[10px] font-bold text-muted-foreground uppercase">Total Bills Value</span>
          <h4 className="text-lg font-black text-foreground mt-1">₹{aggregates.totalDueSum.toLocaleString()}</h4>
        </div>
        <div className="bg-card p-3 px-4 rounded-2xl border border-border/80 shadow-sm">
          <span className="text-[10px] font-bold text-muted-foreground uppercase">Payments Collected</span>
          <h4 className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-1">₹{aggregates.receivedSum.toLocaleString()}</h4>
        </div>
        <div className="bg-card p-3 px-4 rounded-2xl border border-border/80 shadow-sm">
          <span className="text-[10px] font-bold text-muted-foreground uppercase font-semibold text-rose-500">Outstanding Balance</span>
          <h4 className="text-lg font-black text-rose-500 mt-1">₹{aggregates.pendingSum.toLocaleString()}</h4>
        </div>
      </div>

      {/* PRINT ONLY SHEET TITLE */}
      <div className="hidden print-only text-center border-b border-slate-300 pb-4 mb-6">
        <h1 className="text-2xl font-bold text-black uppercase tracking-wide">
          {reportTab === 'bottles' && 'Water Bottle Distribution Report'}
          {reportTab === 'payments' && 'Collections Transactions Report'}
          {reportTab === 'pending' && 'Outstanding Account Balances'}
          {reportTab === 'customers' && 'Active Customer Directories'}
        </h1>
        <p className="text-xs text-slate-600 mt-1 uppercase tracking-wider">
          Reporting period: {dateFilter === 'custom' ? `${startDate} to ${endDate}` : dateFilter}
        </p>
      </div>

      {/* Ledger lists rendering */}
      {isLoading ? (
        <div className="h-48 bg-card border border-border rounded-2xl animate-pulse"></div>
      ) : (
        <div className="bg-card rounded-2xl border border-border/80 shadow-sm overflow-hidden print-card">
          <div className="overflow-x-auto">
            {reportTab === 'bottles' && (
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-secondary/40 border-b border-border/80 print:border-slate-300">
                    <th className="px-4 py-3 font-bold text-foreground print:text-black">Customer Name</th>
                    <th className="px-3 py-3 text-center text-muted-foreground print:text-black">Jars Delivered</th>
                    <th className="px-3 py-3 text-center text-muted-foreground print:text-black">Date</th>
                    <th className="px-4 py-3 text-left text-muted-foreground print:text-black">Log Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 print:divide-slate-200">
                  {filteredData.entries.map((e) => (
                    <tr key={e.id} className="hover:bg-secondary/5 print:avoid-break">
                      <td className="px-4 py-3 font-bold text-foreground print:text-black">{getCustomerName(e.customerId)}</td>
                      <td className="px-3 py-3 text-center font-bold font-mono text-primary print:text-black">{e.quantity}</td>
                      <td className="px-3 py-3 text-center text-muted-foreground print:text-black">{e.date}</td>
                      <td className="px-4 py-3 text-left italic text-muted-foreground print:text-black">{e.notes || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {reportTab === 'payments' && (
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-secondary/40 border-b border-border/80 print:border-slate-300">
                    <th className="px-4 py-3 font-bold text-foreground print:text-black">Customer Name</th>
                    <th className="px-3 py-3 text-center text-muted-foreground print:text-black">Collected Amount</th>
                    <th className="px-3 py-3 text-center text-muted-foreground print:text-black">Date</th>
                    <th className="px-4 py-3 text-left text-muted-foreground print:text-black">Payment Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 print:divide-slate-200">
                  {filteredData.payments.map((p) => (
                    <tr key={p.id} className="hover:bg-secondary/5 print:avoid-break">
                      <td className="px-4 py-3 font-bold text-foreground print:text-black">{getCustomerName(p.customerId)}</td>
                      <td className="px-3 py-3 text-center font-bold font-mono text-emerald-600 dark:text-emerald-400 print:text-black">₹{p.amount.toLocaleString()}</td>
                      <td className="px-3 py-3 text-center text-muted-foreground print:text-black">{p.date}</td>
                      <td className="px-4 py-3 text-left italic text-muted-foreground print:text-black">{p.notes || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {reportTab === 'pending' && (
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-secondary/40 border-b border-border/80 print:border-slate-300">
                    <th className="px-4 py-3 font-bold text-foreground print:text-black">Customer Name</th>
                    <th className="px-3 py-3 text-center text-muted-foreground print:text-black">Jars Count</th>
                    <th className="px-3 py-3 text-right text-muted-foreground print:text-black">Amount Due</th>
                    <th className="px-3 py-3 text-right text-muted-foreground print:text-black">Amount Paid</th>
                    <th className="px-4 py-3 text-right font-bold text-primary print:text-black">Net Outstanding</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 print:divide-slate-200">
                  {(() => {
                    const map = new Map<string, { bottles: number; paid: number; rate: number }>();
                    filteredData.entries.forEach(e => {
                      const val = map.get(e.customerId) || { bottles: 0, paid: 0, rate: 30 };
                      const customer = customers.find(c => c.id === e.customerId);
                      val.bottles += e.quantity;
                      val.rate = customer ? customer.bottleRate : 30;
                      map.set(e.customerId, val);
                    });
                    filteredData.payments.forEach(p => {
                      const val = map.get(p.customerId) || { bottles: 0, paid: 0, rate: 30 };
                      val.paid += p.amount;
                      map.set(p.customerId, val);
                    });

                    const rows: React.ReactNode[] = [];
                    map.forEach((val, cId) => {
                      const name = getCustomerName(cId);
                      const due = val.bottles * val.rate;
                      const outstanding = due - val.paid;
                      
                      rows.push(
                        <tr key={cId} className="hover:bg-secondary/5 print:avoid-break">
                          <td className="px-4 py-3 font-bold text-foreground print:text-black">{name}</td>
                          <td className="px-3 py-3 text-center font-semibold font-mono text-foreground print:text-black">{val.bottles}</td>
                          <td className="px-3 py-3 text-right font-semibold font-mono text-foreground print:text-black">₹{due.toLocaleString()}</td>
                          <td className="px-3 py-3 text-right font-semibold font-mono text-emerald-600 dark:text-emerald-400 print:text-black">₹{val.paid.toLocaleString()}</td>
                          <td className={`px-4 py-3 text-right font-extrabold font-mono ${outstanding > 0 ? 'text-rose-500' : 'text-muted-foreground/30 print:text-slate-400'}`}>
                            ₹{outstanding.toLocaleString()}
                          </td>
                        </tr>
                      );
                    });

                    return rows.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-4 text-center text-muted-foreground">No accounts active in selected dates.</td>
                      </tr>
                    ) : rows;
                  })()}
                </tbody>
              </table>
            )}

            {reportTab === 'customers' && (
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-secondary/40 border-b border-border/80 print:border-slate-300">
                    <th className="px-4 py-3 font-bold text-foreground print:text-black">Customer Name</th>
                    <th className="px-3 py-3 text-center text-muted-foreground print:text-black">Mobile Contact</th>
                    <th className="px-3 py-3 text-center text-muted-foreground print:text-black">Price / Bottle</th>
                    <th className="px-3 py-3 text-center text-muted-foreground print:text-black">Active Status</th>
                    <th className="px-4 py-3 text-left text-muted-foreground print:text-black">Address & Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60 print:divide-slate-200">
                  {filteredData.customers.map((c) => (
                    <tr key={c.id} className="hover:bg-secondary/5 print:avoid-break">
                      <td className="px-4 py-3 font-bold text-foreground print:text-black">{c.name}</td>
                      <td className="px-3 py-3 text-center font-mono text-foreground print:text-black">{c.mobile || '-'}</td>
                      <td className="px-3 py-3 text-center font-bold text-primary print:text-black">₹{c.bottleRate}</td>
                      <td className="px-3 py-3 text-center print:text-black">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${c.active ? 'bg-emerald-500/10 text-emerald-600' : 'bg-rose-500/10 text-rose-500'}`}>
                          {c.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-left text-muted-foreground print:text-black">
                        {c.address && <span className="block font-semibold text-foreground print:text-black">{c.address}</span>}
                        {c.notes && <span className="block text-[10px] italic">{c.notes}</span>}
                        {!c.address && !c.notes && '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Reports Signature Block (Print Only) */}
      <div className="hidden print-only mt-16 pt-8 border-t border-dashed border-slate-300 grid grid-cols-2 gap-4 text-xs font-semibold text-center text-slate-800">
        <div>
          <p className="mt-8">Authorized Administrator</p>
        </div>
        <div>
          <p className="mt-8">Plant Manager signature</p>
        </div>
      </div>

    </div>
  );
};
export default ReportsPage;
