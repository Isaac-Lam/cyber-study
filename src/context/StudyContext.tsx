import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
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

  const openParentModal = useCallback(() => setParentModalOpen(true), []);
  const closeParentModal = useCallback(() => setParentModalOpen(false), []);
  const openAccountModal = useCallback(() => setAccountModalOpen(true), []);
  const closeAccountModal = useCallback(() => setAccountModalOpen(false), []);
  const openImportModal = useCallback(() => setImportModalOpen(true), []);
  const closeImportModal = useCallback(() => setImportModalOpen(false), []);

  const value = useMemo<StudyContextValue>(
    () => ({
      ...store,
      ...themeState,
      isParentModalOpen,
      openParentModal,
      closeParentModal,
      isAccountModalOpen,
      openAccountModal,
      closeAccountModal,
      isImportModalOpen,
      openImportModal,
      closeImportModal,
    }),
    [
      store,
      themeState,
      isParentModalOpen,
      openParentModal,
      closeParentModal,
      isAccountModalOpen,
      openAccountModal,
      closeAccountModal,
      isImportModalOpen,
      openImportModal,
      closeImportModal,
    ]
  );

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
};

export function useStudy(): StudyContextValue {
  const ctx = useContext(StudyContext);
  if (!ctx) {
    throw new Error('useStudy must be used within StudyProvider');
  }
  return ctx;
}
