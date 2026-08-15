import React from 'react';
import { useLocation } from 'react-router-dom';
import { Menu, Sun, Moon, Database, HelpCircle, User } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { isFirebaseConfigured } from '../../firebase/config';

interface HeaderProps {
  onMenuToggle: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onMenuToggle }) => {
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const location = useLocation();

  const getPageTitle = (pathname: string) => {
    switch (pathname) {
      case '/':
      case '/dashboard':
        return 'Dashboard';
      case '/customers':
        return 'Customer Database';
      case '/entries':
        return 'Daily Water Entries';
      case '/daily-summary':
        return 'Daily Notebook Register';
      case '/payments':
        return 'Payment Ledger';
      case '/register':
        return 'Monthly Register Book';
      case '/summary':
        return 'Month-End Summary';
      case '/reports':
        return 'Reports & Analytics';
      case '/settings':
        return 'Configuration Settings';
      default:
        return 'Water Plant Manager';
    }
  };

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between h-16 px-6 glass border-b border-border/80 no-print">
      {/* Left side: Hamburger (mobile) + Page Title */}
      <div className="flex items-center gap-4">
        <button 
          onClick={onMenuToggle}
          className="p-2 -ml-2 rounded-xl lg:hidden text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
          aria-label="Open sidebar"
        >
          <Menu className="w-5 h-5" />
        </button>
        
        <h1 className="text-xl font-bold tracking-tight text-foreground select-none">
          {getPageTitle(location.pathname)}
        </h1>
      </div>

      {/* Right side: Database Status + Theme Toggle + Profile info */}
      <div className="flex items-center gap-3">
        {/* Database Status Tag */}
        {isFirebaseConfigured ? (
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
            <Database className="w-3.5 h-3.5" />
            <span>Cloud Firestore</span>
          </div>
        ) : (
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/25">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Demo Mode (Local DB)</span>
          </div>
        )}

        {/* Theme Toggle Button */}
        <button 
          onClick={toggleTheme}
          className="p-2 rounded-xl text-muted-foreground hover:bg-secondary hover:text-foreground transition-all duration-200"
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {theme === 'dark' ? (
            <Sun className="w-5 h-5 text-amber-400" />
          ) : (
            <Moon className="w-5 h-5 text-slate-600" />
          )}
        </button>

        {/* User Card */}
        <div className="flex items-center gap-2 pl-2 border-l border-border/80">
          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary">
            <User className="w-4 h-4" />
          </div>
          <div className="hidden md:flex flex-col text-left">
            <span className="text-xs font-medium leading-none text-foreground">
              Ayush
            </span>
            <span className="text-[10px] text-muted-foreground mt-0.5">
              {user?.email}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
export default Header;
