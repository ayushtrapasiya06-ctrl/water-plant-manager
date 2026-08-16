import React, { useState, useEffect } from 'react';
import dbService from '../../services/db';
import type { Customer, DailyEntry } from '../../types';
import { compareCustomerNames } from '../../utils/sortUtils';
import { Calendar, Search, Printer, ArrowLeft, ArrowRight, BookOpen } from 'lucide-react';

interface GroupedCustomerEntry {
  customerId: string;
  customerName: string;
  quantities: number[];
  total: number;
}

export const DailySummaryPage: React.FC = () => {
  // Date Selector
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const today = new Date();
    const y = today.getFullYear();
    const m = (today.getMonth() + 1).toString().padStart(2, '0');
    const d = today.getDate().toString().padStart(2, '0');
    return `${y}-${m}-${d}`;
  });

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [entries, setEntries] = useState<DailyEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadData();
  }, [selectedDate]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [entriesData, customersData] = await Promise.all([
        dbService.getEntries(selectedDate),
        dbService.getCustomers()
      ]);
      setEntries(entriesData);
      setCustomers(customersData);
    } catch (err) {
      console.error('Failed to load summary data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const changeDateByDays = (days: number) => {
    const current = new Date(selectedDate);
    current.setDate(current.getDate() + days);
    const y = current.getFullYear();
    const m = (current.getMonth() + 1).toString().padStart(2, '0');
    const d = current.getDate().toString().padStart(2, '0');
    setSelectedDate(`${y}-${m}-${d}`);
  };

  // Group entries by customer
  const groupedEntries: GroupedCustomerEntry[] = React.useMemo(() => {
    const map = new Map<string, number[]>();
    
    entries.forEach(entry => {
      const current = map.get(entry.customerId) || [];
      current.push(entry.quantity);
      map.set(entry.customerId, current);
    });

    const result: GroupedCustomerEntry[] = [];
    map.forEach((quantities, customerId) => {
      const customer = customers.find(c => c.id === customerId);
      result.push({
        customerId,
        customerName: customer ? customer.name : 'Unknown Customer',
        quantities,
        total: quantities.reduce((a, b) => a + b, 0)
      });
    });

    return result.sort((a, b) => compareCustomerNames(a.customerName, b.customerName));
  }, [entries, customers]);

  // Filter grouped results by search query
  const filteredGrouped = groupedEntries.filter(item => 
    item.customerName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handlePrint = () => {
    window.print();
  };

  // Totals for summary footer
  const grandTotalBottles = groupedEntries.reduce((sum, item) => sum + item.total, 0);
  const grandTotalDeliveriesCount = entries.length;

  return (
    <div className="space-y-6">
      {/* Upper header (Hidden during print) */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 no-print">
        <div>
          <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <span>Daily Summary Register</span>
          </h2>
          <p className="text-sm text-muted-foreground">Print-friendly physical notebook ledger view</p>
        </div>

        <button
          onClick={handlePrint}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-border bg-card hover:bg-secondary text-foreground text-sm font-semibold shadow-sm transition-all"
        >
          <Printer className="w-4 h-4" />
          <span>Print Daily Summary</span>
        </button>
      </div>

      {/* Date Selector & Search (Hidden during print) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center no-print">
        {/* Date Changer */}
        <div className="bg-card p-3 rounded-2xl border border-border/80 shadow-sm flex items-center justify-between">
          <button 
            onClick={() => changeDateByDays(-1)}
            className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          
          <div className="flex items-center gap-2 font-bold text-foreground text-sm">
            <Calendar className="w-4 h-4 text-primary" />
            <input 
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent focus:outline-none cursor-pointer border-b border-dashed border-border/80 pb-0.5"
            />
          </div>

          <button 
            onClick={() => changeDateByDays(1)}
            className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Customer Search */}
        <div className="md:col-span-2 relative">
          <div className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-muted-foreground">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            placeholder="Search customer in summary list..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-card text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary transition-all"
          />
        </div>
      </div>

      {/* PRINT-ONLY HEADER */}
      <div className="hidden print-only text-center border-b border-slate-300 pb-4 mb-6">
        <h1 className="text-2xl font-bold text-black uppercase tracking-wide">Daily Water Bottle Summary</h1>
        <p className="text-sm text-slate-600 mt-1">
          Date: {new Date(selectedDate).toLocaleDateString(undefined, { dateStyle: 'full' })}
        </p>
      </div>

      {/* Grouped Lists - Notebook style */}
      {isLoading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="p-6 rounded-2xl bg-card border border-border/85 animate-pulse space-y-2">
              <div className="h-4 bg-secondary rounded w-1/4"></div>
              <div className="h-3 bg-secondary rounded w-3/4"></div>
            </div>
          ))}
        </div>
      ) : filteredGrouped.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 bg-card rounded-2xl border border-border/80 text-center">
          <BookOpen className="w-12 h-12 text-muted-foreground/30 mb-3" />
          <h3 className="text-lg font-bold text-foreground">No Entries Grouped</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-xs">
            There are no water jar deliveries logged for this date. Go to the Entries page to add data.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-card rounded-2xl border border-border/85 shadow-sm overflow-hidden print-card">
            
            {/* Table Header */}
            <div className="p-4 bg-secondary/30 border-b border-border/80 font-bold text-xs uppercase tracking-wider text-muted-foreground grid grid-cols-12 gap-4 print:border-slate-300">
              <div className="col-span-4 sm:col-span-5 text-left">Customer Name</div>
              <div className="col-span-5 sm:col-span-5 text-center">Grouped Bottle Calculations (Notebook style)</div>
              <div className="col-span-3 sm:col-span-2 text-right">Total Bottles</div>
            </div>

            {/* Grouped Rows */}
            <div className="divide-y divide-border/60 print:divide-slate-200">
              {filteredGrouped.map((item) => (
                <div 
                  key={item.customerId} 
                  className="p-4 text-sm grid grid-cols-12 gap-4 items-center hover:bg-secondary/15 transition-colors print:avoid-break"
                >
                  {/* Name */}
                  <div className="col-span-4 sm:col-span-5 font-bold text-foreground print:text-black">
                    {item.customerName}
                  </div>

                  {/* Calculations breakdown (53 + 46 + 10) */}
                  <div className="col-span-5 sm:col-span-5 text-center font-mono text-xs sm:text-sm text-muted-foreground print:text-slate-800">
                    {item.quantities.join(' + ')}
                  </div>

                  {/* Grand total per customer */}
                  <div className="col-span-3 sm:col-span-2 text-right">
                    <span className="inline-block px-3 py-1 rounded-lg bg-primary/10 text-primary font-extrabold text-sm min-w-14 print:bg-transparent print:text-black print:px-0">
                      {item.total}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Total Footer Row */}
            <div className="p-4 bg-secondary/40 border-t border-border/80 grid grid-cols-12 gap-4 items-center font-bold print:bg-slate-50 print:border-slate-300">
              <div className="col-span-4 sm:col-span-5 text-foreground print:text-black text-sm">
                Plant Output Total
              </div>
              <div className="col-span-5 sm:col-span-5 text-center text-xs text-muted-foreground print:text-slate-600">
                {grandTotalDeliveriesCount} separate delivery slots
              </div>
              <div className="col-span-3 sm:col-span-2 text-right text-base text-primary print:text-black">
                {grandTotalBottles} jars
              </div>
            </div>

          </div>

          {/* Quick Print Banner (Hidden during print) */}
          <div className="p-4 rounded-xl bg-primary/5 border border-primary/10 flex items-center justify-between text-xs text-muted-foreground no-print">
            <span>Tip: Click "Print Daily Summary" to generate a clean, paper-friendly sheet of this list.</span>
            <button 
              onClick={handlePrint}
              className="text-primary font-bold hover:underline"
            >
              Print Now
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
export default DailySummaryPage;
