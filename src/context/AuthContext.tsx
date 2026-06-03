import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from "react";

import type { User } from "../types/auth.types";

interface AuthContextType {
  user: User | null;

  setUser: (
    user: User | null
  ) => void;

  token: string | null;

  setToken: (
    token: string | null
  ) => void;
}

const AuthContext =
  createContext<AuthContextType | null>(
    null
  );

interface Props {
  children: ReactNode;
}

export const AuthProvider = ({
  children,
}: Props) => {

  const storedUser =
  localStorage.getItem("user");

const storedToken =
  localStorage.getItem(
    "accessToken"
  );

const [user, setUser] =
  useState<User | null>(
    storedUser
      ? JSON.parse(storedUser)
      : null
  );

const [token, setToken] =
  useState<string | null>(
    storedToken || null
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        token,
        setToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {

  const context =
    useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used within AuthProvider"
    );
  }

  return context;
};