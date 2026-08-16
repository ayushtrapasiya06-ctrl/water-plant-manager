import React, { useState, useEffect } from 'react';
import dbService from '../../services/db';
import type { Customer, DailyEntry, Payment } from '../../types';
import { compareCustomerNames } from '../../utils/sortUtils';
import { Calculator, Printer, RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';

interface CustomerSummaryRow {
  customerId: string;
  name: string;
  mobile: string;
  totalBottles: number;
  rate: number;
  totalAmount: number;
  amountReceived: number;
  pendingAmount: number;
}

export const MonthEndSummaryPage: React.FC = () => {
  const today = new Date();
  const [selectedYear, setSelectedYear] = useState<number>(today.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(today.getMonth()); // 0-indexed

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [entries, setEntries] = useState<DailyEntry[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Month options list
  const monthsList = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // Year list
  const yearsList = React.useMemo(() => {
    const current = new Date().getFullYear();
    const list = [];
    for (let y = current - 3; y <= current + 2; y++) {
      list.push(y);
    }
    return list;
  }, []);

  useEffect(() => {
    loadSummaryData();
  }, [selectedYear, selectedMonth]);

  const loadSummaryData = async () => {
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
      console.error('Failed to load month end summary data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePrevMonth = () => {
    if (selectedMonth === 0) {
      setSelectedMonth(11);
      setSelectedYear(prev => prev - 1);
    } else {
      setSelectedMonth(prev => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 11) {
      setSelectedMonth(0);
      setSelectedYear(prev => prev + 1);
    } else {
      setSelectedMonth(prev => prev + 1);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // Compile calculations for each customer
  const summaryRows: CustomerSummaryRow[] = React.useMemo(() => {
    const prefix = `${selectedYear}-${(selectedMonth + 1).toString().padStart(2, '0')}`;
    
    // 1. Filter entries and payments for the selected month/year
    const monthlyEntries = entries.filter(e => e.date.startsWith(prefix));
    const monthlyPayments = payments.filter(p => p.date.startsWith(prefix));

    // 2. Map totals
    const entriesMap = new Map<string, number>();
    monthlyEntries.forEach(e => {
      const current = entriesMap.get(e.customerId) || 0;
      entriesMap.set(e.customerId, current + e.quantity);
    });

    const paymentsMap = new Map<string, number>();
    monthlyPayments.forEach(p => {
      const current = paymentsMap.get(p.customerId) || 0;
      paymentsMap.set(p.customerId, current + p.amount);
    });

    // 3. Compile rows for customers
    // Include customer if they are active OR if they have activity (entries/payments) this month
    const rows: CustomerSummaryRow[] = [];

    customers.forEach(c => {
      const totalBottles = entriesMap.get(c.id) || 0;
      const amountReceived = paymentsMap.get(c.id) || 0;

      if (c.active || totalBottles > 0 || amountReceived > 0) {
        const totalAmount = totalBottles * c.bottleRate;
        const pendingAmount = totalAmount - amountReceived;
        
        rows.push({
          customerId: c.id,
          name: c.name,
          mobile: c.mobile,
          totalBottles,
          rate: c.bottleRate,
          totalAmount,
          amountReceived,
          pendingAmount
        });
      }
    });

    return rows.sort((a, b) => compareCustomerNames(a.name, b.name));
  }, [customers, entries, payments, selectedYear, selectedMonth]);

  // Grand totals
  const grandTotals = React.useMemo(() => {
    let bottles = 0;
    let amount = 0;
    let received = 0;
    let pending = 0;

    summaryRows.forEach(row => {
      bottles += row.totalBottles;
      amount += row.totalAmount;
      received += row.amountReceived;
      pending += row.pendingAmount;
    });

    return { bottles, amount, received, pending };
  }, [summaryRows]);

  return (
    <div className="space-y-6">
      {/* Upper Header (Hidden during print) */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 no-print">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Month-End Summary</h2>
          <p className="text-sm text-muted-foreground">Automated customer billing balances and statements</p>
        </div>

        <button
          onClick={handlePrint}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-border bg-card hover:bg-secondary text-foreground text-sm font-semibold shadow-sm transition-all"
        >
          <Printer className="w-4 h-4" />
          <span>Print Summary Sheets</span>
        </button>
      </div>

      {/* Selector Toolbar (Hidden during print) */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-card border border-border/80 shadow-sm no-print">
        <div className="flex items-center gap-2">
          <button 
            onClick={handlePrevMonth}
            className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-bold text-foreground text-sm min-w-32 text-center">
            {monthsList[selectedMonth]} {selectedYear}
          </span>
          <button 
            onClick={handleNextMonth}
            className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="px-3 py-1.5 rounded-xl border border-border bg-input text-foreground text-xs font-semibold focus:outline-none"
          >
            {monthsList.map((m, index) => (
              <option key={index} value={index}>{m}</option>
            ))}
          </select>

          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="px-3 py-1.5 rounded-xl border border-border bg-input text-foreground text-xs font-semibold focus:outline-none"
          >
            {yearsList.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>

          <button 
            onClick={loadSummaryData}
            className="p-2 rounded-xl border border-border text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            title="Reload register data"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* PRINT-ONLY HEADER */}
      <div className="hidden print-only text-center border-b border-slate-300 pb-4 mb-6">
        <h1 className="text-2xl font-bold text-black uppercase tracking-wide">Month-End Balance Summary</h1>
        <p className="text-sm text-slate-600 mt-1">
          Billing Ledger Statement: {monthsList[selectedMonth]} {selectedYear}
        </p>
      </div>

      {/* Billing Metrics Cards (Hidden during print) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 no-print">
        <div className="bg-card p-3 px-4 rounded-2xl border border-border/80 shadow-sm">
          <span className="text-[10px] font-bold text-muted-foreground uppercase">Jars Distributed</span>
          <h4 className="text-lg font-black text-foreground mt-1">{grandTotals.bottles}</h4>
        </div>
        <div className="bg-card p-3 px-4 rounded-2xl border border-border/80 shadow-sm">
          <span className="text-[10px] font-bold text-muted-foreground uppercase">Total Bills Value</span>
          <h4 className="text-lg font-black text-foreground mt-1">₹{grandTotals.amount.toLocaleString()}</h4>
        </div>
        <div className="bg-card p-3 px-4 rounded-2xl border border-border/80 shadow-sm">
          <span className="text-[10px] font-bold text-muted-foreground uppercase">Payments Collected</span>
          <h4 className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-1">₹{grandTotals.received.toLocaleString()}</h4>
        </div>
        <div className="bg-card p-3 px-4 rounded-2xl border border-border/80 shadow-sm">
          <span className="text-[10px] font-bold text-muted-foreground uppercase">Outstanding Balances</span>
          <h4 className="text-lg font-black text-rose-500 mt-1">₹{grandTotals.pending.toLocaleString()}</h4>
        </div>
      </div>

      {/* Table Ledger Summary */}
      {isLoading ? (
        <div className="h-64 rounded-2xl bg-card border border-border animate-pulse"></div>
      ) : summaryRows.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 bg-card rounded-2xl border border-border/80 text-center">
          <Calculator className="w-12 h-12 text-muted-foreground/30 mb-3" />
          <h3 className="text-lg font-bold text-foreground">No Billing Records available</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-xs">
            There is no entry or payment activity logged for {monthsList[selectedMonth]} {selectedYear}.
          </p>
        </div>
      ) : (
        <div className="bg-card rounded-2xl border border-border/80 shadow-sm overflow-hidden print-card">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-secondary/40 border-b border-border/80 print:border-slate-300">
                  <th className="px-4 py-3 font-bold text-foreground print:text-black">Customer</th>
                  <th className="px-3 py-3 text-center text-muted-foreground print:text-black">Total Bottles</th>
                  <th className="px-3 py-3 text-center text-muted-foreground print:text-black">Rate (₹)</th>
                  <th className="px-3 py-3 text-right text-muted-foreground print:text-black">Total Due (₹)</th>
                  <th className="px-3 py-3 text-right text-muted-foreground print:text-black">Paid (₹)</th>
                  <th className="px-4 py-3 text-right font-bold text-primary print:text-black">Balance Due (₹)</th>
                </tr>
              </thead>
              
              <tbody className="divide-y divide-border/60 print:divide-slate-200">
                {summaryRows.map((row) => (
                  <tr key={row.customerId} className="hover:bg-secondary/10 transition-colors print:avoid-break">
                    <td className="px-4 py-3 font-bold text-foreground print:text-black">
                      <div className="font-bold">{row.name}</div>
                      {row.mobile && <div className="text-[10px] font-normal text-muted-foreground print:hidden">{row.mobile}</div>}
                    </td>
                    <td className="px-3 py-3 text-center font-semibold font-mono text-foreground print:text-black">
                      {row.totalBottles}
                    </td>
                    <td className="px-3 py-3 text-center font-semibold font-mono text-muted-foreground print:text-black">
                      ₹{row.rate}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold font-mono text-foreground print:text-black">
                      ₹{row.totalAmount.toLocaleString()}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold font-mono text-emerald-600 dark:text-emerald-400 print:text-black">
                      ₹{row.amountReceived.toLocaleString()}
                    </td>
                    <td className={`px-4 py-3 text-right font-extrabold font-mono
                      ${row.pendingAmount > 0 ? 'text-rose-500' : 'text-muted-foreground/50 print:text-slate-400'}
                    `}>
                      ₹{row.pendingAmount.toLocaleString()}
                    </td>
                  </tr>
                ))}

                {/* Totals Row */}
                <tr className="bg-secondary/50 border-t border-border font-extrabold print:bg-slate-100 print:border-slate-300 text-sm">
                  <td className="px-4 py-3 text-foreground print:text-black">Grand Totals</td>
                  <td className="px-3 py-3 text-center font-mono text-foreground print:text-black">{grandTotals.bottles}</td>
                  <td className="px-3 py-3 text-center text-muted-foreground/30">-</td>
                  <td className="px-3 py-3 text-right font-mono text-foreground print:text-black">₹{grandTotals.amount.toLocaleString()}</td>
                  <td className="px-3 py-3 text-right font-mono text-emerald-600 dark:text-emerald-400 print:text-black">₹{grandTotals.received.toLocaleString()}</td>
                  <td className="px-4 py-3 text-right font-mono text-rose-500 print:text-black">₹{grandTotals.pending.toLocaleString()}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Ledger statement signature block (Only displayed during print) */}
      <div className="hidden print-only mt-16 pt-8 border-t border-dashed border-slate-300 grid grid-cols-2 gap-4 text-xs font-semibold text-center text-slate-800">
        <div>
          <p className="mt-8">Authorized Plant Signature</p>
        </div>
        <div>
          <p className="mt-8">Customer Acknowledgement</p>
        </div>
      </div>

    </div>
  );
};
export default MonthEndSummaryPage;
