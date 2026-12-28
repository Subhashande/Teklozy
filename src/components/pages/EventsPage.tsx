import React, { useState, useEffect } from 'react';
import { ArrowLeft, CalendarDays } from 'lucide-react';
import { Header } from '../sections/Header';
import { Footer } from '../layout/Footer';
import { TeklozyHackathonRedesign } from '../events/TeklozyHackathonRedesign';
import { ForgeHackathonSection } from '../events/ForgeHackathonSection';
import { StudentEventsDashboardView } from '../events/StudentEventsDashboardView';
import { EventAdminPortal } from '../events/EventAdminPortal';
import { TeklozyEvent, EventRegistration } from '../../types/events';
import { getEvents, loadEvents, loadRegistrations } from '../../lib/eventsService';

interface EventsPageProps {
  onNavigateHome: () => void;
  onScrollToLevel: (levelId: number) => void;
  onScrollToAchievements?: () => void;
  onOpenEvents: () => void;
  onOpenClubs?: () => void;
  onOpenOpportunities: () => void;
  onOpenTeam: () => void;
  onOpenLogin: (mode?: 'login' | 'signup') => void;
  onOpenContact: () => void;
  initialSubView?: 'discover' | 'detail' | 'my-registrations';
}

const HACKATHON_REGISTRATION_LAUNCH_AT = new Date('2026-12-06T00:00:00+05:30').getTime();

const RegistrationCountdown: React.FC = () => {
  const [millisecondsRemaining, setMillisecondsRemaining] = useState(() =>
    Math.max(0, HACKATHON_REGISTRATION_LAUNCH_AT - Date.now())
  );

  useEffect(() => {
    const updateCountdown = () => setMillisecondsRemaining(
      Math.max(0, HACKATHON_REGISTRATION_LAUNCH_AT - Date.now())
    );
    const intervalId = window.setInterval(updateCountdown, 1000);
    updateCountdown();
    return () => window.clearInterval(intervalId);
  }, []);

  const isLive = millisecondsRemaining === 0;
  const totalSeconds = Math.floor(millisecondsRemaining / 1000);
  const timeUnits = [
    { label: 'Days', value: Math.floor(totalSeconds / 86400) },
    { label: 'Hours', value: Math.floor((totalSeconds % 86400) / 3600) },
    { label: 'Minutes', value: Math.floor((totalSeconds % 3600) / 60) },
    { label: 'Seconds', value: totalSeconds % 60 },
  ];

  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-dashed border-sky-200 bg-sky-50/60 p-7 text-center sm:p-9">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#0088E0]">
        <CalendarDays size={22} />
      </div>
      <h2 aria-live="polite" className="mt-4 text-lg font-bold text-slate-800">
        {isLive ? 'Hackathon registration is live' : 'Hackathon registration opens tonight'}
      </h2>
      {isLive ? (
        <p className="mt-2 text-sm text-slate-500">Registration is now open.</p>
      ) : (
        <>
          <p className="mt-2 text-sm text-slate-500">Opens Dec 6 at 12:00 AM IST</p>
          <div role="timer" aria-label="Time remaining until hackathon registration opens" className="mx-auto mt-5 grid max-w-sm grid-cols-4 gap-2 sm:gap-3">
            {timeUnits.map(({ label, value }) => (
              <div key={label} className="rounded-xl border border-sky-100 bg-white px-2 py-2.5">
                <span className="block text-xl font-extrabold tabular-nums text-[#10233F]">{String(value).padStart(2, '0')}</span>
                <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export const EventsPage: React.FC<EventsPageProps> = ({
  onNavigateHome,
  onScrollToLevel,
  onScrollToAchievements,
  onOpenEvents,
  onOpenClubs,
  onOpenOpportunities,
  onOpenTeam,
  onOpenLogin,
  onOpenContact,
  initialSubView,
}) => {
  const [subView, setSubView] = useState<'discover' | 'detail' | 'my-registrations' | 'admin'>(() => {
    if (initialSubView) return initialSubView;
    return 'detail';
  });
  const [events, setEvents] = useState<TeklozyEvent[]>(() => loadEvents());
  const [selectedSlug, setSelectedSlug] = useState<string>('teklozy-hackathon-2026');
  const [registrations, setRegistrations] = useState<EventRegistration[]>(() => loadRegistrations());
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (initialSubView) {
      setSubView(initialSubView);
    }
  }, [initialSubView]);

  const refreshData = async () => {
    setIsLoading(true);
    try {
      const data = await getEvents();
      setEvents(data);
      const regs = loadRegistrations();
      setRegistrations(regs);
    } catch {
      // fallback
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshData();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSelectEvent = (slug: string) => {
    setSelectedSlug(slug);
    setSubView('detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRegistrationSuccess = (reg: EventRegistration) => {
    setRegistrations((prev) => [reg, ...prev]);
  };

  const activeEvent =
    events.find((e) => e.slug === selectedSlug || e.id === selectedSlug || e.isFeatured) || events[0];
  const registeredEventIds = registrations.map((r) => r.eventId);

  return (
    <div className="min-h-screen bg-[#F7EEE3] text-slate-900 font-manrope">
      {/* Existing unmodified Header */}
      <Header
        forceCapsule
        activeNav="events"
        onScrollToLevel={onScrollToLevel}
        onScrollToAchievements={onScrollToAchievements}
        onOpenContact={onOpenContact}
        onOpenLogin={onOpenLogin}
        onOpenTeam={onOpenTeam}
        onOpenEvents={onOpenEvents}
        onOpenClubs={onOpenClubs}
      />

      <main className="min-h-[75vh] pt-0 pb-0">
        {/* Sub-view: My Registered Passes */}
        {subView === 'my-registrations' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-16 space-y-6">
            <button
              onClick={() => setSubView('detail')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[#071A30] transition-colors cursor-pointer"
            >
              <ArrowLeft size={16} /> Back to Hackathon Page
            </button>
            <StudentEventsDashboardView
              registrations={registrations}
              events={events}
              onOpenEvent={() => setSubView('detail')}
              onBrowseEvents={() => setSubView('detail')}
            />
          </div>
        )}

        {/* Sub-view: Admin Management */}
        {subView === 'admin' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-16 space-y-6">
            <button
              onClick={() => setSubView('detail')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[#071A30] transition-colors cursor-pointer"
            >
              <ArrowLeft size={16} /> Back to Hackathon Page
            </button>
            <EventAdminPortal
              events={events}
              onRefreshEvents={refreshData}
              onClose={() => setSubView('detail')}
            />
          </div>
        )}

        {/* Countdown fallback while the event record is unavailable. */}
        {(subView === 'discover' || subView === 'detail') && !activeEvent && (
          <div className="mx-auto max-w-5xl px-4 py-20 sm:px-6">
            <RegistrationCountdown />
          </div>
        )}

        {/* Main View: FORGE 2027 National Technology Hackathon + Complete Redesigned Editorial Hackathon Experience */}
        {(subView === 'discover' || subView === 'detail') && (
          <ForgeHackathonSection />
        )}

        {(subView === 'discover' || subView === 'detail') && activeEvent && (
          <TeklozyHackathonRedesign
            event={activeEvent}
            registeredEventIds={registeredEventIds}
            onOpenMyRegistrations={() => setSubView('my-registrations')}
            onRegisteredSuccess={handleRegistrationSuccess}
            onOpenLogin={onOpenLogin}
            onOpenProfile={() => {
              if (typeof window !== 'undefined') window.location.hash = '#profile';
            }}
          />
        )}
      </main>

      {/* Existing unmodified Footer */}
      <Footer
        brandName="Teklozy"
        onBackToTop={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onOpenContact={onOpenContact}
        onOpenLogin={onOpenLogin}
        onOpenOpportunities={onOpenOpportunities}
        onOpenEvents={onOpenEvents}
        onOpenClubs={onOpenClubs}
        onNavigateToLevel={onScrollToLevel}
      />
    </div>
  );
};
