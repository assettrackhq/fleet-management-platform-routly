import { useState } from 'react';

/** Which row is open and on which tab; opening another row returns to Home. */
export function useRecordSelection() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState('home');
  const select = (id: string | null) => {
    setSelectedId(id);
    setTab('home');
  };
  return { selectedId, select, tab, setTab };
}

export type RecordSelection = ReturnType<typeof useRecordSelection>;
