import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import moment from 'moment';

export default function CalendarView() {
  const [currentMonth, setCurrentMonth] = useState(moment());

  const { data: transactions = [] } = useQuery({
    queryKey: ['transactions'],
    queryFn: () => base44.entities.Transaction.list('-created_date', 500),
  });

  const startOfMonth = currentMonth.clone().startOf('month');
  const endOfMonth = currentMonth.clone().endOf('month');
  const startOfCalendar = startOfMonth.clone().startOf('week');
  const endOfCalendar = endOfMonth.clone().endOf('week');

  const days = [];
  const day = startOfCalendar.clone();
  while (day.isSameOrBefore(endOfCalendar, 'day')) {
    days.push(day.clone());
    day.add(1, 'day');
  }

  // Build day data
  const dayData = {};
  transactions.forEach(tx => {
    const key = moment(tx.date).format('YYYY-MM-DD');
    if (!dayData[key]) dayData[key] = { count: 0, total: 0, profit: 0 };
    dayData[key].count += 1;
    dayData[key].total += tx.received || 0;
    if (['Paid', 'Partial'].includes(tx.status)) dayData[key].profit += (tx.profit || 0);
  });

  const todayStr = moment().format('YYYY-MM-DD');

  return (
    <div className="p-4 lg:p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Calendar</h1>
          <p className="text-sm text-muted-foreground">Monthly transaction overview</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => setCurrentMonth(m => m.clone().subtract(1, 'month'))}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="text-sm font-semibold min-w-[140px] text-center">{currentMonth.format('MMMM YYYY')}</span>
          <Button variant="outline" size="icon" onClick={() => setCurrentMonth(m => m.clone().add(1, 'month'))}>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Day headers */}
      <div className="grid grid-cols-7 gap-1">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => (
          <div key={d} className="text-center text-xs font-semibold text-muted-foreground py-2">{d}</div>
        ))}

        {days.map(d => {
          const key = d.format('YYYY-MM-DD');
          const isToday = key === todayStr;
          const isCurrentMonth = d.month() === currentMonth.month();
          const data = dayData[key];

          return (
            <div key={key} className={cn(
              "min-h-[90px] lg:min-h-[110px] rounded-lg border p-2 transition-all",
              isCurrentMonth ? "bg-card border-border" : "bg-muted/30 border-transparent",
              isToday && "ring-2 ring-primary border-primary",
              data && "hover:shadow-sm"
            )}>
              <div className={cn("text-xs font-semibold mb-1", isToday ? "text-primary" : isCurrentMonth ? "text-foreground" : "text-muted-foreground/50")}>
                {d.format('D')}
              </div>
              {data && isCurrentMonth && (
                <div className="space-y-0.5">
                  <div className="text-[10px] text-muted-foreground">{data.count} trans</div>
                  <div className="text-xs font-bold text-emerald-600">{data.total.toFixed(0)}</div>
                  {data.profit > 0 && <div className="text-[10px] text-blue-500">+{data.profit.toFixed(0)}</div>}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}