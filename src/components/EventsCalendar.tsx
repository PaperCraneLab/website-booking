'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, CalendarDays, List, Clock, X } from 'lucide-react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { CalendarEvent } from '@/types';
import EventCard from '@/components/EventCard';
import { cn } from '@/lib/utils';

interface Props {
  events: CalendarEvent[];
  /** Today's date in the lab's timezone (YYYY-MM-DD), computed on the server. */
  today: string;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const pad = (n: number) => String(n).padStart(2, '0');
const toIso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

function formatLongDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

function formatCost(cost: string) {
  const c = cost.trim();
  if (!c) return '';
  if (c === '0' || c.toLowerCase() === 'free') return 'Free';
  return /^\d/.test(c) ? `₹${c}` : c;
}

export default function EventsCalendar({ events, today }: Props) {
  const [ty, tm] = today.split('-').map(Number);
  const [view, setView] = useState<'calendar' | 'list'>('calendar');
  const [cursor, setCursor] = useState({ year: ty, month: tm - 1 });
  const [selected, setSelected] = useState(today);
  const [openEvent, setOpenEvent] = useState<CalendarEvent | null>(null);

  const byDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const e of events) {
      if (!e.isoDate) continue;
      map.set(e.isoDate, [...(map.get(e.isoDate) ?? []), e]);
    }
    return map;
  }, [events]);

  const upcoming = useMemo(() => events.filter((e) => !e.isoDate || e.isoDate >= today), [events, today]);

  // Build the month grid (Sunday-first), padded to whole weeks
  const { year, month } = cursor;
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7) cells.push(null);

  const monthEventCount = Array.from({ length: daysInMonth }, (_, i) => byDate.get(toIso(year, month, i + 1))?.length ?? 0)
    .reduce((a, b) => a + b, 0);

  const shiftMonth = (delta: number) =>
    setCursor(({ year, month }) => {
      const d = new Date(year, month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });

  const goToday = () => {
    setCursor({ year: ty, month: tm - 1 });
    setSelected(today);
  };

  const selectedEvents = byDate.get(selected) ?? [];

  return (
    <div>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        {view === 'calendar' ? (
          <div className="flex items-center gap-2">
            <button onClick={() => shiftMonth(-1)} aria-label="Previous month" className="p-2 rounded-md border border-gray-200 bg-white hover:border-pcl-blue hover:text-pcl-blue transition-colors">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <h3 className="text-xl md:text-2xl font-bold text-pcl-dark-gray min-w-[11rem] text-center tabular-nums">
              {MONTHS[month]} {year}
            </h3>
            <button onClick={() => shiftMonth(1)} aria-label="Next month" className="p-2 rounded-md border border-gray-200 bg-white hover:border-pcl-blue hover:text-pcl-blue transition-colors">
              <ChevronRight className="h-5 w-5" />
            </button>
            <button onClick={goToday} className="ml-1 px-3 py-2 rounded-md border border-gray-200 bg-white text-sm font-semibold hover:border-pcl-blue hover:text-pcl-blue transition-colors">
              Today
            </button>
          </div>
        ) : (
          <h3 className="text-xl md:text-2xl font-bold text-pcl-dark-gray">Coming up</h3>
        )}

        <div className="inline-flex rounded-md border border-gray-200 bg-white p-1" role="tablist" aria-label="Events view">
          {([
            { key: 'calendar', label: 'Calendar', Icon: CalendarDays },
            { key: 'list', label: 'List', Icon: List },
          ] as const).map(({ key, label, Icon }) => (
            <button
              key={key}
              role="tab"
              aria-selected={view === key}
              onClick={() => setView(key)}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded text-sm font-semibold transition-colors',
                view === key ? 'bg-pcl-blue text-white' : 'text-gray-500 hover:text-pcl-dark-gray'
              )}
            >
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>
      </div>

      {view === 'calendar' ? (
        <>
          {/* Month grid */}
          <div className="bg-white rounded-xl shadow-md overflow-hidden">
            <div className="grid grid-cols-7 border-b border-gray-100 bg-gray-50">
              {WEEKDAYS.map((d) => (
                <div key={d} className="py-2 text-center text-xs font-semibold uppercase tracking-wide text-gray-500">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {cells.map((day, i) => {
                if (day === null) return <div key={i} className="min-h-[4rem] md:min-h-[7.5rem] border-b border-r border-gray-100 bg-gray-50/50 [&:nth-child(7n)]:border-r-0" />;
                const iso = toIso(year, month, day);
                const dayEvents = byDate.get(iso) ?? [];
                const isToday = iso === today;
                const isSelected = iso === selected;
                const isPast = iso < today;
                return (
                  <div
                    key={i}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelected(iso)}
                    onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setSelected(iso))}
                    aria-label={`${formatLongDate(iso)}, ${dayEvents.length} event${dayEvents.length === 1 ? '' : 's'}`}
                    className={cn(
                      'min-h-[4rem] md:min-h-[7.5rem] p-1 md:p-1.5 border-b border-r border-gray-100 [&:nth-child(7n)]:border-r-0 text-left cursor-pointer transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-pcl-blue',
                      isSelected ? 'bg-pcl-blue/10' : 'hover:bg-gray-50'
                    )}
                  >
                    <div className="flex justify-center md:justify-start">
                      <span
                        className={cn(
                          'inline-flex items-center justify-center h-7 w-7 rounded-full text-sm tabular-nums',
                          isToday ? 'bg-pcl-blue text-white font-bold' : isPast ? 'text-gray-400' : 'text-pcl-dark-gray font-medium'
                        )}
                      >
                        {day}
                      </span>
                    </div>

                    {/* Mobile: dots */}
                    {dayEvents.length > 0 && (
                      <div className="flex md:hidden justify-center gap-1 mt-1">
                        {dayEvents.slice(0, 3).map((e) => (
                          <span key={e.id} className={cn('h-1.5 w-1.5 rounded-full', isPast ? 'bg-gray-300' : 'bg-pcl-pink')} />
                        ))}
                      </div>
                    )}

                    {/* Desktop: event chips */}
                    <div className="hidden md:flex flex-col gap-1 mt-1">
                      {dayEvents.slice(0, 2).map((e) => (
                        <button
                          key={e.id}
                          onClick={(ev) => { ev.stopPropagation(); setSelected(iso); setOpenEvent(e); }}
                          title={`${e.title}${e.time ? ` · ${e.time}` : ''}`}
                          className={cn(
                            'w-full text-left rounded px-1.5 py-1 text-xs leading-tight border-l-[3px] transition-colors',
                            isPast
                              ? 'bg-gray-100 border-gray-300 text-gray-500 hover:bg-gray-200'
                              : 'bg-pcl-pink/15 border-pcl-pink text-pcl-dark-gray hover:bg-pcl-pink/30'
                          )}
                        >
                          {e.time && <span className="block text-[10px] text-gray-500 tabular-nums">{e.time.split('-')[0].trim()}</span>}
                          <span className="block font-semibold line-clamp-2">{e.title}</span>
                        </button>
                      ))}
                      {dayEvents.length > 2 && (
                        <span className="text-[11px] font-semibold text-pcl-blue px-1">+{dayEvents.length - 2} more</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          {monthEventCount === 0 && (
            <p className="text-sm text-gray-500 mt-3">No events scheduled in {MONTHS[month]} yet — check back soon.</p>
          )}

          {/* Selected date panel */}
          <div className="mt-8">
            <h4 className="font-bold text-lg text-pcl-dark-gray mb-4">
              {selected === today ? 'Today · ' : ''}{formatLongDate(selected)}
            </h4>
            {selectedEvents.length > 0 ? (
              <div className="space-y-3">
                {selectedEvents.map((e) => (
                  <EventRow key={e.id} event={e} isPast={selected < today} onOpen={() => setOpenEvent(e)} />
                ))}
              </div>
            ) : (
              <div className="text-center py-8 bg-white rounded-xl border border-dashed border-pcl-blue/30 text-gray-500 text-sm">
                No events on this date.
              </div>
            )}
          </div>
        </>
      ) : upcoming.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {upcoming.map((e) => (
            <EventCard key={e.id} event={e} />
          ))}
        </div>
      ) : (
        <div className="text-center py-16 bg-white rounded-2xl border border-dashed border-pcl-blue/30">
          <p className="text-4xl mb-4">📅</p>
          <h3 className="font-bold text-lg text-pcl-dark-gray mb-2">No upcoming events right now</h3>
          <p className="text-gray-500 text-sm">Check back soon — we run regular workshops and sessions.</p>
        </div>
      )}

      <EventDialog event={openEvent} today={today} onClose={() => setOpenEvent(null)} />
    </div>
  );
}

function EventRow({ event, isPast, onOpen }: { event: CalendarEvent; isPast: boolean; onOpen: () => void }) {
  const cost = formatCost(event.cost);
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 flex items-center gap-4 p-3">
      <button onClick={onOpen} className="shrink-0 w-16 h-20 rounded-md overflow-hidden bg-gray-100" aria-label={`View ${event.title}`}>
        {event.imageUrl ? (
          <img referrerPolicy="no-referrer" src={event.imageUrl} alt="" className={cn('w-full h-full object-cover', isPast && 'grayscale opacity-70')} />
        ) : (
          <span className="w-full h-full flex items-center justify-center text-2xl">📅</span>
        )}
      </button>
      <div className="flex-1 min-w-0">
        <button onClick={onOpen} className="font-bold text-pcl-dark-gray text-left hover:text-pcl-blue leading-tight">
          {event.title}
        </button>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-500 mt-1">
          {event.time && <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-pcl-blue" />{event.time}</span>}
          {cost && <span className={cn('font-semibold', cost === 'Free' ? 'text-green-600' : 'text-gray-700')}>{cost}</span>}
        </div>
      </div>
      <div className="shrink-0 hidden sm:block">
        {isPast ? (
          <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Concluded</span>
        ) : event.bookingLink ? (
          <a href={event.bookingLink} target="_blank" rel="noopener noreferrer" className="btn-primary text-sm !py-2 !px-4">Book</a>
        ) : (
          <button onClick={onOpen} className="text-pcl-blue text-sm font-semibold hover:underline">Details</button>
        )}
      </div>
    </div>
  );
}

function EventDialog({ event, today, onClose }: { event: CalendarEvent | null; today: string; onClose: () => void }) {
  const isPast = !!event?.isoDate && event.isoDate < today;

  return (
    <DialogPrimitive.Root open={!!event} onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        {/* Same card as the List view (4:5 image, details below), sized like a list card, with the full description */}
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-sm max-h-[90vh] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl shadow-2xl data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          {event && (
            <>
              <DialogPrimitive.Title className="sr-only">{event.title}</DialogPrimitive.Title>
              <EventCard
                event={event}
                fullDescription
                className="shadow-none rounded-none"
                footer={
                  isPast ? (
                    <div className="mt-auto flex flex-col gap-2">
                      <span className="text-sm font-semibold text-gray-400 text-center">This event has concluded</span>
                      {event.instagramLink && (
                        <a href={event.instagramLink} target="_blank" rel="noopener noreferrer" className="btn-secondary text-center text-sm !py-2.5">
                          See what happened
                        </a>
                      )}
                    </div>
                  ) : event.bookingLink ? undefined : (
                    <span className="mt-auto text-sm text-gray-500 text-center">Booking opens soon</span>
                  )
                }
              />
              <DialogPrimitive.Close className="absolute right-3 top-3 rounded-full bg-white/90 p-1.5 text-gray-500 shadow hover:text-pcl-dark-gray" aria-label="Close">
                <X className="h-5 w-5" />
              </DialogPrimitive.Close>
            </>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
