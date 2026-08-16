import React, { useState, useEffect, useMemo, useRef } from 'react';
import dbService from '../../services/db';
import type { Customer, DailyEntry } from '../../types';
import { RefreshCw, Save, CheckCircle, ChevronLeft, ChevronRight, Calculator, FileSpreadsheet } from 'lucide-react';

export const CustomMonthlyRegister: React.FC = () => {
  const today = new Date();
  const [selectedYear, setSelectedYear] = useState<number>(today.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(today.getMonth()); // 0-indexed

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [entries, setEntries] = useState<DailyEntry[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  
  // Local state grid for cell values: { [customerId]: { [day]: stringValue } }
  const [gridValues, setGridValues] = useState<Record<string, Record<number, string>>>({});
  // Track modified cells to save: Set of "customerId_day"
  const [modifiedCells, setModifiedCells] = useState<Set<string>>(new Set());
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveStatus, setSaveStatus] = useState<string>('');

  // Matrix of input refs: key format `${custIndex}_${day}`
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
      
      // Filter active customers or inactive ones with entries
      const activeCustomers = customersData.filter(c => c.active);
      const prefix = `${selectedYear}-${(selectedMonth + 1).toString().padStart(2, '0')}`;
      const hasEntriesThisMonth = new Set(
        entriesData
          .filter(e => e.date.startsWith(prefix))
          .map(e => e.customerId)
      );

      const toShow = customersData.filter(c => activeCustomers.some(ac => ac.id === c.id) || hasEntriesThisMonth.has(c.id));
      setCustomers(toShow);

      // Populate initial grid state from loaded entries
      const initialGrid: Record<string, Record<number, string>> = {};
      const monthPrefix = `${selectedYear}-${(selectedMonth + 1).toString().padStart(2, '0')}-`;
      const monthlyEntries = entriesData.filter(e => e.date.startsWith(monthPrefix));

      monthlyEntries.forEach(entry => {
        const day = Number(entry.date.split('-')[2]);
        if (!initialGrid[entry.customerId]) {
          initialGrid[entry.customerId] = {};
        }
        // If entry has a note or quantity, show quantity or note string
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
      console.error('Failed to load custom register data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Helper to safely parse floating point numbers or text
  const parseValue = (val: string | number | undefined): number => {
    if (!val) return 0;
    if (typeof val === 'number') return isNaN(val) ? 0 : val;
    // Extract numeric portion if float/decimal like "2.5" or "200"
    const parsed = parseFloat(val);
    return isNaN(parsed) ? 0 : parsed;
  };

  const formatTotal = (num: number): string => {
    if (num === 0) return '0';
    // Format to max 2 decimal places cleanly
    return (Math.round(num * 100) / 100).toString();
  };

  // Get total days in month
  const totalDaysInMonth = useMemo(() => {
    return new Date(selectedYear, selectedMonth + 1, 0).getDate();
  }, [selectedYear, selectedMonth]);

  // Handle cell value change (allows text, decimals like 2.5, numbers)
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

  // Enter Key Focus Navigation:
  // When Enter is pressed in cell (custIndex, day), focus moves down to cell (custIndex + 1, day)
  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    custIndex: number,
    day: number
  ) => {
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
  const grandTotal = useMemo(() => {
    const sum = Object.values(customerTotals).reduce((acc, val) => acc + val, 0);
    return Math.round(sum * 100) / 100;
  }, [customerTotals]);

  // Save single cell when focus leaves (onBlur) for auto-save convenience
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

  // Save all modified entries to the database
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
      {/* Header Actions & Info */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-foreground">Custom Monthly Register Grid</h2>
            <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-primary/10 text-primary border border-primary/20">
              Interactive Editor
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Type integers, decimals (e.g. 2.5), or text into boxes. Press <kbd className="px-1.5 py-0.5 bg-secondary text-foreground font-mono rounded text-[10px] border border-border">Enter</kbd> to jump focus down the column.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {saveStatus && (
            <span className={`text-xs font-medium flex items-center gap-1.5 ${saveStatus.includes('Error') ? 'text-rose-500' : 'text-emerald-500'}`}>
              <CheckCircle className="w-3.5 h-3.5" />
              {saveStatus}
            </span>
          )}

          <button
            onClick={saveAllChanges}
            disabled={isSaving || modifiedCells.size === 0}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm shadow-md transition-all ${
              modifiedCells.size > 0
                ? 'bg-primary text-primary-foreground hover:bg-primary/90 shadow-primary/25 scale-[1.02]'
                : 'bg-card text-muted-foreground border border-border opacity-70 cursor-not-allowed'
            }`}
          >
            <Save className={`w-4 h-4 ${isSaving ? 'animate-spin' : ''}`} />
            <span>{isSaving ? 'Saving...' : `Save Register (${modifiedCells.size})`}</span>
          </button>
        </div>
      </div>

      {/* Month / Year Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-card border border-border/80 shadow-sm">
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
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="px-3 py-1.5 rounded-xl border border-border bg-input text-foreground text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-primary"
          >
            {monthsList.map((m, index) => (
              <option key={index} value={index}>{m}</option>
            ))}
          </select>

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

      {/* Spreadsheet Matrix Grid */}
      {isLoading ? (
        <div className="h-64 rounded-2xl bg-card border border-border/80 animate-pulse"></div>
      ) : customers.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 bg-card rounded-2xl border border-border/80 text-center">
          <FileSpreadsheet className="w-12 h-12 text-muted-foreground/30 mb-3" />
          <h3 className="text-lg font-bold text-foreground">No Customers Found</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-xs">
            Add customers first in the Customers section to use the custom monthly register.
          </p>
        </div>
      ) : (
        <div className="bg-card border border-border/80 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto max-h-[70vh]">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="sticky top-0 z-20">
                <tr className="bg-secondary/80 backdrop-blur-md border-b border-border/80">
                  {/* Sticky Customer Header */}
                  <th className="sticky left-0 z-30 px-4 py-3.5 font-extrabold bg-card border-r border-border/80 text-foreground min-w-[180px] shadow-sm">
                    Customer Name
                  </th>

                  {/* Day Columns (1..31) */}
                  {[...Array(totalDaysInMonth)].map((_, index) => {
                    const day = index + 1;
                    return (
                      <th key={day} className="px-1.5 py-3.5 text-center border-r border-border/60 text-foreground font-bold min-w-[76px] w-[76px]">
                        Date {day}
                      </th>
                    );
                  })}

                  {/* Customer Row Total Header */}
                  <th className="sticky right-0 z-30 px-4 py-3.5 text-right font-extrabold bg-card border-l border-border/80 text-primary min-w-[90px]">
                    Total Jars
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border/60">
                {/* Customer Rows */}
                {customers.map((c, custIndex) => {
                  const cData = gridValues[c.id] || {};
                  return (
                    <tr key={c.id} className="hover:bg-secondary/20 transition-colors">
                      {/* Sticky Customer Name Cell */}
                      <td className="sticky left-0 z-10 px-4 py-2.5 font-bold bg-card border-r border-border/80 text-foreground min-w-[180px]">
                        <div className="truncate w-40 font-semibold" title={c.name}>
                          {c.name}
                        </div>
                      </td>

                      {/* Day Input Boxes */}
                      {[...Array(totalDaysInMonth)].map((_, index) => {
                        const day = index + 1;
                        const cellVal = cData[day] ?? '';
                        const isModified = modifiedCells.has(`${c.id}_${day}`);

                        return (
                          <td key={day} className="p-1 border-r border-border/40 min-w-[76px] w-[76px] text-center">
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
                              className={`w-full h-11 px-1.5 text-center font-mono text-xs font-bold rounded-lg border transition-all outline-none focus:ring-2 focus:ring-primary focus:border-primary ${
                                isModified
                                  ? 'bg-amber-500/10 border-amber-500/50 text-amber-600 dark:text-amber-400'
                                  : parseValue(cellVal) > 0 || (cellVal && cellVal.length > 0)
                                  ? 'bg-primary/5 border-primary/30 text-primary font-extrabold'
                                  : 'bg-background/60 border-border/60 text-muted-foreground hover:border-border'
                              }`}
                            />
                          </td>
                        );
                      })}

                      {/* Row Total Cell */}
                      <td className="sticky right-0 z-10 px-4 py-2.5 text-right font-black text-foreground bg-card border-l border-border/80 min-w-[90px]">
                        {formatTotal(customerTotals[c.id] || 0)}
                      </td>
                    </tr>
                  );
                })}

                {/* Bottom Daily Totals Row */}
                <tr className="bg-secondary/70 font-bold border-t-2 border-border">
                  <td className="sticky left-0 z-10 px-4 py-3 bg-secondary border-r border-border/80 text-foreground font-black">
                    Daily Total Jars
                  </td>

                  {[...Array(totalDaysInMonth)].map((_, index) => {
                    const day = index + 1;
                    const dailySum = dailyTotals[day] || 0;
                    return (
                      <td
                        key={day}
                        className={`px-1 py-3 text-center border-r border-border/40 font-mono text-xs font-black min-w-[76px] w-[76px] ${
                          dailySum > 0 ? 'text-primary' : 'text-muted-foreground/40'
                        }`}
                      >
                        {dailySum > 0 ? formatTotal(dailySum) : '-'}
                      </td>
                    );
                  })}

                  <td className="sticky right-0 z-10 px-4 py-3 text-right font-black text-primary bg-secondary border-l border-border/80 text-xs">
                    {formatTotal(grandTotal)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Guidance Note */}
      <div className="p-4 rounded-xl bg-card border border-border text-xs text-muted-foreground flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Calculator className="w-4 h-4 text-primary shrink-0" />
          <span>
            <strong>Pro-tip:</strong> Enter integers, decimals (e.g. 2.5), or custom text. Use <kbd className="px-1.5 py-0.5 bg-secondary text-foreground font-mono rounded border border-border">Enter</kbd> to move focus down the column. Cells auto-save on exit.
          </span>
        </div>
        <span className="font-semibold text-primary">Total Customers: {customers.length}</span>
      </div>
    </div>
  );
};
export default CustomMonthlyRegister;
