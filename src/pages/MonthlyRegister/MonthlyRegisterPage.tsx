import React, { useState, useEffect } from 'react';
import dbService from '../../services/db';
import type { Customer, DailyEntry } from '../../types';
import { CustomMonthlyRegister } from './CustomMonthlyRegister';
import { Printer, RefreshCw, Table, ChevronLeft, ChevronRight, FileSpreadsheet } from 'lucide-react';

export const MonthlyRegisterPage: React.FC = () => {
  const today = new Date();
  const [activeTab, setActiveTab] = useState<'custom' | 'standard'>('custom');
  const [selectedYear, setSelectedYear] = useState<number>(today.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(today.getMonth()); // 0-indexed

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [entries, setEntries] = useState<DailyEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Month options list
  const monthsList = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // Year options list (last 3 years and next 2 years)
  const yearsList = React.useMemo(() => {
    const current = new Date().getFullYear();
    const list = [];
    for (let y = current - 3; y <= current + 2; y++) {
      list.push(y);
    }
    return list;
  }, []);

  useEffect(() => {
    loadRegisterData();
  }, [selectedYear, selectedMonth]);

  const loadRegisterData = async () => {
    setIsLoading(true);
    try {
      const [entriesData, customersData] = await Promise.all([
        dbService.getEntries(),
        dbService.getCustomers()
      ]);
      setEntries(entriesData);
      // We display active customers, but also inactive customers if they have entries in this month!
      const activeIds = new Set(customersData.filter(c => c.active).map(c => c.id));
      
      const prefix = `${selectedYear}-${(selectedMonth + 1).toString().padStart(2, '0')}`;
      const hasEntriesThisMonth = new Set(
        entriesData
          .filter(e => e.date.startsWith(prefix))
          .map(e => e.customerId)
      );

      const toShow = customersData.filter(c => activeIds.has(c.id) || hasEntriesThisMonth.has(c.id));
      setCustomers(toShow);
    } catch (err) {
      console.error('Failed to load monthly register data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Get total days in the selected month
  const totalDaysInMonth = React.useMemo(() => {
    return new Date(selectedYear, selectedMonth + 1, 0).getDate();
  }, [selectedYear, selectedMonth]);

  // Matrix calculation data
  // Structure: { [customerId]: { [day]: quantitySum } }
  const matrixData = React.useMemo(() => {
    const data: Record<string, Record<number, number>> = {};
    
    // Filter entries for the selected month and year
    const monthPrefix = `${selectedYear}-${(selectedMonth + 1).toString().padStart(2, '0')}-`;
    const monthlyEntries = entries.filter(e => e.date.startsWith(monthPrefix));

    monthlyEntries.forEach(entry => {
      const day = Number(entry.date.split('-')[2]);
      if (!data[entry.customerId]) {
        data[entry.customerId] = {};
      }
      const currentVal = data[entry.customerId][day] || 0;
      data[entry.customerId][day] = currentVal + entry.quantity;
    });

    return data;
  }, [entries, selectedYear, selectedMonth]);

  // Calculate customer row totals (total bottles delivered to this customer in this month)
  const customerTotals = React.useMemo(() => {
    const totals: Record<string, number> = {};
    customers.forEach(c => {
      let sum = 0;
      const cData = matrixData[c.id] || {};
      for (let day = 1; day <= totalDaysInMonth; day++) {
        sum += cData[day] || 0;
      }
      totals[c.id] = sum;
    });
    return totals;
  }, [customers, matrixData, totalDaysInMonth]);

  // Calculate column daily totals (total jars delivered to all customers combined on that day)
  const dailyTotals = React.useMemo(() => {
    const totals: Record<number, number> = {};
    for (let day = 1; day <= totalDaysInMonth; day++) {
      let sum = 0;
      customers.forEach(c => {
        const quantity = matrixData[c.id]?.[day] || 0;
        sum += quantity;
      });
      totals[day] = sum;
    }
    return totals;
  }, [customers, matrixData, totalDaysInMonth]);

  // Grand total for the month
  const monthlyGrandTotal = React.useMemo(() => {
    return Object.values(customerTotals).reduce((sum, val) => sum + val, 0);
  }, [customerTotals]);

  const handlePrint = () => {
    window.print();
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

  return (
    <div className="space-y-6">
      {/* Upper Header (Hidden during print) */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 no-print">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Monthly Ledger Register</h2>
          <p className="text-sm text-muted-foreground">Replicates physical day-wise register notebooks</p>
        </div>

        {/* Tab Switcher & Print Button */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex p-1 rounded-xl bg-secondary/60 border border-border">
            <button
              onClick={() => setActiveTab('custom')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg font-semibold text-xs transition-all ${
                activeTab === 'custom'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Custom Monthly Register</span>
            </button>

            <button
              onClick={() => setActiveTab('standard')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg font-semibold text-xs transition-all ${
                activeTab === 'standard'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Table className="w-3.5 h-3.5" />
              <span>Standard Register View</span>
            </button>
          </div>

          {activeTab === 'standard' && (
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-border bg-card hover:bg-secondary text-foreground text-sm font-semibold shadow-sm transition-all"
            >
              <Printer className="w-4 h-4" />
              <span>Print Register</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Tab Content */}
      {activeTab === 'custom' ? (
        <CustomMonthlyRegister />
      ) : (
        <>


      {/* Date Selectors (Hidden during print) */}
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
          {/* Month selector dropdown */}
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="px-3 py-1.5 rounded-xl border border-border bg-input text-foreground text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-primary"
          >
            {monthsList.map((m, index) => (
              <option key={index} value={index}>{m}</option>
            ))}
          </select>

          {/* Year selector dropdown */}
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="px-3 py-1.5 rounded-xl border border-border bg-input text-foreground text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-primary"
          >
            {yearsList.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>

          <button 
            onClick={loadRegisterData}
            className="p-2 rounded-xl border border-border text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            title="Reload data"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* PRINT-ONLY HEADER */}
      <div className="hidden print-only text-center border-b border-slate-300 pb-4 mb-6">
        <h1 className="text-2xl font-bold text-black uppercase tracking-wide">Monthly Day-Wise Ledger Register</h1>
        <p className="text-sm text-slate-600 mt-1">
          Register for: {monthsList[selectedMonth]} {selectedYear}
        </p>
      </div>

      {/* Table Matrix View */}
      {isLoading ? (
        <div className="space-y-4">
          <div className="h-64 rounded-2xl bg-card border border-border/80 animate-pulse"></div>
        </div>
      ) : customers.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 bg-card rounded-2xl border border-border/80 text-center">
          <Table className="w-12 h-12 text-muted-foreground/30 mb-3" />
          <h3 className="text-lg font-bold text-foreground">No Customer Entries for this Month</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-xs">
            There are no customers or entry records matched for {monthsList[selectedMonth]} {selectedYear}.
          </p>
        </div>
      ) : (
        <div className="bg-card border border-border/80 rounded-2xl shadow-sm overflow-hidden print-card">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-secondary/40 border-b border-border/80 print:border-slate-300">
                  {/* Sticky left customer column */}
                  <th className="sticky left-0 z-10 px-4 py-3 font-bold bg-card/90 border-r border-border/80 text-foreground min-w-36 print:bg-slate-100 print:text-black">
                    Customer Name
                  </th>
                  
                  {/* Calendar columns (1 to 31) */}
                  {[...Array(totalDaysInMonth)].map((_, index) => {
                    const day = index + 1;
                    return (
                      <th key={day} className="px-2 py-3 text-center border-r border-border/60 text-muted-foreground min-w-8 print:text-black print:border-slate-200">
                        {day}
                      </th>
                    );
                  })}
                  
                  {/* Total column */}
                  <th className="px-3 py-3 text-right font-bold text-primary min-w-16 print:text-black">
                    Total
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border/60 print:divide-slate-200">
                {/* Customer Rows */}
                {customers.map((c) => {
                  const cData = matrixData[c.id] || {};
                  return (
                    <tr key={c.id} className="hover:bg-secondary/10 transition-colors print:avoid-break">
                      {/* Sticky customer name cell */}
                      <td className="sticky left-0 z-10 px-4 py-3 font-bold bg-card border-r border-border/80 text-foreground print:bg-slate-50 print:text-black">
                        <div className="truncate w-32" title={c.name}>
                          {c.name}
                        </div>
                      </td>

                      {/* Day entries */}
                      {[...Array(totalDaysInMonth)].map((_, index) => {
                        const day = index + 1;
                        const qty = cData[day] || 0;
                        return (
                          <td 
                            key={day} 
                            className={`px-1 py-3 text-center border-r border-border/40 font-mono text-[11px]
                              ${qty > 0 ? 'text-primary font-bold print:text-black' : 'text-muted-foreground/35 print:text-slate-300'}
                            `}
                          >
                            {qty > 0 ? qty : '-'}
                          </td>
                        );
                      })}

                      {/* Row total (customer month sum) */}
                      <td className="px-3 py-3 text-right font-extrabold text-foreground text-xs print:text-black">
                        {customerTotals[c.id] || 0}
                      </td>
                    </tr>
                  );
                })}

                {/* Bottom Total Row */}
                <tr className="bg-secondary/40 border-t border-border font-bold print:bg-slate-100 print:border-slate-300">
                  <td className="sticky left-0 z-10 px-4 py-3 bg-secondary/90 border-r border-border/80 text-foreground print:bg-slate-100 print:text-black">
                    Daily Plant Totals
                  </td>

                  {[...Array(totalDaysInMonth)].map((_, index) => {
                    const day = index + 1;
                    const dailySum = dailyTotals[day] || 0;
                    return (
                      <td 
                        key={day} 
                        className={`px-1 py-3 text-center border-r border-border/40 font-mono text-[11px]
                          ${dailySum > 0 ? 'text-primary font-bold print:text-black' : 'text-muted-foreground/35 print:text-slate-300'}
                        `}
                      >
                        {dailySum > 0 ? dailySum : '-'}
                      </td>
                    );
                  })}

                  <td className="px-3 py-3 text-right font-black text-primary text-xs print:text-black">
                    {monthlyGrandTotal}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Printable Banner Hint */}
      <div className="p-4 rounded-xl bg-primary/5 border border-primary/10 text-xs text-muted-foreground no-print">
        <span>Note: On screens with multiple customers, the Customer Name column stays frozen on the left for easy reading. The sheet supports horizontal scrolling.</span>
      </div>
        </>
      )}
    </div>
  );
};
export default MonthlyRegisterPage;
