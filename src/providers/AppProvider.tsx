import React, { ReactNode } from "react";
import { ReduxProvider } from "./ReduxProvider";
import { AxiosProvider } from "./AxiosProvider";

interface AppProviderProps {
  children: ReactNode;
}

export const AppProvider: React.FC<AppProviderProps> = ({ children }) => {
  return (
    <ReduxProvider>
      <AxiosProvider>{children}</AxiosProvider>
    </ReduxProvider>
  );
};
