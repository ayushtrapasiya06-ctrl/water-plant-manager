import React, { useState, useEffect, useMemo, useRef } from 'react';
import dbService from '../../services/db';
import type { Customer, DailyEntry } from '../../types';
import { compareCustomerNames } from '../../utils/sortUtils';
import { Printer, RefreshCw, Table, ChevronLeft, ChevronRight, CheckCircle, Save } from 'lucide-react';

export const MonthlyRegisterPage: React.FC = () => {
  const today = new Date();
  const [selectedYear, setSelectedYear] = useState<number>(today.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(today.getMonth()); // 0-indexed

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [entries, setEntries] = useState<DailyEntry[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Matrix grid state: { [customerId]: { [day]: stringValue } }
  const [gridValues, setGridValues] = useState<Record<string, Record<number, string>>>({});
  // Track modified cells: Set of "customerId_day"
  const [modifiedCells, setModifiedCells] = useState<Set<string>>(new Set());
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveStatus, setSaveStatus] = useState<string>('');

  // Matrix of input refs for Enter key vertical navigation: key format `${custIndex}_${day}`
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const monthsList = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const yearsList = useMemo(() => {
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
    setSaveStatus('');
    try {
      const [entriesData, customersData] = await Promise.all([
        dbService.getEntries(),
        dbService.getCustomers()
      ]);
      setEntries(entriesData);

      // Display active customers and inactive customers with entries in this month
      const activeCustomers = customersData.filter(c => c.active);
      const prefix = `${selectedYear}-${(selectedMonth + 1).toString().padStart(2, '0')}`;
      const hasEntriesThisMonth = new Set(
        entriesData
          .filter(e => e.date.startsWith(prefix))
          .map(e => e.customerId)
      );

      const toShow = customersData
        .filter(c => activeCustomers.some(ac => ac.id === c.id) || hasEntriesThisMonth.has(c.id))
        .sort((a, b) => compareCustomerNames(a.name, b.name));
      setCustomers(toShow);

      // Populate grid state from loaded entries
      const initialGrid: Record<string, Record<number, string>> = {};
      const monthPrefix = `${selectedYear}-${(selectedMonth + 1).toString().padStart(2, '0')}-`;
      const monthlyEntries = entriesData.filter(e => e.date.startsWith(monthPrefix));

      monthlyEntries.forEach(entry => {
        const day = Number(entry.date.split('-')[2]);
        if (!initialGrid[entry.customerId]) {
          initialGrid[entry.customerId] = {};
        }
        const valToShow = entry.notes && isNaN(Number(entry.notes)) && entry.quantity === 0
          ? entry.notes
          : entry.quantity.toString();

        const curr = parseValue(initialGrid[entry.customerId][day]);
        const nextVal = curr + parseValue(valToShow);
        initialGrid[entry.customerId][day] = nextVal > 0 ? nextVal.toString() : (valToShow || '');
      });

      setGridValues(initialGrid);
      setModifiedCells(new Set());
    } catch (err) {
      console.error('Failed to load monthly register data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Helper to safely parse floating point numbers or text
  const parseValue = (val: string | number | undefined): number => {
    if (!val) return 0;
    if (typeof val === 'number') return isNaN(val) ? 0 : val;
    const parsed = parseFloat(val);
    return isNaN(parsed) ? 0 : parsed;
  };

  const formatTotal = (num: number): string => {
    if (num === 0) return '0';
    return (Math.round(num * 100) / 100).toString();
  };

  // Get total days in month
  const totalDaysInMonth = useMemo(() => {
    return new Date(selectedYear, selectedMonth + 1, 0).getDate();
  }, [selectedYear, selectedMonth]);

  // Handle cell value change (supports integers, decimals e.g. 2.5, text)
  const handleCellChange = (customerId: string, day: number, value: string) => {
    setGridValues(prev => ({
      ...prev,
      [customerId]: {
        ...(prev[customerId] || {}),
        [day]: value
      }
    }));

    setModifiedCells(prev => {
      const next = new Set(prev);
      next.add(`${customerId}_${day}`);
      return next;
    });
  };

  // Full 4-Directional Arrow & Enter Key Focus Navigation:
  // Up/Down/Left/Right arrow keys & Enter navigate across grid cells seamlessly
  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    custIndex: number,
    day: number
  ) => {
    const input = e.currentTarget;
    const isSelectionFullOrAtEnd = 
      input.selectionStart === null ||
      input.selectionStart === input.value.length || 
      (input.selectionStart === 0 && input.selectionEnd === input.value.length);

    const isSelectionFullOrAtStart = 
      input.selectionStart === null ||
      input.selectionStart === 0 || 
      (input.selectionStart === 0 && input.selectionEnd === input.value.length);

    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      const targetIndex = e.shiftKey && e.key === 'Enter' ? custIndex - 1 : custIndex + 1;
      if (targetIndex >= 0 && targetIndex < customers.length) {
        const nextInput = inputRefs.current[`${targetIndex}_${day}`];
        if (nextInput) {
          nextInput.focus();
          nextInput.select();
        }
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (custIndex > 0) {
        const prevInput = inputRefs.current[`${custIndex - 1}_${day}`];
        if (prevInput) {
          prevInput.focus();
          prevInput.select();
        }
      }
    } else if (e.key === 'ArrowRight') {
      if (isSelectionFullOrAtEnd) {
        if (day < totalDaysInMonth) {
          e.preventDefault();
          const nextInput = inputRefs.current[`${custIndex}_${day + 1}`];
          if (nextInput) {
            nextInput.focus();
            nextInput.select();
          }
        } else if (custIndex < customers.length - 1) {
          e.preventDefault();
          const nextRowInput = inputRefs.current[`${custIndex + 1}_1`];
          if (nextRowInput) {
            nextRowInput.focus();
            nextRowInput.select();
          }
        }
      }
    } else if (e.key === 'ArrowLeft') {
      if (isSelectionFullOrAtStart) {
        if (day > 1) {
          e.preventDefault();
          const prevInput = inputRefs.current[`${custIndex}_${day - 1}`];
          if (prevInput) {
            prevInput.focus();
            prevInput.select();
          }
        } else if (custIndex > 0) {
          e.preventDefault();
          const prevRowInput = inputRefs.current[`${custIndex - 1}_${totalDaysInMonth}`];
          if (prevRowInput) {
            prevRowInput.focus();
            prevRowInput.select();
          }
        }
      }
    }
  };

  // Calculate customer row totals
  const customerTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    customers.forEach(c => {
      let sum = 0;
      const cData = gridValues[c.id] || {};
      for (let day = 1; day <= totalDaysInMonth; day++) {
        sum += parseValue(cData[day]);
      }
      totals[c.id] = Math.round(sum * 100) / 100;
    });
    return totals;
  }, [customers, gridValues, totalDaysInMonth]);

  // Calculate daily column totals
  const dailyTotals = useMemo(() => {
    const totals: Record<number, number> = {};
    for (let day = 1; day <= totalDaysInMonth; day++) {
      let sum = 0;
      customers.forEach(c => {
        sum += parseValue(gridValues[c.id]?.[day]);
      });
      totals[day] = Math.round(sum * 100) / 100;
    }
    return totals;
  }, [customers, gridValues, totalDaysInMonth]);

  // Grand total for the month
  const monthlyGrandTotal = useMemo(() => {
    const sum = Object.values(customerTotals).reduce((acc, val) => acc + val, 0);
    return Math.round(sum * 100) / 100;
  }, [customerTotals]);

  // Auto-save cell when focus leaves (onBlur)
  const autoSaveCell = async (customerId: string, day: number) => {
    const cellKey = `${customerId}_${day}`;
    if (!modifiedCells.has(cellKey)) return;

    try {
      const monthStr = (selectedMonth + 1).toString().padStart(2, '0');
      const dayFormatted = day.toString().padStart(2, '0');
      const fullDate = `${selectedYear}-${monthStr}-${dayFormatted}`;

      const rawVal = gridValues[customerId]?.[day] ?? '';
      const numVal = parseValue(rawVal);

      const existingForDate = entries.filter(
        e => e.customerId === customerId && e.date === fullDate
      );

      if (existingForDate.length > 0) {
        if (rawVal.trim() !== '' && (numVal > 0 || rawVal.length > 0)) {
          await dbService.updateEntry(existingForDate[0].id, {
            quantity: numVal,
            notes: rawVal !== numVal.toString() ? rawVal : existingForDate[0].notes || ''
          });
          for (let i = 1; i < existingForDate.length; i++) {
            await dbService.deleteEntry(existingForDate[i].id);
          }
        } else {
          for (const ent of existingForDate) {
            await dbService.deleteEntry(ent.id);
          }
        }
      } else if (rawVal.trim() !== '' && (numVal > 0 || rawVal.length > 0)) {
        await dbService.createEntry({
          customerId,
          quantity: numVal,
          date: fullDate,
          notes: rawVal !== numVal.toString() ? rawVal : 'Custom Register Input'
        });
      }

      setModifiedCells(prev => {
        const next = new Set(prev);
        next.delete(cellKey);
        return next;
      });
      setSaveStatus('Auto-saved');
      setTimeout(() => setSaveStatus(''), 2000);
    } catch (err) {
      console.error('Failed to auto-save cell:', err);
    }
  };

  // Manual save all modified entries to database
  const saveAllChanges = async () => {
    if (modifiedCells.size === 0) {
      setSaveStatus('No pending changes to save');
      setTimeout(() => setSaveStatus(''), 3000);
      return;
    }

    setIsSaving(true);
    setSaveStatus('Saving changes...');

    try {
      const monthStr = (selectedMonth + 1).toString().padStart(2, '0');
      const yearMonthPrefix = `${selectedYear}-${monthStr}-`;

      for (const cellKey of modifiedCells) {
        const [customerId, dayStr] = cellKey.split('_');
        const day = Number(dayStr);
        const dayFormatted = day.toString().padStart(2, '0');
        const fullDate = `${yearMonthPrefix}${dayFormatted}`;

        const rawVal = gridValues[customerId]?.[day] ?? '';
        const numVal = parseValue(rawVal);

        const existingForDate = entries.filter(
          e => e.customerId === customerId && e.date === fullDate
        );

        if (existingForDate.length > 0) {
          if (rawVal.trim() !== '' && (numVal > 0 || rawVal.length > 0)) {
            await dbService.updateEntry(existingForDate[0].id, {
              quantity: numVal,
              notes: rawVal !== numVal.toString() ? rawVal : existingForDate[0].notes || ''
            });
            for (let i = 1; i < existingForDate.length; i++) {
              await dbService.deleteEntry(existingForDate[i].id);
            }
          } else {
            for (const ent of existingForDate) {
              await dbService.deleteEntry(ent.id);
            }
          }
        } else if (rawVal.trim() !== '' && (numVal > 0 || rawVal.length > 0)) {
          await dbService.createEntry({
            customerId,
            quantity: numVal,
            date: fullDate,
            notes: rawVal !== numVal.toString() ? rawVal : 'Custom Register Input'
          });
        }
      }

      const freshEntries = await dbService.getEntries();
      setEntries(freshEntries);
      setModifiedCells(new Set());
      setSaveStatus('All changes saved successfully!');
      setTimeout(() => setSaveStatus(''), 4000);
    } catch (err) {
      console.error('Failed to save register changes:', err);
      setSaveStatus('Error saving changes. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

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

        <div className="flex flex-wrap items-center gap-3">
          {saveStatus && (
            <span className={`text-xs font-medium flex items-center gap-1.5 ${saveStatus.includes('Error') ? 'text-rose-500' : 'text-emerald-500'}`}>
              <CheckCircle className="w-3.5 h-3.5" />
              {saveStatus}
            </span>
          )}

          {modifiedCells.size > 0 && (
            <button
              onClick={saveAllChanges}
              disabled={isSaving}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold shadow-md shadow-primary/20 hover:bg-primary/90 transition-all"
            >
              <Save className={`w-4 h-4 ${isSaving ? 'animate-spin' : ''}`} />
              <span>{isSaving ? 'Saving...' : `Save Changes (${modifiedCells.size})`}</span>
            </button>
          )}

          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-border bg-card hover:bg-secondary text-foreground text-sm font-semibold shadow-sm transition-all"
          >
            <Printer className="w-4 h-4" />
            <span>Print Register</span>
          </button>
        </div>
      </div>

      {/* Date Selectors (Hidden during print) */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-card border border-border/80 shadow-sm no-print">
        <div className="flex items-center gap-2">
          <button 
            onClick={handlePrevMonth}
            className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-bold text-foreground text-sm min-w-36 text-center">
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
          <h3 className="text-lg font-bold text-foreground">No Customers Found</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-xs">
            Add active customers in the Customers tab to use the register.
          </p>
        </div>
      ) : (
        <div className="bg-card border border-border/80 rounded-2xl shadow-sm overflow-hidden print-card">
          <div className="overflow-x-auto max-h-[75vh]">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="sticky top-0 z-20">
                <tr className="bg-secondary/80 backdrop-blur-md border-b border-border/80 print:border-slate-300">
                  {/* Sticky left customer column */}
                  <th className="sticky left-0 z-30 px-4 py-3.5 font-extrabold bg-card border-r border-border/80 text-foreground min-w-[170px] shadow-sm print:bg-slate-100 print:text-black">
                    Customer Name
                  </th>
                  
                  {/* Calendar columns (1 to 31) */}
                  {[...Array(totalDaysInMonth)].map((_, index) => {
                    const day = index + 1;
                    return (
                      <th key={day} className="px-1 py-3.5 text-center border-r border-border/60 text-foreground font-bold min-w-[64px] w-[64px] print:text-black print:border-slate-200">
                        {day}
                      </th>
                    );
                  })}
                  
                  {/* Total column */}
                  <th className="sticky right-0 z-30 px-3 py-3.5 text-right font-extrabold bg-card border-l border-border/80 text-primary min-w-[80px] print:text-black">
                    Total
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border/60 print:divide-slate-200">
                {/* Customer Rows */}
                {customers.map((c, custIndex) => {
                  const cData = gridValues[c.id] || {};
                  return (
                    <tr key={c.id} className="group hover:bg-sky-500/15 dark:hover:bg-sky-500/20 transition-colors print:avoid-break">
                      {/* Sticky customer name cell */}
                      <td className="sticky left-0 z-10 px-4 py-2.5 font-bold bg-card group-hover:bg-slate-800 dark:group-hover:bg-[#1e293b] group-hover:text-sky-400 border-r border-border/80 text-foreground min-w-[170px] transition-colors print:bg-slate-50 print:text-black">
                        <div className="truncate w-36 font-semibold" title={c.name}>
                          {c.name}
                        </div>
                      </td>

                      {/* Day entries (Editable Input Boxes) */}
                      {[...Array(totalDaysInMonth)].map((_, index) => {
                        const day = index + 1;
                        const cellVal = cData[day] ?? '';
                        const isModified = modifiedCells.has(`${c.id}_${day}`);

                        return (
                          <td key={day} className="p-1 border-r border-border/40 min-w-[64px] w-[64px] text-center print:border-slate-200">
                            {/* Input box for interactive editing, hidden during print */}
                            <input
                              ref={el => {
                                inputRefs.current[`${custIndex}_${day}`] = el;
                              }}
                              type="text"
                              value={cellVal}
                              onChange={(e) => handleCellChange(c.id, day, e.target.value)}
                              onKeyDown={(e) => handleKeyDown(e, custIndex, day)}
                              onBlur={() => autoSaveCell(c.id, day)}
                              onFocus={(e) => e.target.select()}
                              placeholder="-"
                              className={`w-full h-10 px-1 text-center font-mono text-xs font-bold rounded-lg border transition-all outline-none focus:ring-2 focus:ring-primary focus:border-primary no-print ${
                                isModified
                                  ? 'bg-amber-500/10 border-amber-500/50 text-amber-600 dark:text-amber-400'
                                  : parseValue(cellVal) > 0 || (cellVal && cellVal.length > 0)
                                  ? 'bg-primary/10 border-primary/40 text-sky-400 dark:text-sky-300 font-extrabold'
                                  : 'bg-background/40 border-border/40 text-muted-foreground/60 group-hover:border-sky-500/30 group-hover:bg-background/80 hover:border-primary'
                              }`}
                            />

                            {/* Static print text */}
                            <span className="hidden print-only font-mono text-[11px]">
                              {cellVal || '-'}
                            </span>
                          </td>
                        );
                      })}

                      {/* Row total (customer month sum) */}
                      <td className="sticky right-0 z-10 px-3 py-2.5 text-right font-extrabold text-foreground bg-card group-hover:bg-slate-800 dark:group-hover:bg-[#1e293b] group-hover:text-sky-400 border-l border-border/80 min-w-[80px] transition-colors print:text-black">
                        {formatTotal(customerTotals[c.id] || 0)}
                      </td>
                    </tr>
                  );
                })}

                {/* Bottom Total Row */}
                <tr className="bg-secondary/70 font-bold border-t-2 border-border print:bg-slate-100 print:border-slate-300">
                  <td className="sticky left-0 z-10 px-4 py-3 bg-secondary border-r border-border/80 text-foreground font-black print:bg-slate-100 print:text-black">
                    Daily Plant Totals
                  </td>

                  {[...Array(totalDaysInMonth)].map((_, index) => {
                    const day = index + 1;
                    const dailySum = dailyTotals[day] || 0;
                    return (
                      <td 
                        key={day} 
                        className={`px-1 py-3 text-center border-r border-border/40 font-mono text-xs font-black min-w-[64px] w-[64px] ${
                          dailySum > 0 ? 'text-primary print:text-black' : 'text-muted-foreground/40 print:text-slate-300'
                        }`}
                      >
                        {dailySum > 0 ? formatTotal(dailySum) : '-'}
                      </td>
                    );
                  })}

                  <td className="sticky right-0 z-10 px-3 py-3 text-right font-black text-primary bg-secondary border-l border-border/80 text-xs print:text-black">
                    {formatTotal(monthlyGrandTotal)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Printable Banner Hint */}
      <div className="p-4 rounded-xl bg-card border border-border text-xs text-muted-foreground flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 no-print">
        <span>
          💡 <strong>Direct Cell Editing:</strong> Type numbers or float values directly in any cell. Press <kbd className="px-1.5 py-0.5 bg-secondary text-foreground font-mono rounded border border-border text-[10px]">Enter</kbd> to jump focus down the column.
        </span>
        <span className="font-semibold text-primary">Total Customers: {customers.length}</span>
      </div>
    </div>
  );
};
export default MonthlyRegisterPage;
