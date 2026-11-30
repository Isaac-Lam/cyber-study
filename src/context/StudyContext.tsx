import React, { createContext, useContext, useState } from 'react';
import { useStudyStore } from '../hooks/useStudyStore';
import { useTheme } from '../hooks/useTheme';

type StudyStoreReturn = ReturnType<typeof useStudyStore>;
type ThemeReturn = ReturnType<typeof useTheme>;

export interface StudyContextValue extends StudyStoreReturn, ThemeReturn {
  readonly isParentModalOpen: boolean;
  readonly openParentModal: () => void;
  readonly closeParentModal: () => void;
  readonly isAccountModalOpen: boolean;
  readonly openAccountModal: () => void;
  readonly closeAccountModal: () => void;
  readonly isImportModalOpen: boolean;
  readonly openImportModal: () => void;
  readonly closeImportModal: () => void;
}

const StudyContext = createContext<StudyContextValue | null>(null);

export interface StudyProviderProps {
  readonly children: React.ReactNode;
}

export const StudyProvider: React.FC<StudyProviderProps> = ({ children }) => {
  const store = useStudyStore();
  const themeState = useTheme();
  const [isParentModalOpen, setParentModalOpen] = useState(false);
  const [isAccountModalOpen, setAccountModalOpen] = useState(false);
  const [isImportModalOpen, setImportModalOpen] = useState(false);

  const value: StudyContextValue = {
    ...store,
    ...themeState,
    isParentModalOpen,
    openParentModal: () => setParentModalOpen(true),
    closeParentModal: () => setParentModalOpen(false),
    isAccountModalOpen,
    openAccountModal: () => setAccountModalOpen(true),
    closeAccountModal: () => setAccountModalOpen(false),
    isImportModalOpen,
    openImportModal: () => setImportModalOpen(true),
    closeImportModal: () => setImportModalOpen(false),
  };

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
};

export function useStudy(): StudyContextValue {
  const ctx = useContext(StudyContext);
  if (!ctx) {
    throw new Error('useStudy must be used within StudyProvider');
  }
  return ctx;
}
