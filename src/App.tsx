import React, { Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { StudyProvider, useStudy } from './context/StudyContext';
import { TopNavBar } from './components/TopNavBar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { ParentModeModal } from './components/ParentModeModal';
import { AccountModal } from './components/AccountModal';
import { AuthGatePage } from './components/AuthGatePage';
import { QuestionImportModal } from './components/QuestionImportModal';
import { ToastNotice } from './components/ToastNotice';
import { GeneratorPage } from './pages/GeneratorPage';

const CustomPracticePage = React.lazy(() => import('./pages/CustomPracticePage'));
const QuizPage = React.lazy(() => import('./pages/QuizPage'));
const RecordsPage = React.lazy(() => import('./pages/RecordsPage'));
const MistakesPage = React.lazy(() => import('./pages/MistakesPage'));
const AdminPage = React.lazy(() => import('./pages/AdminPage'));

export interface RouteFallbackProps {
  readonly label?: string;
}

const RouteFallback: React.FC<RouteFallbackProps> = ({
  label = '正在翻开练习册页面...',
}) => (
  <div className="stationery-sheet p-8 flex items-center justify-center gap-3 text-sm text-on-surface-variant dark:text-dark-on-surface-variant">
    <BookOpen className="h-4 w-4 text-primary dark:text-dark-primary" strokeWidth={1.5} />
    <span className="font-mono text-xs">{label}</span>
  </div>
);

export interface AppShellProps {
  readonly className?: string;
}

const AppShell: React.FC<AppShellProps> = ({ className = '' }) => {
  const location = useLocation();
  const isQuizRoute = location.pathname === '/quiz';
  const {
    currentAccount,
    customQuestions,
    authToken,
    authChecked,
    pinUnlocked,
    backendOnline,
    isParentModalOpen,
    openParentModal,
    closeParentModal,
    isAccountModalOpen,
    closeAccountModal,
    isImportModalOpen,
    closeImportModal,
    updateParentSettings,
    verifyAndUnlockPin,
    updateChildProfile,
    loginWithPassword,
    registerWithPassword,
    refreshCustomQuestions,
    logoutAccount,
    exportAccountData,
    deleteOwnAccount,
    importCustomQuestions,
    deleteCustomQuestion,
    clearCustomQuestions,
  } = useStudy();

  if (!authChecked) {
    return (
      <div
        className={`min-h-screen flex items-center justify-center paper-canvas bg-background dark:bg-dark-background text-on-surface dark:text-dark-on-surface ${className}`}
      >
        <RouteFallback label="正在核验家庭登录凭证..." />
      </div>
    );
  }

  if (!authToken || !currentAccount.isAuthenticated) {
    return (
      <>
        <AuthGatePage
          className={className}
          backendOnline={backendOnline}
          onLogin={loginWithPassword}
          onRegisterParent={registerWithPassword}
          onRetryConnection={() => refreshCustomQuestions(null)}
        />
        <ToastNotice />
      </>
    );
  }

  return (
    <div
      className={`min-h-screen flex flex-col paper-canvas bg-background dark:bg-dark-background text-on-surface dark:text-dark-on-surface transition-colors ${className}`}
    >
      <TopNavBar />

      <main
        className={`mx-auto w-full ${
          isQuizRoute ? 'max-w-[1600px]' : 'max-w-[1280px]'
        } flex-1 px-4 md:px-6 pt-5 pb-24 md:pb-12`}
      >
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<GeneratorPage />} />
            <Route path="/custom" element={<CustomPracticePage />} />
            <Route path="/quiz" element={<QuizPage />} />
            <Route path="/records" element={<RecordsPage />} />
            <Route path="/mistakes" element={<MistakesPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>

      <MobileBottomNav />

      <ParentModeModal
        isOpen={isParentModalOpen}
        settings={currentAccount.parentSettings}
        studentName={currentAccount.name}
        pinUnlocked={pinUnlocked}
        onUnlockPin={verifyAndUnlockPin}
        onSave={updateParentSettings}
        onClose={closeParentModal}
      />

      <AccountModal
        isOpen={isAccountModalOpen}
        currentAccount={currentAccount}
        backendOnline={backendOnline}
        onUpdateProfile={updateChildProfile}
        onOpenParentControl={openParentModal}
        onLogoutAccount={logoutAccount}
        onExportData={exportAccountData}
        onDeleteAccount={deleteOwnAccount}
        onClose={closeAccountModal}
      />

      <QuestionImportModal
        isOpen={isImportModalOpen}
        defaultGrade={currentAccount.grade}
        customQuestions={customQuestions}
        onImportQuestions={importCustomQuestions}
        onDeleteCustomQuestion={deleteCustomQuestion}
        onClearCustomQuestions={clearCustomQuestions}
        onClose={closeImportModal}
      />

      <ToastNotice />
    </div>
  );
};

export interface AppProps {
  readonly className?: string;
}

export const App: React.FC<AppProps> = ({ className = '' }) => {
  return (
    <BrowserRouter>
      <StudyProvider>
        <AppShell className={className} />
      </StudyProvider>
    </BrowserRouter>
  );
};

export default App;
