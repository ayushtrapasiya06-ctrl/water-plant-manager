import React, { useState, useEffect } from 'react';
import dbService from '../../services/db';
import type { Customer } from '../../types';
import { 
  Search, Edit2, Trash2, CheckCircle2, XCircle, 
  MapPin, Phone, FileText, ArrowRight, UserPlus, X
} from 'lucide-react';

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

  // Form Fields
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [address, setAddress] = useState('');
  const [bottleRate, setBottleRate] = useState<number>(30);
  const [notes, setNotes] = useState('');
  const [active, setActive] = useState(true);

  useEffect(() => {
    loadCustomers();
  }, []);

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

  // Filters and search logic
  const filteredCustomers = customers.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          c.mobile.includes(searchQuery) ||
                          c.address.toLowerCase().includes(searchQuery.toLowerCase());
    
    if (statusFilter === 'active') return matchesSearch && c.active;
    if (statusFilter === 'inactive') return matchesSearch && !c.active;
    return matchesSearch;
  });

  return (
    <div className="space-y-6">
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
              className={`p-6 rounded-2xl bg-card border shadow-sm flex flex-col justify-between transition-all duration-200 hover:shadow-md hover:border-primary/20 group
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
                    onClick={() => toggleActiveStatusDirectly(customer)}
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
                  onClick={() => setDetailsCustomer(customer)}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-secondary text-muted-foreground hover:text-foreground text-xs font-semibold transition-colors"
                >
                  <span>Quick View</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                
                <button
                  onClick={() => handleOpenEdit(customer)}
                  className="p-2 rounded-xl border border-border hover:bg-secondary hover:text-primary text-muted-foreground transition-colors"
                  title="Edit Customer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={() => handleDelete(customer)}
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
                    placeholder="e.g. 30"
                    value={bottleRate}
                    onChange={(e) => setBottleRate(Number(e.target.value))}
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
      {detailsCustomer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm animate-fadeIn">
          <div 
            className="absolute inset-0" 
            onClick={() => setDetailsCustomer(null)}
          />
          <div className="w-full max-w-md bg-card border-l border-border h-full z-10 shadow-2xl flex flex-col justify-between animate-slideLeft">
            
            {/* Drawer Header */}
            <div>
              <div className="flex items-center justify-between p-6 border-b border-border/80">
                <h3 className="text-lg font-bold text-foreground">Customer Profile Details</h3>
                <button
                  onClick={() => setDetailsCustomer(null)}
                  className="p-1 rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Drawer Content */}
              <div className="p-6 space-y-6 overflow-y-auto">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h4 className="text-xl font-bold text-foreground leading-tight">
                      {detailsCustomer.name}
                    </h4>
                    <span className={`inline-block w-2.5 h-2.5 rounded-full ${detailsCustomer.active ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
                  </div>
                  <p className="text-xs text-muted-foreground">ID: {detailsCustomer.id}</p>
                </div>

                <div className="space-y-4">
                  {detailsCustomer.mobile && (
                    <div className="flex items-start gap-3">
                      <Phone className="w-4 h-4 text-muted-foreground mt-0.5" />
                      <div>
                        <p className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground leading-none">Phone Contact</p>
                        <p className="text-sm font-semibold text-foreground mt-1">{detailsCustomer.mobile}</p>
                      </div>
                    </div>
                  )}

                  {detailsCustomer.address && (
                    <div className="flex items-start gap-3">
                      <MapPin className="w-4 h-4 text-muted-foreground mt-0.5" />
                      <div>
                        <p className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground leading-none">Delivery Location</p>
                        <p className="text-sm font-semibold text-foreground mt-1">{detailsCustomer.address}</p>
                      </div>
                    </div>
                  )}

                  <div className="flex items-start gap-3">
                    <div className="flex items-center justify-center w-5 h-5 rounded bg-primary/10 text-primary text-xs font-bold">
                      ₹
                    </div>
                    <div>
                      <p className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground leading-none">Standard Bottle Price</p>
                      <p className="text-sm font-semibold text-foreground mt-1">₹{detailsCustomer.bottleRate} per bottle</p>
                    </div>
                  </div>

                  {detailsCustomer.notes && (
                    <div className="flex items-start gap-3">
                      <FileText className="w-4 h-4 text-muted-foreground mt-0.5" />
                      <div>
                        <p className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground leading-none">Internal Notes</p>
                        <p className="text-sm text-foreground mt-1 bg-secondary/50 p-2.5 rounded-lg border border-border/40 whitespace-pre-wrap">{detailsCustomer.notes}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Drawer Actions Footer */}
            <div className="p-6 border-t border-border/80 bg-secondary/30 flex gap-3">
              <button
                onClick={() => {
                  handleOpenEdit(detailsCustomer);
                  setDetailsCustomer(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold hover:shadow-lg hover:shadow-primary/10 text-xs transition-all text-center"
              >
                Edit Details
              </button>
              <button
                onClick={() => setDetailsCustomer(null)}
                className="px-4 py-2.5 rounded-xl border border-border text-muted-foreground hover:bg-secondary text-xs font-semibold transition-colors"
              >
                Close Drawer
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
export default CustomersPage;
