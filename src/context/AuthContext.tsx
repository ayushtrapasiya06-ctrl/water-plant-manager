import React, { createContext, useContext, useState, useEffect } from 'react';
import type { UserSession } from '../types';

interface AuthContextType {
  user: UserSession | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => boolean;
  logout: () => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check if session exists in localStorage
    const savedSession = localStorage.getItem('wpm_session');
    if (savedSession) {
      try {
        const parsed = JSON.parse(savedSession) as UserSession;
        setUser(parsed);
      } catch (e) {
        console.error('Failed to parse user session', e);
        localStorage.removeItem('wpm_session');
      }
    }
    setIsLoading(false);
  }, []);

  const login = (email: string, password: string): boolean => {
    // Trim and compare details
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (cleanEmail === 'ayush@gmail.com' && cleanPassword === '0006') {
      const session: UserSession = {
        email: cleanEmail,
        loggedInAt: new Date().toISOString()
      };
      localStorage.setItem('wpm_session', JSON.stringify(session));
      setUser(session);
      return true;
    }
    return false;
  };

  const logout = () => {
    localStorage.removeItem('wpm_session');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, login, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
