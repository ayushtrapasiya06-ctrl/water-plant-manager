import React, { useState, useEffect } from 'react';
import dbService from '../../services/db';
import type { Customer, Payment } from '../../types';
import { 
  Plus, Edit2, Trash2, Search, 
  IndianRupee, X, AlertCircle, User, FileText 
} from 'lucide-react';

export const PaymentsPage: React.FC = () => {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Add/Edit Form State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);

  // Form Fields
  const [customerId, setCustomerId] = useState('');
  const [amount, setAmount] = useState<number | ''>('');
  const [date, setDate] = useState<string>(() => {
    const today = new Date();
    const y = today.getFullYear();
    const m = (today.getMonth() + 1).toString().padStart(2, '0');
    const d = today.getDate().toString().padStart(2, '0');
    return `${y}-${m}-${d}`;
  });
  const [notes, setNotes] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [paymentsData, customersData] = await Promise.all([
        dbService.getPayments(),
        dbService.getCustomers()
      ]);
      setPayments(paymentsData);
      setCustomers(customersData);
    } catch (err) {
      console.error('Failed to load payments ledger:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenAdd = () => {
    setSelectedPayment(null);
    setCustomerId(customers.filter(c => c.active)[0]?.id || '');
    setAmount('');
    setDate(() => {
      const today = new Date();
      return `${today.getFullYear()}-${(today.getMonth() + 1).toString().padStart(2, '0')}-${today.getDate().toString().padStart(2, '0')}`;
    });
    setNotes('');
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (payment: Payment) => {
    setSelectedPayment(payment);
    setCustomerId(payment.customerId);
    setAmount(payment.amount);
    setDate(payment.date);
    setNotes(payment.notes);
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

    if (amount === '' || Number(amount) <= 0) {
      setModalError('Payment amount must be a positive number.');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        customerId,
        amount: Number(amount),
        date,
        notes: notes.trim()
      };

      if (selectedPayment) {
        await dbService.updatePayment(selectedPayment.id, payload);
      } else {
        await dbService.createPayment(payload);
      }

      await loadData();
      setIsModalOpen(false);
    } catch (err) {
      console.error(err);
      setModalError('Failed to record payment. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this payment record? This will adjust outstanding balances.')) {
      try {
        await dbService.deletePayment(id);
        await loadData();
      } catch (err) {
        console.error(err);
        alert('Failed to delete payment record.');
      }
    }
  };

  // Helper matching names
  const getCustomerName = (cId: string) => {
    const match = customers.find(c => c.id === cId);
    return match ? match.name : 'Unknown Customer';
  };

  // Filter and search
  const filteredPayments = payments.filter(p => {
    const name = getCustomerName(p.customerId).toLowerCase();
    const notesStr = p.notes.toLowerCase();
    const query = searchQuery.toLowerCase();
    return name.includes(query) || notesStr.includes(query);
  });

  // Calculate metrics
  const totalCollectionsAllTime = payments.reduce((sum, p) => sum + p.amount, 0);
  
  const currentMonthStr = React.useMemo(() => {
    const today = new Date();
    return `${today.getFullYear()}-${(today.getMonth() + 1).toString().padStart(2, '0')}`;
  }, []);
  const totalCollectionsThisMonth = payments
    .filter(p => p.date.startsWith(currentMonthStr))
    .reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Payment Collections</h2>
          <p className="text-sm text-muted-foreground">Log collections and view transaction history</p>
        </div>

        <button
          onClick={handleOpenAdd}
          disabled={customers.filter(c => c.active).length === 0}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold shadow-md shadow-primary/10 hover:shadow-primary/20 hover:scale-[1.01] active:scale-[0.99] transition-all text-sm shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Record Collection</span>
        </button>
      </div>

      {/* Ledger Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-card p-4 rounded-2xl border border-border/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Collections This Month</p>
            <h3 className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
              ₹{totalCollectionsThisMonth.toLocaleString()}
            </h3>
          </div>
          <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
            <IndianRupee className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-card p-4 rounded-2xl border border-border/80 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Total Ledger Collections</p>
            <h3 className="text-2xl font-black text-foreground mt-1">
              ₹{totalCollectionsAllTime.toLocaleString()}
            </h3>
          </div>
          <div className="p-3 rounded-xl bg-primary/10 text-primary border border-primary/20">
            <IndianRupee className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="relative">
        <div className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-muted-foreground">
          <Search className="w-4 h-4" />
        </div>
        <input
          type="text"
          placeholder="Search collections by customer name or payment notes..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-card text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary transition-all"
        />
      </div>

      {/* Payments History List */}
      {isLoading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-16 rounded-xl bg-card border border-border/85 animate-pulse"></div>
          ))}
        </div>
      ) : filteredPayments.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 bg-card rounded-2xl border border-border/80 text-center">
          <IndianRupee className="w-12 h-12 text-muted-foreground/30 mb-3" />
          <h3 className="text-lg font-bold text-foreground">No Transactions Recorded</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-xs">
            There are no payment collections logged. When customers pay, log them here to reduce their pending balances.
          </p>
        </div>
      ) : (
        <div className="bg-card rounded-2xl border border-border/80 shadow-sm overflow-hidden">
          {/* Table Header */}
          <div className="p-4 bg-secondary/30 border-b border-border/80 font-bold text-xs uppercase tracking-wider text-muted-foreground grid grid-cols-12 gap-4">
            <div className="col-span-5 sm:col-span-6">Customer</div>
            <div className="col-span-4 sm:col-span-3 text-center">Payment Date</div>
            <div className="col-span-3 sm:col-span-3 text-right">Amount (₹)</div>
          </div>

          {/* Table Rows */}
          <div className="divide-y divide-border/60">
            {filteredPayments.map((payment) => (
              <div 
                key={payment.id} 
                className="p-4 text-sm grid grid-cols-12 gap-4 items-center hover:bg-secondary/15 transition-colors"
              >
                {/* Customer name and notes */}
                <div className="col-span-5 sm:col-span-6 space-y-0.5">
                  <div className="font-bold text-foreground flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                    <span className="line-clamp-1">{getCustomerName(payment.customerId)}</span>
                  </div>
                  {payment.notes && (
                    <p className="text-xs text-muted-foreground line-clamp-1 pl-5 italic flex items-center gap-1">
                      <FileText className="w-3 h-3 shrink-0" />
                      <span>"{payment.notes}"</span>
                    </p>
                  )}
                </div>

                {/* Date */}
                <div className="col-span-4 sm:col-span-3 text-center text-muted-foreground text-xs font-semibold">
                  {payment.date}
                </div>

                {/* Amount and Actions */}
                <div className="col-span-3 sm:col-span-3 flex justify-end items-center gap-3">
                  <span className="font-black text-emerald-600 dark:text-emerald-400">
                    ₹{payment.amount.toLocaleString()}
                  </span>
                  
                  <div className="flex gap-1 border-l border-border/80 pl-2">
                    <button
                      onClick={() => handleOpenEdit(payment)}
                      className="p-1 rounded text-muted-foreground hover:text-primary hover:bg-secondary transition-colors"
                      title="Edit transaction"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(payment.id)}
                      className="p-1 rounded text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                      title="Delete record"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

              </div>
            ))}
          </div>

        </div>
      )}

      {/* Payment Form Dialog */}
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
              {selectedPayment ? 'Edit Payment Log' : 'Record Customer Payment'}
            </h3>

            {modalError && (
              <div className="p-3 mb-4 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Select Customer */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Customer Profile *
                </label>
                <select
                  required
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  disabled={!!selectedPayment}
                  className="w-full px-4 py-2.5 rounded-xl border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-60"
                >
                  <option value="" disabled>Choose a customer...</option>
                  {customers.filter(c => c.active || c.id === customerId).map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Amount */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Collection Amount (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder="e.g. 5000"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value !== '' ? Number(e.target.value) : '')}
                    className="w-full px-4 py-2.5 rounded-xl border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>

                {/* Collection Date */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Payment Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>

              {/* Payment notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Ledger Description / Notes
                </label>
                <input
                  type="text"
                  placeholder="e.g. UPI, cash, bank transfer reference"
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
                  <span>Record Payment</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
export default PaymentsPage;
