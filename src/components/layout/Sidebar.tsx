import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Users, 
  CalendarDays, 
  ClipboardList, 
  Receipt, 
  BarChart3, 
  Table, 
  Calculator, 
  Settings as SettingsIcon,
  LogOut,
  Droplets,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const { logout } = useAuth();

  const navItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'Customers', path: '/customers', icon: Users },
    { name: 'Daily Entries', path: '/entries', icon: CalendarDays },
    { name: 'Daily Summary', path: '/daily-summary', icon: ClipboardList },
    { name: 'Payments', path: '/payments', icon: Receipt },
    { name: 'Monthly Register', path: '/register', icon: Table },
    { name: 'Month End Summary', path: '/summary', icon: Calculator },
    { name: 'Reports', path: '/reports', icon: BarChart3 },
    { name: 'Settings', path: '/settings', icon: SettingsIcon },
  ];

  const handleLogout = () => {
    if (window.confirm('Are you sure you want to log out?')) {
      logout();
    }
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) => `
    flex items-center gap-3 px-4 py-3 rounded-xl font-medium text-sm transition-all duration-200 group
    ${isActive 
      ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20 scale-[1.02]' 
      : 'text-muted-foreground hover:bg-secondary hover:text-foreground hover:translate-x-1'
    }
  `;

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm lg:hidden transition-opacity duration-300"
          onClick={onClose}
        />
      )}

      {/* Sidebar Panel */}
      <aside 
        className={`
          fixed top-0 bottom-0 left-0 z-50 flex flex-col w-64 bg-card border-r border-border/80 transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:h-screen
          ${isOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        {/* Header Logo */}
        <div className="flex items-center justify-between h-16 px-6 border-b border-border/80">
          <div className="flex items-center gap-2">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10 text-primary animate-pulse">
              <Droplets className="w-5 h-5 fill-current" />
            </div>
            <span className="text-lg font-bold tracking-tight bg-gradient-to-r from-primary to-sky-400 bg-clip-text text-transparent">
              WPM Ledger
            </span>
          </div>
          <button 
            onClick={onClose}
            className="p-1 rounded-lg lg:hidden text-muted-foreground hover:bg-secondary hover:text-foreground"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 px-4 py-6 overflow-y-auto space-y-1">
          {navItems.map((item) => (
            <NavLink 
              key={item.path} 
              to={item.path} 
              onClick={() => {
                // Auto close on mobile click
                if (window.innerWidth < 1024) onClose();
              }}
              className={navLinkClass}
            >
              <item.icon className="w-4 h-4 shrink-0 transition-transform group-hover:scale-110" />
              <span>{item.name}</span>
            </NavLink>
          ))}
        </nav>

        {/* Logout Footer */}
        <div className="p-4 border-t border-border/80">
          <button 
            onClick={handleLogout}
            className="flex items-center gap-3 w-full px-4 py-3 rounded-xl font-medium text-sm text-rose-500 hover:bg-rose-500/10 hover:text-rose-600 transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
};
export default Sidebar;
