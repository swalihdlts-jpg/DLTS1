import React from 'react';
import { Bell, CheckCircle, AlertCircle, Clock, X } from 'lucide-react';
import moment from 'moment';

function getIcon(type) {
  if (type === 'success') return <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />;
  if (type === 'warning') return <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />;
  return <Clock className="w-4 h-4 text-blue-400 shrink-0" />;
}

export default function NotificationsFeed({ transactions, requests, attendanceStatus, onClose }) {
  const notifications = [];

  // Pending transaction alerts
  const pendingTx = transactions.filter(tx => tx.status === 'Pending' && (tx.date || '').startsWith(moment().format('YYYY-MM-DD')));
  if (pendingTx.length > 0) {
    notifications.push({
      id: 'pending',
      type: 'warning',
      message: `You have ${pendingTx.length} pending transaction${pendingTx.length > 1 ? 's' : ''} today`,
      time: new Date(),
    });
  }

  // Not checked in reminder
  if (attendanceStatus === 'out') {
    notifications.push({
      id: 'checkin',
      type: 'info',
      message: "You haven't checked in today. Don't forget!",
      time: new Date(),
    });
  }

  // Pending edit/delete requests
  if (requests.length > 0) {
    notifications.push({
      id: 'requests',
      type: 'info',
      message: `${requests.length} edit/cancel request${requests.length > 1 ? 's' : ''} awaiting admin approval`,
      time: new Date(),
    });
  }

  // Recent transactions success
  const todayPaid = transactions.filter(tx => tx.status === 'Paid' && (tx.date || '').startsWith(moment().format('YYYY-MM-DD')));
  if (todayPaid.length > 0) {
    notifications.push({
      id: 'paid',
      type: 'success',
      message: `${todayPaid.length} transaction${todayPaid.length > 1 ? 's' : ''} completed successfully today`,
      time: new Date(),
    });
  }

  if (notifications.length === 0) {
    notifications.push({ id: 'clear', type: 'success', message: 'All caught up! No new notifications.', time: new Date() });
  }

  return (
    <div className="bg-[#07101F] border border-blue-500/20 rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-cyan-400" />
          <span className="text-sm font-bold text-white">Notifications</span>
          {notifications.length > 0 && (
            <span className="bg-cyan-500/20 text-cyan-400 text-[10px] font-bold rounded-full px-1.5 py-0.5 border border-cyan-500/30">
              {notifications.length}
            </span>
          )}
        </div>
        {onClose && (
          <button onClick={onClose} className="text-white/30 hover:text-white/60">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
      <div className="space-y-2">
        {notifications.map(n => (
          <div key={n.id} className="flex items-start gap-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] px-3 py-2.5">
            {getIcon(n.type)}
            <div className="flex-1 min-w-0">
              <p className="text-xs text-white/80 leading-relaxed">{n.message}</p>
              <p className="text-[10px] text-slate-600 mt-0.5">{moment(n.time).fromNow()}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}