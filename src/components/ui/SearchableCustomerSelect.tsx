import React, { useState, useRef, useEffect } from 'react';
import type { Customer } from '../../types';
import { Check, ChevronsUpDown, Search } from 'lucide-react';

interface SearchableCustomerSelectProps {
  customers: Customer[];
  selectedId: string;
  onChange: (id: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

export const SearchableCustomerSelect: React.FC<SearchableCustomerSelectProps> = ({
  customers,
  selectedId,
  onChange,
  disabled = false,
  placeholder = 'Choose a customer...'
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const selectedCustomer = customers.find(c => c.id === selectedId);

  const filteredCustomers = customers.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    (c.mobile && c.mobile.includes(searchTerm))
  );

  return (
    <div className="relative" ref={containerRef}>
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-between w-full px-4 py-2.5 rounded-xl border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-60 text-left cursor-pointer"
      >
        <span className="truncate">
          {selectedCustomer ? selectedCustomer.name : placeholder}
        </span>
        <ChevronsUpDown className="w-4 h-4 text-muted-foreground shrink-0" />
      </button>

      {/* Dropdown Options */}
      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-popover text-popover-foreground border border-border rounded-xl shadow-xl overflow-hidden animate-fadeIn max-h-72 flex flex-col">
          {/* Search Input field inside dropdown */}
          <div className="flex items-center gap-2 px-3 py-2 border-b border-border/80 bg-secondary/20 shrink-0">
            <Search className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <input
              type="text"
              autoFocus
              placeholder="Search customer by name or phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onClick={(e) => e.stopPropagation()} // Prevent closing dropdown on input click
              className="w-full bg-transparent text-xs text-foreground focus:outline-none"
            />
          </div>

          {/* List items */}
          <div className="overflow-y-auto divide-y divide-border/20 flex-1">
            {filteredCustomers.length === 0 ? (
              <div className="px-4 py-3 text-xs text-muted-foreground text-center">
                No customers found
              </div>
            ) : (
              filteredCustomers.map(c => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onChange(c.id);
                    setIsOpen(false);
                    setSearchTerm('');
                  }}
                  className="flex items-center justify-between w-full px-4 py-2.5 text-left text-xs hover:bg-secondary/60 text-foreground transition-colors"
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="font-semibold">{c.name}</span>
                    {c.mobile && <span className="text-[10px] text-muted-foreground">{c.mobile}</span>}
                  </div>
                  {c.id === selectedId && (
                    <Check className="w-4 h-4 text-primary shrink-0" />
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
export default SearchableCustomerSelect;
