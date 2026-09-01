import React, { useState, useEffect } from 'react';
import dbService from '../../services/db';
import type { Customer, DailyEntry, Payment } from '../../types';
import { compareCustomerNames } from '../../utils/sortUtils';
import { generateLedgerPDFBlob } from '../../utils/pdfGenerator';
import { 
  Search, Edit2, Trash2, CheckCircle2, XCircle, 
  MapPin, Phone, ArrowRight, UserPlus, X,
  Printer, History, Clock, Plus, FileText
} from 'lucide-react';

const WhatsAppIcon: React.FC<{ className?: string }> = ({ className = "w-4 h-4" }) => (
  <svg className={`${className} fill-current`} viewBox="0 0 24 24">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.461c-1.852 0-3.666-.499-5.257-1.448l-.377-.225-3.905 1.024 1.042-3.807-.247-.393c-1.043-1.66-1.594-3.593-1.594-5.576 0-5.772 4.697-10.468 10.47-10.468 2.796 0 5.424 1.09 7.4 3.067 1.977 1.977 3.064 4.604 3.064 7.4 0 5.774-4.697 10.471-10.469 10.471m0-22.371C5.463-.528 0 4.935 0 11.704c0 2.164.564 4.278 1.636 6.139L0 24l6.326-1.658c1.8 1.026 3.844 1.568 5.923 1.568 6.786 0 12.313-5.527 12.313-12.306C24.562 4.935 19.034-.528 12.051-.528" />
  </svg>
);


export const CustomersPage: React.FC = () => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('active');

  // Dialog State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  
  // Details Drawer State
  const [detailsCustomer, setDetailsCustomer] = useState<Customer | null>(null);
  const [customerEntries, setCustomerEntries] = useState<DailyEntry[]>([]);
  const [customerPayments, setCustomerPayments] = useState<Payment[]>([]);
  const [isDrawerLoading, setIsDrawerLoading] = useState(false);
  const [plantName, setPlantName] = useState('Krishna Water Supply');

  // Drawer Entry Form Fields
  const [entryType, setEntryType] = useState<'delivery' | 'payment'>('delivery');
  const [entryDate, setEntryDate] = useState(new Date().toISOString().split('T')[0]);
  const [entryQty, setEntryQty] = useState<number | ''>('');
  const [entryAmt, setEntryAmt] = useState<number | ''>('');
  const [entryNotes, setEntryNotes] = useState('');
  const [isAddingEntry, setIsAddingEntry] = useState(false);
  const [entryError, setEntryError] = useState<string | null>(null);

  // Print & Share Configuration
  const [isPrintOpen, setIsPrintOpen] = useState(false);
  const [printRange, setPrintRange] = useState<'all' | 'current_month' | 'custom'>('current_month');
  const [statementType, setStatementType] = useState<'summary' | 'full_history'>('full_history');
  const [printStartDate, setPrintStartDate] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]
  );
  const [printEndDate, setPrintEndDate] = useState(new Date().toISOString().split('T')[0]);

  // Form Fields
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [address, setAddress] = useState('');
  const [bottleRate, setBottleRate] = useState<number | ''>(30);
  const [notes, setNotes] = useState('');
  const [active, setActive] = useState(true);

  useEffect(() => {
    loadCustomers();
  }, []);

  const loadCustomerDetails = async (customerId: string) => {
    setIsDrawerLoading(true);
    try {
      try {
        const settings = await dbService.getSettings();
        if (settings && settings.plantName) {
          setPlantName(settings.plantName);
        }
      } catch (e) {
        console.error("Error loading settings:", e);
      }

      const [entries, payments] = await Promise.all([
        dbService.getEntries(),
        dbService.getPayments()
      ]);

      const filteredEntries = entries.filter(e => e.customerId === customerId);
      const filteredPayments = payments.filter(p => p.customerId === customerId);

      setCustomerEntries(filteredEntries);
      setCustomerPayments(filteredPayments);
    } catch (err) {
      console.error("Error loading customer details:", err);
    } finally {
      setIsDrawerLoading(false);
    }
  };

  useEffect(() => {
    if (detailsCustomer) {
      loadCustomerDetails(detailsCustomer.id);
      setEntryType('delivery');
      setEntryDate(new Date().toISOString().split('T')[0]);
      setEntryQty('');
      setEntryAmt('');
      setEntryNotes('');
      setEntryError(null);
      setIsPrintOpen(false);
    }
  }, [detailsCustomer]);

  const handleCreateDrawerEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailsCustomer) return;
    setEntryError(null);
    setIsAddingEntry(true);

    try {
      if (entryType === 'delivery') {
        const qty = Number(entryQty);
        if (!qty || qty <= 0) {
          setEntryError('Please enter a valid bottle quantity greater than 0.');
          setIsAddingEntry(false);
          return;
        }
        await dbService.createEntry({
          customerId: detailsCustomer.id,
          quantity: qty,
          date: entryDate,
          notes: entryNotes.trim()
        });
        setEntryQty('');
      } else {
        const amt = Number(entryAmt);
        if (!amt || amt <= 0) {
          setEntryError('Please enter a valid payment amount greater than 0.');
          setIsAddingEntry(false);
          return;
        }
        await dbService.createPayment({
          customerId: detailsCustomer.id,
          amount: amt,
          date: entryDate,
          notes: entryNotes.trim()
        });
        setEntryAmt('');
      }

      setEntryNotes('');
      await loadCustomerDetails(detailsCustomer.id);
    } catch (err) {
      console.error(err);
      setEntryError('Failed to record entry. Please try again.');
    } finally {
      setIsAddingEntry(false);
    }
  };

  const handleDeleteDrawerEntry = async (id: string, type: 'delivery' | 'payment') => {
    if (!window.confirm(`Are you sure you want to delete this ${type === 'delivery' ? 'delivery' : 'payment'} entry?`)) {
      return;
    }
    
    try {
      if (type === 'delivery') {
        await dbService.deleteEntry(id);
      } else {
        await dbService.deletePayment(id);
      }
      
      if (detailsCustomer) {
        await loadCustomerDetails(detailsCustomer.id);
      }
    } catch (err) {
      console.error(err);
      alert('Failed to delete entry.');
    }
  };

  const loadCustomers = async () => {
    setIsLoading(true);
    try {
      const data = await dbService.getCustomers();
      setCustomers(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenAdd = async () => {
    // Get default rate from settings
    try {
      const settings = await dbService.getSettings();
      setBottleRate(settings.defaultBottleRate);
    } catch (e) {
      setBottleRate(30);
    }
    
    setSelectedCustomer(null);
    setName('');
    setMobile('');
    setAddress('');
    setNotes('');
    setActive(true);
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (customer: Customer) => {
    setSelectedCustomer(customer);
    setName(customer.name);
    setMobile(customer.mobile);
    setAddress(customer.address);
    setBottleRate(customer.bottleRate);
    setNotes(customer.notes);
    setActive(customer.active);
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError('Customer name is required.');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        name: name.trim(),
        mobile: mobile.trim(),
        address: address.trim(),
        bottleRate: Number(bottleRate),
        notes: notes.trim(),
        active
      };

      if (selectedCustomer) {
        await dbService.updateCustomer(selectedCustomer.id, payload);
      } else {
        await dbService.createCustomer(payload);
      }
      
      await loadCustomers();
      setIsFormOpen(false);
    } catch (err) {
      console.error(err);
      setFormError('Failed to save customer. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (customer: Customer) => {
    const confirmMessage = customer.active 
      ? `Are you sure you want to soft-delete "${customer.name}"? This sets active status to Inactive.`
      : `Are you sure you want to permanently soft-delete "${customer.name}"?`;
      
    if (window.confirm(confirmMessage)) {
      try {
        await dbService.deleteCustomer(customer.id);
        await loadCustomers();
        // If drawer is open for this customer, update state
        if (detailsCustomer?.id === customer.id) {
          setDetailsCustomer({ ...detailsCustomer, active: false });
        }
      } catch (err) {
        console.error(err);
        alert('Failed to delete customer.');
      }
    }
  };

  const toggleActiveStatusDirectly = async (customer: Customer) => {
    try {
      await dbService.updateCustomer(customer.id, { active: !customer.active });
      await loadCustomers();
    } catch (err) {
      console.error(err);
    }
  };

  const getLedgerSummaryData = () => {
    let filteredEntries = [...customerEntries];
    let filteredPayments = [...customerPayments];

    if (printRange === 'current_month') {
      const today = new Date();
      const currentYear = today.getFullYear();
      const currentMonth = (today.getMonth() + 1).toString().padStart(2, '0');
      const prefix = `${currentYear}-${currentMonth}`;
      filteredEntries = filteredEntries.filter(e => e.date.startsWith(prefix));
      filteredPayments = filteredPayments.filter(p => p.date.startsWith(prefix));
    } else if (printRange === 'custom') {
      filteredEntries = filteredEntries.filter(e => e.date >= printStartDate && e.date <= printEndDate);
      filteredPayments = filteredPayments.filter(p => p.date >= printStartDate && p.date <= printEndDate);
    }

    interface LedgerItem {
      id: string;
      type: 'delivery' | 'payment';
      quantity?: number;
      amount?: number;
      date: string;
      notes: string;
      createdAt: string;
    }

    const ledgerItems: LedgerItem[] = [
      ...filteredEntries.map(e => ({
        id: e.id,
        type: 'delivery' as const,
        quantity: e.quantity,
        date: e.date,
        notes: e.notes,
        createdAt: e.createdAt
      })),
      ...filteredPayments.map(p => ({
        id: p.id,
        type: 'payment' as const,
        amount: p.amount,
        date: p.date,
        notes: p.notes,
        createdAt: p.createdAt
      }))
    ];

    ledgerItems.sort((a, b) => {
      const dDiff = new Date(a.date).getTime() - new Date(b.date).getTime();
      if (dDiff !== 0) return dDiff;
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });

    const totalJars = filteredEntries.reduce((sum, e) => sum + e.quantity, 0);
    const totalBilled = totalJars * (detailsCustomer?.bottleRate || 0);
    const totalPaid = filteredPayments.reduce((sum, p) => sum + p.amount, 0);
    const balance = totalBilled - totalPaid;

    let periodStr = 'Current Month';
    if (printRange === 'all') periodStr = 'All-Time';
    else if (printRange === 'custom') periodStr = `${printStartDate} to ${printEndDate}`;

    return { totalJars, totalBilled, totalPaid, balance, periodStr, filtered: ledgerItems };
  };

  const handleWhatsAppTextShare = () => {
    if (!detailsCustomer) return;

    const { totalJars, totalBilled, totalPaid, balance, periodStr, filtered } = getLedgerSummaryData();

    let message = '';
    if (statementType === 'summary') {
      message = `*${plantName.toUpperCase()}*
📋 *Account Summary Statement*

👤 *Customer:* ${detailsCustomer.name}
📱 *Mobile:* ${detailsCustomer.mobile || 'N/A'}
📅 *Period:* ${periodStr}

📦 *Total Jars Delivered:* ${totalJars} Jars
💵 *Rate:* ₹${detailsCustomer.bottleRate} / Jar
💰 *Total Amount Billed:* ₹${totalBilled.toLocaleString()}
✅ *Total Paid Amount:* ₹${totalPaid.toLocaleString()}
⚠️ *Outstanding Balance:* ₹${balance.toLocaleString()}

----------------------------------
Thank you for your business! 🙏`;
    } else {
      const logsText = filtered.map(item => {
        if (item.type === 'delivery') {
          const val = (item.quantity || 0) * detailsCustomer.bottleRate;
          return `• ${item.date}: Delivered ${item.quantity} Jars (₹${val.toLocaleString()})${item.notes ? ` - ${item.notes}` : ''}`;
        } else {
          return `• ${item.date}: Payment Received ₹${(item.amount || 0).toLocaleString()}${item.notes ? ` - ${item.notes}` : ''}`;
        }
      }).join('\n');

      message = `*${plantName.toUpperCase()}*
📋 *Full Ledger Transaction History*

👤 *Customer:* ${detailsCustomer.name}
📱 *Mobile:* ${detailsCustomer.mobile || 'N/A'}
📅 *Period:* ${periodStr}

--- *ITEMIZED TRANSACTIONS* ---
${logsText || 'No transaction logs found'}

----------------------------------
📦 *Total Jars Delivered:* ${totalJars} Jars
💰 *Total Amount Billed:* ₹${totalBilled.toLocaleString()}
✅ *Total Paid Amount:* ₹${totalPaid.toLocaleString()}
⚠️ *Outstanding Balance:* ₹${balance.toLocaleString()}

Thank you for your business! 🙏`;
    }

    let cleanMobile = detailsCustomer.mobile ? detailsCustomer.mobile.replace(/\D/g, '') : '';
    if (cleanMobile.length === 10) {
      cleanMobile = '91' + cleanMobile;
    }

    const encodedText = encodeURIComponent(message);
    const waUrl = cleanMobile
      ? `https://api.whatsapp.com/send?phone=${cleanMobile}&text=${encodedText}`
      : `https://api.whatsapp.com/send?text=${encodedText}`;

    window.open(waUrl, '_blank');
  };

  const handleWhatsAppPDFShare = async () => {
    if (!detailsCustomer) return;

    const { totalJars, totalBilled, totalPaid, balance, periodStr } = getLedgerSummaryData();

    const message = `*${plantName.toUpperCase()}*
📋 *Account Ledger Statement (${statementType === 'summary' ? 'Summary' : 'Full History'})*

👤 *Customer:* ${detailsCustomer.name}
📱 *Mobile:* ${detailsCustomer.mobile || 'N/A'}
📅 *Period:* ${periodStr}

📦 *Total Jars Delivered:* ${totalJars} Jars
💵 *Rate:* ₹${detailsCustomer.bottleRate} / Jar
💰 *Total Amount Billed:* ₹${totalBilled.toLocaleString()}
✅ *Total Paid Amount:* ₹${totalPaid.toLocaleString()}
⚠️ *Outstanding Balance:* ₹${balance.toLocaleString()}

----------------------------------
Thank you for your business! 🙏`;

    try {
      const pdfBlob = generateLedgerPDFBlob({
        detailsCustomer,
        customerEntries,
        customerPayments,
        plantName,
        printRange,
        printStartDate,
        printEndDate,
        statementType
      });

      const fileName = `Ledger_${statementType}_${detailsCustomer.name.replace(/\s+/g, '_')}.pdf`;
      const pdfFile = new File([pdfBlob], fileName, { type: 'application/pdf' });

      if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
        await navigator.share({
          files: [pdfFile],
          title: `Account Ledger - ${detailsCustomer.name}`,
          text: message
        });
        return;
      }

      const link = document.createElement('a');
      link.href = URL.createObjectURL(pdfBlob);
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      let cleanMobile = detailsCustomer.mobile ? detailsCustomer.mobile.replace(/\D/g, '') : '';
      if (cleanMobile.length === 10) {
        cleanMobile = '91' + cleanMobile;
      }

      const encodedText = encodeURIComponent(message);
      const waUrl = cleanMobile
        ? `https://api.whatsapp.com/send?phone=${cleanMobile}&text=${encodedText}`
        : `https://api.whatsapp.com/send?text=${encodedText}`;

      window.open(waUrl, '_blank');
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        console.error('Error sharing PDF:', err);
      }
    }
  };


  // Filters and search logic
  const filteredCustomers = customers.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          c.mobile.includes(searchQuery) ||
                          c.address.toLowerCase().includes(searchQuery.toLowerCase());
    
    if (statusFilter === 'active') return matchesSearch && c.active;
    if (statusFilter === 'inactive') return matchesSearch && !c.active;
    return matchesSearch;
  }).sort((a, b) => compareCustomerNames(a.name, b.name));

  return (
    <>
      <div className="space-y-6 no-print">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Customer Directory</h2>
          <p className="text-sm text-muted-foreground">Add and manage water plant customers</p>
        </div>
        <button
          onClick={handleOpenAdd}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold shadow-md shadow-primary/10 hover:shadow-primary/20 hover:scale-[1.01] active:scale-[0.99] transition-all text-sm"
        >
          <UserPlus className="w-4 h-4" />
          <span>New Customer</span>
        </button>
      </div>

      {/* Search and Filters Toolbar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Search Input */}
        <div className="sm:col-span-2 relative">
          <div className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-muted-foreground">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            placeholder="Search by name, phone or address..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-card text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary transition-all"
          />
        </div>

        {/* Filter Toggle */}
        <div className="flex bg-secondary p-1 rounded-xl items-center text-sm font-medium">
          <button
            onClick={() => setStatusFilter('active')}
            className={`flex-1 py-1.5 px-3 rounded-lg text-xs text-center transition-all ${
              statusFilter === 'active' 
                ? 'bg-card text-foreground shadow-sm' 
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Active
          </button>
          <button
            onClick={() => setStatusFilter('inactive')}
            className={`flex-1 py-1.5 px-3 rounded-lg text-xs text-center transition-all ${
              statusFilter === 'inactive' 
                ? 'bg-card text-foreground shadow-sm' 
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Inactive
          </button>
          <button
            onClick={() => setStatusFilter('all')}
            className={`flex-1 py-1.5 px-3 rounded-lg text-xs text-center transition-all ${
              statusFilter === 'all' 
                ? 'bg-card text-foreground shadow-sm' 
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            All
          </button>
        </div>
      </div>

      {/* Main Customers List */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="p-6 rounded-2xl bg-card border border-border/80 animate-pulse space-y-3">
              <div className="h-4 bg-secondary rounded w-3/4"></div>
              <div className="h-3 bg-secondary rounded w-1/2"></div>
              <div className="h-3 bg-secondary rounded w-2/3"></div>
              <div className="h-8 bg-secondary rounded w-full mt-4"></div>
            </div>
          ))}
        </div>
      ) : filteredCustomers.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 bg-card rounded-2xl border border-border/80 text-center">
          <Search className="w-12 h-12 text-muted-foreground/30 mb-3" />
          <h3 className="text-lg font-bold text-foreground">No Customers Found</h3>
          <p className="text-sm text-muted-foreground max-w-sm mt-1">
            Try matching a different name or create a new customer record to start building your ledger.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCustomers.map((customer) => (
            <div 
              key={customer.id} 
              onClick={() => setDetailsCustomer(customer)}
              className={`cursor-pointer p-6 rounded-2xl bg-card border shadow-sm flex flex-col justify-between transition-all duration-200 hover:shadow-md hover:border-primary/20 group
                ${!customer.active ? 'border-border/60 opacity-75' : 'border-border/80'}
              `}
            >
              <div>
                {/* Header: Name and Status */}
                <div className="flex justify-between items-start gap-2 mb-3">
                  <h3 className="font-bold text-foreground group-hover:text-primary transition-colors text-base line-clamp-1">
                    {customer.name}
                  </h3>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleActiveStatusDirectly(customer);
                    }}
                    className="shrink-0"
                    title={customer.active ? 'Click to make Inactive' : 'Click to make Active'}
                  >
                    {customer.active ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 fill-emerald-500/10" />
                    ) : (
                      <XCircle className="w-5 h-5 text-muted-foreground" />
                    )}
                  </button>
                </div>

                {/* Details List */}
                <div className="space-y-2 text-xs text-muted-foreground mb-4">
                  {customer.mobile && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-muted-foreground/80" />
                      <span>{customer.mobile}</span>
                    </div>
                  )}
                  {customer.address && (
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-muted-foreground/80 shrink-0" />
                      <span className="line-clamp-1">{customer.address}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <div className="px-1.5 py-0.5 rounded bg-primary/10 text-primary font-bold">
                      ₹{customer.bottleRate}
                    </div>
                    <span>Per Bottle Billing Rate</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2 pt-4 border-t border-border/80 mt-2">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setDetailsCustomer(customer);
                  }}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-secondary text-muted-foreground hover:text-foreground text-xs font-semibold transition-colors"
                >
                  <span>Quick View</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenEdit(customer);
                  }}
                  className="p-2 rounded-xl border border-border hover:bg-secondary hover:text-primary text-muted-foreground transition-colors"
                  title="Edit Customer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(customer);
                  }}
                  className="p-2 rounded-xl border border-border hover:bg-rose-50 hover:text-rose-500 text-muted-foreground transition-colors"
                  title="Soft Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Customer Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-card rounded-2xl border border-border shadow-2xl p-6 relative animate-zoomIn">
            <button
              onClick={() => setIsFormOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold text-foreground mb-4">
              {selectedCustomer ? 'Edit Customer Details' : 'Register New Customer'}
            </h3>

            {formError && (
              <div className="p-3 mb-4 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-semibold">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Customer Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Patel"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    placeholder="e.g. 9876543210"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Custom Bottle Rate (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="any"
                    placeholder="e.g. 5.5 or 30"
                    value={bottleRate}
                    onChange={(e) => setBottleRate(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full px-4 py-2.5 rounded-xl border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Delivery Address
                </label>
                <input
                  type="text"
                  placeholder="Street name, shop details..."
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Internal Notes
                </label>
                <textarea
                  placeholder="Any delivery instructions..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  className="w-full px-4 py-2.5 rounded-xl border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="formActive"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="w-4 h-4 rounded text-primary focus:ring-primary"
                />
                <label htmlFor="formActive" className="text-sm font-medium text-foreground select-none cursor-pointer">
                  Customer Status Active
                </label>
              </div>

              <div className="flex gap-3 justify-end pt-4 border-t border-border/80 mt-6">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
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
                  <span>Save Record</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer Quick View Drawer */}
      {detailsCustomer && (() => {
        const totalBottles = customerEntries.reduce((sum, e) => sum + e.quantity, 0);
        const totalBilled = totalBottles * detailsCustomer.bottleRate;
        const totalPaid = customerPayments.reduce((sum, p) => sum + p.amount, 0);
        const outstandingBalance = totalBilled - totalPaid;

        interface LedgerItem {
          id: string;
          type: 'delivery' | 'payment';
          quantity?: number;
          amount?: number;
          date: string;
          notes: string;
          createdAt: string;
        }

        const ledgerItems: LedgerItem[] = [
          ...customerEntries.map(e => ({
            id: e.id,
            type: 'delivery' as const,
            quantity: e.quantity,
            date: e.date,
            notes: e.notes,
            createdAt: e.createdAt
          })),
          ...customerPayments.map(p => ({
            id: p.id,
            type: 'payment' as const,
            amount: p.amount,
            date: p.date,
            notes: p.notes,
            createdAt: p.createdAt
          }))
        ];

        // Sort: date descending, then createdAt descending
        ledgerItems.sort((a, b) => {
          const dDiff = new Date(b.date).getTime() - new Date(a.date).getTime();
          if (dDiff !== 0) return dDiff;
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });

        const getMonthName = (dateStr: string) => {
          const [year, month] = dateStr.split('-');
          const date = new Date(Number(year), Number(month) - 1, 15);
          return date.toLocaleString('en-US', { month: 'long', year: 'numeric' });
        };

        const groupedLedger: { [month: string]: LedgerItem[] } = {};
        ledgerItems.forEach(item => {
          const monthStr = getMonthName(item.date);
          if (!groupedLedger[monthStr]) {
            groupedLedger[monthStr] = [];
          }
          groupedLedger[monthStr].push(item);
        });

        const uniqueMonths = Array.from(new Set(ledgerItems.map(item => getMonthName(item.date))));

        return (
          <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm animate-fadeIn">
            <div 
              className="absolute inset-0" 
              onClick={() => setDetailsCustomer(null)}
            />
            <div className="w-full max-w-4xl bg-card border-l border-border h-full z-10 shadow-2xl flex flex-col justify-between animate-slideLeft">
              
              {/* Drawer Header */}
              <div className="flex items-center justify-between p-6 border-b border-border/80">
                <div className="flex items-center gap-3">
                  <h3 className="text-lg font-bold text-foreground">Customer Account Ledger</h3>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                    detailsCustomer.active ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'
                  }`}>
                    {detailsCustomer.active ? 'Active' : 'Inactive'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleWhatsAppTextShare}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer"
                    title="Send Summary Text directly to WhatsApp"
                  >
                    <WhatsAppIcon className="w-3.5 h-3.5" />
                    <span>WA Text</span>
                  </button>
                  <button
                    onClick={handleWhatsAppPDFShare}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer"
                    title="Share PDF Statement file on WhatsApp"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Share PDF</span>
                  </button>
                  <button
                    onClick={() => setIsPrintOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-card hover:bg-secondary text-foreground text-xs font-semibold shadow-sm transition-all cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-primary" />
                    <span>Print Ledger</span>
                  </button>
                  <button
                    onClick={() => setDetailsCustomer(null)}
                    className="p-1 rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Drawer Content */}
              <div className="p-6 overflow-y-auto flex-1">
                {isDrawerLoading ? (
                  <div className="flex flex-col items-center justify-center py-24 space-y-3">
                    <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-sm text-muted-foreground font-medium">Loading ledger data...</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                    {/* Left Panel: Profile info, Dashboard stats, Add Entry Form (col-span-2) */}
                    <div className="lg:col-span-2 space-y-6">
                      
                      {/* Customer Info Card */}
                      <div className="bg-secondary/40 border border-border/80 rounded-2xl p-5 space-y-3">
                        <h4 className="font-bold text-foreground text-lg leading-tight">{detailsCustomer.name}</h4>
                        <p className="text-xs text-muted-foreground -mt-2">ID: {detailsCustomer.id}</p>
                        
                        <div className="space-y-2.5 text-sm pt-2">
                          {detailsCustomer.mobile && (
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <Phone className="w-4 h-4 text-muted-foreground/75" />
                              <span className="font-medium text-foreground">{detailsCustomer.mobile}</span>
                            </div>
                          )}
                          {detailsCustomer.address && (
                            <div className="flex items-start gap-2 text-muted-foreground">
                              <MapPin className="w-4 h-4 text-muted-foreground/75 mt-0.5 shrink-0" />
                              <span className="text-foreground leading-snug">{detailsCustomer.address}</span>
                            </div>
                          )}
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary text-xs font-bold">₹{detailsCustomer.bottleRate}</span>
                            <span className="text-xs text-muted-foreground">Standard rate per bottle</span>
                          </div>
                          {detailsCustomer.notes && (
                            <div className="text-xs border-t border-border/60 pt-2 mt-2">
                              <span className="font-bold text-muted-foreground block mb-0.5">Notes:</span>
                              <span className="text-foreground italic">{detailsCustomer.notes}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Small Dashboard Grid */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm flex flex-col justify-between">
                          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Total Delivered</span>
                          <h4 className="text-2xl font-black text-foreground mt-1">{totalBottles} <span className="text-xs font-normal text-muted-foreground">jars</span></h4>
                        </div>
                        <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm flex flex-col justify-between">
                          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Total Amount</span>
                          <h4 className="text-2xl font-black text-foreground mt-1">₹{totalBilled.toLocaleString()}</h4>
                        </div>
                        <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm flex flex-col justify-between">
                          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Total Paid</span>
                          <h4 className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">₹{totalPaid.toLocaleString()}</h4>
                        </div>
                        <div className={`bg-card border border-border/80 rounded-2xl p-4 shadow-sm flex flex-col justify-between ${
                          outstandingBalance > 0 ? 'bg-rose-500/5 border-rose-500/20' : 'bg-emerald-500/5 border-emerald-500/20'
                        }`}>
                          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Outstanding</span>
                          <h4 className={`text-2xl font-black mt-1 ${
                            outstandingBalance > 0 ? 'text-rose-500' : 'text-emerald-600 dark:text-emerald-400'
                          }`}>₹{outstandingBalance.toLocaleString()}</h4>
                        </div>
                      </div>

                      {/* Quick Add Entry Form */}
                      <div className="bg-card border border-border/80 rounded-2xl p-5 shadow-sm space-y-4">
                        <div className="flex justify-between items-center border-b border-border/60 pb-3">
                          <h4 className="font-bold text-foreground text-sm flex items-center gap-1.5">
                            <Plus className="w-4 h-4 text-primary" />
                            <span>Quick Record Log</span>
                          </h4>
                          
                          {/* Toggle Switch */}
                          <div className="flex bg-secondary p-0.5 rounded-lg text-xs font-medium">
                            <button
                              type="button"
                              onClick={() => {
                                setEntryType('delivery');
                                setEntryError(null);
                              }}
                              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                                entryType === 'delivery' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                              }`}
                            >
                              Delivery
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEntryType('payment');
                                setEntryError(null);
                              }}
                              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                                entryType === 'payment' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                              }`}
                            >
                              Payment
                            </button>
                          </div>
                        </div>

                        {entryError && (
                          <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-semibold">
                            {entryError}
                          </div>
                        )}

                        <form onSubmit={handleCreateDrawerEntry} className="space-y-3.5">
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-muted-foreground uppercase">Date</label>
                              <input
                                type="date"
                                required
                                value={entryDate}
                                onChange={(e) => setEntryDate(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-border bg-input text-foreground text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                              />
                            </div>
                            
                            {entryType === 'delivery' ? (
                              <div className="space-y-1">
                                <label className="text-[10px] font-bold text-muted-foreground uppercase">Jars Qty</label>
                                <input
                                  type="number"
                                  required
                                  min="1"
                                  placeholder="e.g. 40"
                                  value={entryQty}
                                  onChange={(e) => setEntryQty(e.target.value === '' ? '' : Number(e.target.value))}
                                  className="w-full px-3 py-2 rounded-xl border border-border bg-input text-foreground text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                                />
                              </div>
                            ) : (
                              <div className="space-y-1">
                                <label className="text-[10px] font-bold text-muted-foreground uppercase">Amount (₹)</label>
                                <input
                                  type="number"
                                  required
                                  min="1"
                                  placeholder="e.g. 1200"
                                  value={entryAmt}
                                  onChange={(e) => setEntryAmt(e.target.value === '' ? '' : Number(e.target.value))}
                                  className="w-full px-3 py-2 rounded-xl border border-border bg-input text-foreground text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                                />
                              </div>
                            )}
                          </div>

                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-muted-foreground uppercase">Notes (Optional)</label>
                            <input
                              type="text"
                              placeholder={entryType === 'delivery' ? 'Morning shift, helper name...' : 'Cash, UPI, GPay...'}
                              value={entryNotes}
                              onChange={(e) => setEntryNotes(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl border border-border bg-input text-foreground text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                            />
                          </div>

                          <button
                            type="submit"
                            disabled={isAddingEntry}
                            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-primary text-primary-foreground font-semibold hover:shadow-md text-xs disabled:opacity-50 transition-all cursor-pointer font-bold"
                          >
                            {isAddingEntry && <span className="w-3.5 h-3.5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin"></span>}
                            <span>Record {entryType === 'delivery' ? 'Delivery' : 'Payment'}</span>
                          </button>
                        </form>
                      </div>
                    </div>

                    {/* Right Panel: Scrollable Ledger grouped by Month (col-span-3) */}
                    <div className="lg:col-span-3 flex flex-col space-y-4">
                      <div className="flex justify-between items-center border-b border-border/60 pb-2">
                        <h4 className="font-bold text-foreground text-sm flex items-center gap-1.5">
                          <History className="w-4 h-4 text-muted-foreground" />
                          <span>Ledger Transaction History</span>
                        </h4>
                        <span className="text-[10px] font-bold text-muted-foreground bg-secondary px-2.5 py-1 rounded-full">
                          {ledgerItems.length} transactions
                        </span>
                      </div>

                      {ledgerItems.length === 0 ? (
                        <div className="flex flex-col items-center justify-center p-12 bg-card rounded-2xl border border-border/60 text-center min-h-[250px]">
                          <Clock className="w-10 h-10 text-muted-foreground/30 mb-2.5" />
                          <h5 className="font-bold text-foreground text-sm">No Ledger History</h5>
                          <p className="text-xs text-muted-foreground max-w-xs mt-1 leading-relaxed">
                            No deliveries or payments have been logged for this customer yet. Use the form on the left to add one.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-6 overflow-y-auto max-h-[500px] pr-1.5">
                          {uniqueMonths.map(month => (
                            <div key={month} className="space-y-2.5">
                              <h5 className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground border-b border-border/40 pb-1.5 sticky top-0 bg-card py-1 z-10">
                                {month}
                              </h5>
                              <div className="space-y-2">
                                {groupedLedger[month].map(item => (
                                  <div
                                    key={item.id}
                                    className={`p-3 rounded-xl border border-border/60 bg-card shadow-sm flex items-center justify-between transition-all hover:border-primary/20 ${
                                      item.type === 'payment' ? 'border-l-4 border-l-emerald-500' : 'border-l-4 border-l-primary'
                                    }`}
                                  >
                                    <div className="space-y-1 min-w-0 pr-3">
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <span className={`text-xs font-bold ${
                                          item.type === 'payment' ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground'
                                        }`}>
                                          {item.type === 'delivery' ? `Delivered ${item.quantity} Jars` : `Payment Received`}
                                        </span>
                                        <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                                          {item.date}
                                        </span>
                                      </div>
                                      
                                      {item.type === 'delivery' && (
                                        <p className="text-[10px] text-muted-foreground">
                                          Rate: ₹{detailsCustomer.bottleRate} / Jar • Value: ₹{(item.quantity! * detailsCustomer.bottleRate).toLocaleString()}
                                        </p>
                                      )}
                                      
                                      {item.type === 'payment' && (
                                        <p className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 font-mono">
                                          Amount: ₹{item.amount?.toLocaleString()}
                                        </p>
                                      )}

                                      {item.notes && (
                                        <p className="text-[10px] text-muted-foreground italic truncate max-w-sm md:max-w-md">
                                          “{item.notes}”
                                        </p>
                                      )}
                                    </div>

                                    <button
                                      onClick={() => handleDeleteDrawerEntry(item.id, item.type)}
                                      className="p-1.5 rounded-lg border border-border hover:bg-rose-50 hover:text-rose-500 text-muted-foreground/70 transition-colors shrink-0 cursor-pointer"
                                      title={`Delete ${item.type === 'delivery' ? 'delivery' : 'payment'}`}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Drawer Actions Footer */}
              <div className="p-6 border-t border-border/80 bg-secondary/30 flex gap-3">
                <button
                  onClick={() => {
                    handleOpenEdit(detailsCustomer);
                    setDetailsCustomer(null);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:shadow-lg hover:shadow-primary/10 text-xs transition-all text-center cursor-pointer"
                >
                  Edit Customer Profile
                </button>
                <button
                  onClick={() => setDetailsCustomer(null)}
                  className="px-4 py-2.5 rounded-xl border border-border text-muted-foreground hover:bg-secondary text-xs font-semibold transition-colors cursor-pointer"
                >
                  Close Drawer
                </button>
              </div>

            </div>
          </div>
        );
      })()}

      {/* Print Ledger Custom Date Range Dialog */}
      {isPrintOpen && detailsCustomer && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm no-print">
          <div className="w-full max-w-md bg-card rounded-2xl border border-border shadow-2xl p-6 relative animate-zoomIn">
            <button
              onClick={() => setIsPrintOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold text-foreground mb-1.5">Print Account Ledger</h3>
            <p className="text-xs text-muted-foreground mb-4 font-normal">Choose a range to print the statement for <strong>{detailsCustomer.name}</strong></p>

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Select Range</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => setPrintRange('current_month')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      printRange === 'current_month' 
                        ? 'border-primary bg-primary/10 text-primary' 
                        : 'border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground'
                    }`}
                  >
                    Current Month
                  </button>
                  <button
                    onClick={() => setPrintRange('all')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      printRange === 'all' 
                        ? 'border-primary bg-primary/10 text-primary' 
                        : 'border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground'
                    }`}
                  >
                    All Entries
                  </button>
                  <button
                    onClick={() => setPrintRange('custom')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      printRange === 'custom' 
                        ? 'border-primary bg-primary/10 text-primary' 
                        : 'border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground'
                    }`}
                  >
                    Custom Range
                  </button>
                </div>
              </div>

              {printRange === 'custom' && (
                <div className="grid grid-cols-2 gap-3 animate-fadeIn">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase">Start Date</label>
                    <input
                      type="date"
                      value={printStartDate}
                      onChange={(e) => setPrintStartDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-border bg-input text-foreground text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase">End Date</label>
                    <input
                      type="date"
                      value={printEndDate}
                      onChange={(e) => setPrintEndDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-border bg-input text-foreground text-xs focus:outline-none focus:ring-1 focus:ring-primary"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2 pt-2">
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Select Statement Format</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setStatementType('full_history')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      statementType === 'full_history' 
                        ? 'border-primary bg-primary/10 text-primary' 
                        : 'border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground'
                    }`}
                  >
                    📋 Full Itemized History
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatementType('summary')}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      statementType === 'summary' 
                        ? 'border-primary bg-primary/10 text-primary' 
                        : 'border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground'
                    }`}
                  >
                    📊 Summary Totals Only
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 justify-end pt-4 border-t border-border/80 mt-6 font-semibold">
                <button
                  type="button"
                  onClick={() => setIsPrintOpen(false)}
                  className="px-3.5 py-2.5 rounded-xl border border-border text-muted-foreground hover:bg-secondary text-xs cursor-pointer font-bold"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleWhatsAppTextShare}
                  className="px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md shadow-emerald-600/20 text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                  title="Send Summary Text directly to customer WhatsApp"
                >
                  <WhatsAppIcon className="w-4 h-4" />
                  <span>WhatsApp Text</span>
                </button>

                <button
                  type="button"
                  onClick={handleWhatsAppPDFShare}
                  className="px-3.5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold shadow-md shadow-teal-600/20 text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                  title="Share PDF file on WhatsApp"
                >
                  <FileText className="w-4 h-4" />
                  <span>Share PDF</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsPrintOpen(false);
                    setTimeout(() => {
                      window.print();
                    }, 100);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold shadow-md shadow-primary/10 hover:shadow-primary/20 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Now</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      </div>

      <PrintableLedger
        detailsCustomer={detailsCustomer}
        customerEntries={customerEntries}
        customerPayments={customerPayments}
        plantName={plantName}
        printRange={printRange}
        statementType={statementType}
        printStartDate={printStartDate}
        printEndDate={printEndDate}
      />
    </>
  );
};

// ==========================================
// PRINT ONLY WRAPPER OUTSIDE MAIN LAYOUT
// ==========================================
export const PrintableLedger: React.FC<{
  detailsCustomer: Customer | null;
  customerEntries: DailyEntry[];
  customerPayments: Payment[];
  plantName: string;
  printRange: 'all' | 'current_month' | 'custom';
  statementType: 'summary' | 'full_history';
  printStartDate: string;
  printEndDate: string;
}> = ({
  detailsCustomer,
  customerEntries,
  customerPayments,
  plantName,
  printRange,
  statementType,
  printStartDate,
  printEndDate
}) => {
  if (!detailsCustomer) return null;

  interface LedgerItem {
    id: string;
    type: 'delivery' | 'payment';
    quantity?: number;
    amount?: number;
    date: string;
    notes: string;
    createdAt: string;
  }

  const ledgerItems: LedgerItem[] = [
    ...customerEntries.map(e => ({
      id: e.id,
      type: 'delivery' as const,
      quantity: e.quantity,
      date: e.date,
      notes: e.notes,
      createdAt: e.createdAt
    })),
    ...customerPayments.map(p => ({
      id: p.id,
      type: 'payment' as const,
      amount: p.amount,
      date: p.date,
      notes: p.notes,
      createdAt: p.createdAt
    }))
  ];

  const getFilteredPrintItems = () => {
    let filtered = [...ledgerItems];
    
    if (printRange === 'current_month') {
      const today = new Date();
      const currentYear = today.getFullYear();
      const currentMonth = (today.getMonth() + 1).toString().padStart(2, '0');
      const prefix = `${currentYear}-${currentMonth}`;
      filtered = filtered.filter(item => item.date.startsWith(prefix));
    } else if (printRange === 'custom') {
      filtered = filtered.filter(item => item.date >= printStartDate && item.date <= printEndDate);
    }
    
    // Sort chronological ascending (oldest to newest) for statement printout
    return filtered.sort((a, b) => {
      const dDiff = new Date(a.date).getTime() - new Date(b.date).getTime();
      if (dDiff !== 0) return dDiff;
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });
  };

  const printItems = getFilteredPrintItems();
  const totalJarsSupplied = printItems.filter(i => i.type === 'delivery').reduce((s, i) => s + (i.quantity || 0), 0);
  const totalValueBilled = totalJarsSupplied * detailsCustomer.bottleRate;
  const totalPaymentsReceived = printItems.filter(i => i.type === 'payment').reduce((s, i) => s + (i.amount || 0), 0);
  const netBalanceOutstanding = totalValueBilled - totalPaymentsReceived;

  return (
    <div className="hidden print-only flex-col text-slate-800 bg-white p-6 w-full font-sans">
      
      {/* Header */}
      <div className="text-center border-b-2 border-slate-800 pb-4 mb-6">
        <h1 className="text-2xl font-bold uppercase tracking-wide text-slate-900">{plantName}</h1>
        <p className="text-xs text-slate-500 uppercase tracking-wider mt-0.5">Water Distribution Account Ledger Statement</p>
      </div>

      {/* Info Block */}
      <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
        <div className="space-y-1">
          <h2 className="font-bold text-slate-500 text-xs tracking-wider uppercase">Statement To:</h2>
          <p className="font-bold text-base text-slate-900">{detailsCustomer.name}</p>
          {detailsCustomer.mobile && <p className="text-xs text-slate-700">Phone: {detailsCustomer.mobile}</p>}
          {detailsCustomer.address && <p className="text-xs text-slate-700 leading-snug">Address: {detailsCustomer.address}</p>}
        </div>
        <div className="text-right space-y-1">
          <h2 className="font-bold text-slate-500 text-xs tracking-wider uppercase">Statement Period:</h2>
          <p className="text-xs font-bold text-slate-900">
            {printRange === 'all' && 'All-Time Ledger'}
            {printRange === 'current_month' && `Current Month (${new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' })})`}
            {printRange === 'custom' && `Custom Range: ${printStartDate} to ${printEndDate}`}
          </p>
          <p className="text-[10px] text-slate-500 mt-2">Statement Generated On: {new Date().toLocaleString()}</p>
        </div>
      </div>

      {/* Aggregate Stats */}
      <div className="grid grid-cols-4 gap-2 mb-6 border border-slate-300 rounded-lg p-3 bg-slate-50/50">
        <div className="text-center">
          <span className="text-[10px] font-bold text-slate-500 uppercase">Jars Supplied</span>
          <p className="text-lg font-bold mt-0.5 text-slate-900">{totalJarsSupplied}</p>
        </div>
        <div className="text-center border-l border-slate-300">
          <span className="text-[10px] font-bold text-slate-500 uppercase">Billing Rate</span>
          <p className="text-lg font-bold mt-0.5 text-slate-900">₹{detailsCustomer.bottleRate}</p>
        </div>
        <div className="text-center border-l border-slate-300">
          <span className="text-[10px] font-bold text-slate-500 uppercase">Total Value Billed</span>
          <p className="text-lg font-bold mt-0.5 text-slate-900">₹{totalValueBilled.toLocaleString()}</p>
        </div>
        <div className="text-center border-l border-slate-300">
          <span className="text-[10px] font-bold text-slate-500 uppercase">Total Paid</span>
          <p className="text-lg font-bold mt-0.5 text-slate-900">₹{totalPaymentsReceived.toLocaleString()}</p>
        </div>
      </div>

      {statementType === 'full_history' ? (
        /* Ledger Table */
        <div className="border border-slate-300 rounded-lg overflow-hidden">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-slate-700 uppercase tracking-wider text-[10px]">
                <th className="px-3 py-2.5 font-bold">Date</th>
                <th className="px-3 py-2.5 font-bold">Description</th>
                <th className="px-3 py-2.5 text-center font-bold">Jars Count</th>
                <th className="px-3 py-2.5 text-right font-bold">Debit (Billed)</th>
                <th className="px-3 py-2.5 text-right font-bold">Credit (Paid)</th>
                <th className="px-3 py-2.5 text-right font-bold">Running Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {(() => {
                let runningBal = 0;
                
                if (printItems.length === 0) {
                  return (
                    <tr>
                      <td colSpan={6} className="px-3 py-6 text-center text-slate-500 italic">
                        No distribution or payment logs found during this range.
                      </td>
                    </tr>
                  );
                }

                return printItems.map((item) => {
                  let debit = 0;
                  let credit = 0;
                  let desc = '';
                  
                  if (item.type === 'delivery') {
                    debit = (item.quantity || 0) * detailsCustomer.bottleRate;
                    runningBal += debit;
                    desc = `Water delivery${item.notes ? ` (${item.notes})` : ''}`;
                  } else {
                    credit = item.amount || 0;
                    runningBal -= credit;
                    desc = `Payment received${item.notes ? ` (${item.notes})` : ''}`;
                  }

                  return (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 whitespace-nowrap">{item.date}</td>
                      <td className="px-3 py-2.5">{desc}</td>
                      <td className="px-3 py-2.5 text-center">
                        {item.type === 'delivery' ? `${item.quantity} jars` : '-'}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-800">
                        {debit > 0 ? `₹${debit.toLocaleString()}` : '-'}
                      </td>
                      <td className="px-3 py-2.5 text-right text-emerald-800 font-semibold">
                        {credit > 0 ? `₹${credit.toLocaleString()}` : '-'}
                      </td>
                      <td className={`px-3 py-2.5 text-right font-bold text-slate-800`}>
                        ₹{runningBal.toLocaleString()}
                      </td>
                    </tr>
                  );
                });
              })()}
            </tbody>
          </table>
        </div>
      ) : (
        /* Summary Box */
        <div className="border border-slate-300 rounded-lg p-5 bg-slate-50 text-xs space-y-2">
          <h3 className="font-bold text-slate-800 text-sm">Account Overview Summary</h3>
          <p className="text-slate-600">• Total Water Jars Delivered: <strong>{totalJarsSupplied} Jars</strong></p>
          <p className="text-slate-600">• Standard Rate Per Jar: <strong>₹{detailsCustomer.bottleRate}</strong></p>
          <p className="text-slate-600">• Total Amount Billed: <strong>₹{totalValueBilled.toLocaleString()}</strong></p>
          <p className="text-slate-600">• Total Payments Received: <strong className="text-emerald-700">₹{totalPaymentsReceived.toLocaleString()}</strong></p>
          <p className="text-slate-600">• Net Outstanding Balance Due: <strong className="text-rose-700">₹{netBalanceOutstanding.toLocaleString()}</strong></p>
        </div>
      )}

      {/* Aggregate Balance Statement Box */}
      <div className="flex justify-end mt-5">
        <div className="w-1/2 border border-slate-300 rounded-lg p-3 bg-slate-50 text-xs space-y-1.5">
          <div className="flex justify-between">
            <span className="text-slate-500 font-semibold">Total Debit (Billed):</span>
            <span className="font-bold text-slate-900">₹{totalValueBilled.toLocaleString()}</span>
          </div>
          <div className="flex justify-between border-b border-slate-200 pb-1.5">
            <span className="text-slate-500 font-semibold">Total Credit (Paid):</span>
            <span className="font-bold text-emerald-800">₹{totalPaymentsReceived.toLocaleString()}</span>
          </div>
          <div className="flex justify-between font-bold text-sm text-slate-900 pt-0.5">
            <span>Outstanding Balance Due:</span>
            <span>₹{netBalanceOutstanding.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Signatures */}
      <div className="mt-16 pt-8 border-t border-dashed border-slate-300 grid grid-cols-2 gap-4 text-xs font-semibold text-center text-slate-500">
        <div>
          <p className="border-t border-slate-300 w-48 mx-auto mt-10 pt-2 text-slate-700">Water Plant Representative</p>
        </div>
        <div>
          <p className="border-t border-slate-300 w-48 mx-auto mt-10 pt-2 text-slate-700">Customer Signature</p>
        </div>
      </div>

    </div>
  );
};

export default CustomersPage;
