import React, { useState, useEffect } from 'react';
import dbService from '../../services/db';
import type { Customer, DailyEntry } from '../../types';
import { 
  Plus, Edit2, Trash2, Calendar, ClipboardList, 
  User, X, AlertCircle, PlusCircle, ArrowLeft, ArrowRight
} from 'lucide-react';

export const DailyEntriesPage: React.FC = () => {
  // Calendar Date (format: YYYY-MM-DD)
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const today = new Date();
    const y = today.getFullYear();
    const m = (today.getMonth() + 1).toString().padStart(2, '0');
    const d = today.getDate().toString().padStart(2, '0');
    return `${y}-${m}-${d}`;
  });

  const [entries, setEntries] = useState<DailyEntry[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Form Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<DailyEntry | null>(null);

  // Form Fields
  const [customerId, setCustomerId] = useState('');
  const [quantity, setQuantity] = useState<number | ''>('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    loadInitialData();
  }, [selectedDate]);

  const loadInitialData = async () => {
    setIsLoading(true);
    try {
      // Load both entries and customers
      const [entriesData, customersData] = await Promise.all([
        dbService.getEntries(selectedDate),
        dbService.getCustomers()
      ]);
      setEntries(entriesData);
      setCustomers(customersData.filter(c => c.active)); // Only active customers can receive bottles
    } catch (err) {
      console.error('Failed to load daily entries data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenAdd = () => {
    setSelectedEntry(null);
    setCustomerId(customers[0]?.id || '');
    setQuantity('');
    setNotes('');
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (entry: DailyEntry) => {
    setSelectedEntry(entry);
    setCustomerId(entry.customerId);
    setQuantity(entry.quantity);
    setNotes(entry.notes);
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    if (!customerId) {
      setModalError('Please select a customer.');
      return;
    }

    if (quantity === '' || Number(quantity) <= 0) {
      setModalError('Quantity must be a positive number.');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        customerId,
        quantity: Number(quantity),
        date: selectedDate,
        notes: notes.trim()
      };

      if (selectedEntry) {
        await dbService.updateEntry(selectedEntry.id, payload);
      } else {
        await dbService.createEntry(payload);
      }

      await loadInitialData();
      setIsModalOpen(false);
    } catch (err) {
      console.error(err);
      setModalError('Failed to save log. Please verify inputs.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this water bottle entry?')) {
      try {
        await dbService.deleteEntry(id);
        await loadInitialData();
      } catch (err) {
        console.error(err);
        alert('Failed to delete entry.');
      }
    }
  };

  // Quick date modifiers
  const changeDateByDays = (days: number) => {
    const current = new Date(selectedDate);
    current.setDate(current.getDate() + days);
    const y = current.getFullYear();
    const m = (current.getMonth() + 1).toString().padStart(2, '0');
    const d = current.getDate().toString().padStart(2, '0');
    setSelectedDate(`${y}-${m}-${d}`);
  };

  // Helper mapping customer names
  const getCustomerName = (cId: string) => {
    const match = customers.find(c => c.id === cId);
    return match ? match.name : 'Unknown Customer';
  };

  // Calculation for page summary
  const totalBottlesForDay = entries.reduce((sum, entry) => sum + entry.quantity, 0);
  const totalLogsForDay = entries.length;

  return (
    <div className="space-y-6">
      {/* Upper header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Daily Water Logs</h2>
          <p className="text-sm text-muted-foreground">Log daily deliveries and bottle additions</p>
        </div>

        <button
          onClick={handleOpenAdd}
          disabled={customers.length === 0}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold shadow-md shadow-primary/10 hover:shadow-primary/20 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none transition-all text-sm shrink-0"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Add Bottle Delivery</span>
        </button>
      </div>

      {/* Date Selector & Summary Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        {/* Date Selector */}
        <div className="bg-card p-3 rounded-2xl border border-border/80 shadow-sm flex items-center justify-between md:col-span-1">
          <button 
            onClick={() => changeDateByDays(-1)}
            className="p-2 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
            title="Previous Day"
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
            title="Next Day"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Dashboard mini-metrics */}
        <div className="md:col-span-2 grid grid-cols-2 gap-4">
          <div className="bg-card p-3 px-4 rounded-2xl border border-border/80 shadow-sm flex justify-between items-center">
            <span className="text-xs text-muted-foreground font-medium">Logged Bottles</span>
            <span className="text-xl font-extrabold text-primary">{totalBottlesForDay}</span>
          </div>
          <div className="bg-card p-3 px-4 rounded-2xl border border-border/80 shadow-sm flex justify-between items-center">
            <span className="text-xs text-muted-foreground font-medium">Log Count</span>
            <span className="text-xl font-extrabold text-foreground">{totalLogsForDay}</span>
          </div>
        </div>
      </div>

      {/* Main logs display list */}
      {isLoading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-16 rounded-xl bg-card border border-border/85 animate-pulse"></div>
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 bg-card rounded-2xl border border-border/80 text-center">
          <ClipboardList className="w-12 h-12 text-muted-foreground/30 mb-3" />
          <h3 className="text-lg font-bold text-foreground">No Deliveries Logged</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-xs">
            There are no water jar deliveries recorded for {new Date(selectedDate).toLocaleDateString(undefined, { dateStyle: 'medium' })}.
          </p>
          <button
            onClick={handleOpenAdd}
            disabled={customers.length === 0}
            className="mt-4 text-xs font-bold text-primary hover:underline flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Log the first entry</span>
          </button>
        </div>
      ) : (
        <div className="bg-card rounded-2xl border border-border/80 shadow-sm overflow-hidden">
          <div className="p-4 bg-secondary/30 border-b border-border/80 font-bold text-xs uppercase tracking-wider text-muted-foreground grid grid-cols-12 gap-4">
            <div className="col-span-5 sm:col-span-6">Customer</div>
            <div className="col-span-3 sm:col-span-2 text-center">Quantity</div>
            <div className="col-span-4 sm:col-span-4 text-right">Actions</div>
          </div>
          
          <div className="divide-y divide-border/60">
            {entries.map((entry) => (
              <div 
                key={entry.id} 
                className="p-4 text-sm grid grid-cols-12 gap-4 items-center hover:bg-secondary/15 transition-colors"
              >
                {/* Customer name / notes */}
                <div className="col-span-5 sm:col-span-6 space-y-0.5">
                  <div className="font-semibold text-foreground flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                    <span className="line-clamp-1">{getCustomerName(entry.customerId)}</span>
                  </div>
                  {entry.notes && (
                    <p className="text-xs text-muted-foreground line-clamp-1 pl-5 italic">
                      "{entry.notes}"
                    </p>
                  )}
                </div>

                {/* Bottle Quantity */}
                <div className="col-span-3 sm:col-span-2 text-center">
                  <span className="inline-block px-2.5 py-1 rounded-lg bg-sky-500/10 text-primary font-extrabold text-sm min-w-10">
                    {entry.quantity}
                  </span>
                </div>

                {/* Action Buttons */}
                <div className="col-span-4 sm:col-span-4 flex justify-end gap-1.5">
                  <button
                    onClick={() => handleOpenEdit(entry)}
                    className="p-2 rounded-lg text-muted-foreground hover:text-primary hover:bg-secondary transition-colors"
                    title="Edit quantity"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(entry.id)}
                    className="p-2 rounded-lg text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                    title="Delete log"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Entry CRUD Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md bg-card rounded-2xl border border-border shadow-2xl p-6 relative animate-zoomIn">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold text-foreground mb-4">
              {selectedEntry ? 'Edit Delivery Log' : 'New Bottle Delivery Log'}
            </h3>

            <p className="text-xs text-muted-foreground mb-4 bg-primary/5 p-2 rounded-lg border border-primary/10">
              Logging for: <strong className="text-foreground">{new Date(selectedDate).toLocaleDateString(undefined, { dateStyle: 'medium' })}</strong>
            </p>

            {modalError && (
              <div className="p-3 mb-4 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Customer selection dropdown */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Select Customer *
                </label>
                <select
                  required
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  disabled={!!selectedEntry} // Prevent changing customer for existing logs
                  className="w-full px-4 py-2.5 rounded-xl border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-60"
                >
                  <option value="" disabled>Choose a customer...</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              {/* Quantity */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Number of Bottles *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  placeholder="e.g. 53"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value !== '' ? Number(e.target.value) : '')}
                  className="w-full px-4 py-2.5 rounded-xl border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              {/* Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Delivery Notes
                </label>
                <input
                  type="text"
                  placeholder="e.g. Morning shift, cold jar, extra"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="flex gap-3 justify-end pt-4 border-t border-border/80 mt-6">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-border text-muted-foreground hover:bg-secondary text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold shadow-md shadow-primary/10 hover:shadow-primary/20 text-sm flex items-center gap-2 disabled:opacity-50"
                >
                  {isSaving && <span className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin"></span>}
                  <span>Log Entry</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
export default DailyEntriesPage;
