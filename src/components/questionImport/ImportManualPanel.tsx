import React from 'react';

/** Manual single-question entry tab panel shell. */
export const ImportManualPanel: React.FC<{
  readonly children: React.ReactNode;
  readonly onSubmit: (e: React.FormEvent) => void;
}> = ({ children, onSubmit }) => (
  <form
    onSubmit={onSubmit}
    className="space-y-4 text-xs"
    role="tabpanel"
    id="import-tab-manual"
    aria-labelledby="import-tab-manual-trigger"
  >
    {children}
  </form>
);
