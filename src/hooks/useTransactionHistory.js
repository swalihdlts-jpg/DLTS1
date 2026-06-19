import { useCallback, useEffect, useState } from 'react';

const cloneRows = (rows = []) => rows.map((row) => ({ ...row }));
let historyStackStore = [];
let futureStackStore = [];
const listeners = new Set();

const notify = () => {
  listeners.forEach((listener) => listener({
    historyStack: historyStackStore,
    futureStack: futureStackStore,
  }));
};

export default function useTransactionHistory({ transactions = [], queryClient, toast }) {
  const [state, setState] = useState({
    historyStack: historyStackStore,
    futureStack: futureStackStore,
  });

  useEffect(() => {
    listeners.add(setState);
    return () => listeners.delete(setState);
  }, []);

  const applySnapshot = useCallback((snapshot) => {
    queryClient.setQueryData(['transactions'], cloneRows(snapshot));
  }, [queryClient]);

  const recordSnapshot = useCallback(() => {
    historyStackStore = [...historyStackStore, cloneRows(transactions)].slice(-30);
    futureStackStore = [];
    notify();
  }, [transactions]);

  const undoAction = useCallback(() => {
    if (!historyStackStore.length) return;
    const previous = historyStackStore[historyStackStore.length - 1];
    const current = cloneRows(queryClient.getQueryData(['transactions']) || transactions);
    futureStackStore = [current, ...futureStackStore].slice(0, 30);
    historyStackStore = historyStackStore.slice(0, -1);
    applySnapshot(previous);
    notify();
    toast?.({ title: 'Undo applied', duration: 1800 });
  }, [applySnapshot, queryClient, toast, transactions]);

  const redoAction = useCallback(() => {
    if (!futureStackStore.length) return;
    const next = futureStackStore[0];
    const current = cloneRows(queryClient.getQueryData(['transactions']) || transactions);
    historyStackStore = [...historyStackStore, current].slice(-30);
    futureStackStore = futureStackStore.slice(1);
    applySnapshot(next);
    notify();
    toast?.({ title: 'Redo applied', duration: 1800 });
  }, [applySnapshot, queryClient, toast, transactions]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      const target = event.target;
      const isTyping = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable;
      if (isTyping || !event.ctrlKey) return;

      const key = event.key.toLowerCase();
      if (key === 'z') {
        event.preventDefault();
        undoAction();
      }
      if (key === 'y') {
        event.preventDefault();
        redoAction();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undoAction, redoAction]);

  return {
    recordSnapshot,
    undoAction,
    redoAction,
    historyStack: state.historyStack,
    futureStack: state.futureStack,
  };
}