import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';

// Base API URL
export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

// Axios Instance Config
export const api = axios.create({
  baseURL: API_BASE_URL,
});

interface UserProfile {
  id: string;
  username: string;
  role: 'analyst' | 'admin';
  organization_id: string;
  organization_name: string;
}

interface AuthContextType {
  token: string | null;
  user: UserProfile | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  loading: boolean;
  error: string | null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Zero-dependency JWT Decoding Helper
function decodeTokenPayload(token: string): any {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch (e) {
    return null;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Attempt local storage token restore
    const savedToken = localStorage.getItem('esg_auth_token');
    if (savedToken) {
      const payload = decodeTokenPayload(savedToken);
      const isExpired = payload && payload.exp * 1000 < Date.now();
      
      if (payload && !isExpired) {
        setToken(savedToken);
        setUser({
          id: payload.user_id,
          username: payload.username,
          role: payload.role,
          organization_id: payload.organization_id,
          organization_name: payload.organization_name,
        });
        // Configure Axios authorization header
        api.defaults.headers.common['Authorization'] = `Bearer ${savedToken}`;
      } else {
        localStorage.removeItem('esg_auth_token');
      }
    }
    setLoading(false);
  }, []);

  const login = async (username: string, password: string) => {
    setError(null);
    try {
      const response = await axios.post(`${API_BASE_URL}/api/auth/login/`, {
        username,
        password,
      });
      const { access } = response.data;
      
      const payload = decodeTokenPayload(access);
      if (payload) {
        localStorage.setItem('esg_auth_token', access);
        setToken(access);
        setUser({
          id: payload.user_id,
          username: payload.username,
          role: payload.role,
          organization_id: payload.organization_id,
          organization_name: payload.organization_name,
        });
        api.defaults.headers.common['Authorization'] = `Bearer ${access}`;
      } else {
        throw new Error("Invalid JWT token received from server.");
      }
    } catch (err: any) {
      console.error(err);
      const errMsg = err.response?.data?.detail || err.response?.data?.error || 'Authentication failed. Please verify credentials.';
      setError(errMsg);
      throw new Error(errMsg);
    }
  };

  const logout = () => {
    localStorage.removeItem('esg_auth_token');
    setToken(null);
    setUser(null);
    delete api.defaults.headers.common['Authorization'];
  };

  return (
    <AuthContext.Provider value={{ token, user, login, logout, loading, error }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
