import React from 'react';
import { X, AlertTriangle, CalendarClock } from 'lucide-react';
import moment from 'moment';

export default function ExpenseAlertsPanel({ open, onClose, alerts }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80]">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <aside className="absolute right-0 top-0 h-full w-full max-w-sm border-l border-white/10 bg-[#07111F]/95 backdrop-blur-2xl shadow-2xl p-5 overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-lg font-bold text-white">Upcoming Alerts</h2>
            <p className="text-xs text-white/40">Pending expenses and due items</p>
          </div>
          <button onClick={onClose} className="h-9 w-9 rounded-full bg-white/10 text-white/60 hover:text-white flex items-center justify-center">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="space-y-3">
          {alerts.length === 0 ? (
            <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-8 text-center">
              <CalendarClock className="w-10 h-10 mx-auto text-emerald-300 mb-3" />
              <p className="text-sm text-white/70">No upcoming expense alerts.</p>
            </div>
          ) : alerts.map((alert, index) => (
            <div key={`${alert.ref}-${index}`} className="rounded-3xl border border-amber-300/20 bg-amber-400/10 p-4">
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-2xl bg-amber-300/15 text-amber-200 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-white truncate">{alert.title}</p>
                  <p className="text-xs text-white/45 truncate">{alert.ref}</p>
                  <p className="text-xs text-amber-100/80 mt-1">Due {moment(alert.date).format('DD MMM YYYY')}</p>
                </div>
                <p className="text-sm font-mono font-bold text-amber-200">{Number(alert.amount || 0).toFixed(0)}</p>
              </div>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}