import React from 'react';

/** Batch import tab panel shell (AI template + paste parse + preview). */
export const ImportBatchPanel: React.FC<{
  readonly children: React.ReactNode;
}> = ({ children }) => (
  <div
    className="space-y-5"
    role="tabpanel"
    id="import-tab-batch"
    aria-labelledby="import-tab-batch-trigger"
  >
    {children}
  </div>
);
