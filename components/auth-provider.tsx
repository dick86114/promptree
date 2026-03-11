"use client";

import { createContext, useContext, ReactNode } from "react";

interface AuthContextType {
  isLoggedIn: boolean;
}

const AuthContext = createContext<AuthContextType>({
  isLoggedIn: false,
});

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({
  children,
  isLoggedIn,
}: {
  children: ReactNode;
  isLoggedIn: boolean;
}) {
  return (
    <AuthContext.Provider value={{ isLoggedIn }}>
      {children}
    </AuthContext.Provider>
  );
}
