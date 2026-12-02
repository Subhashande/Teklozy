import React, { useState, useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Header } from '../sections/Header';
import { Footer } from '../layout/Footer';
import { TeklozyHackathonRedesign } from '../events/TeklozyHackathonRedesign';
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

        {/* Main View: Complete Redesigned Editorial Hackathon Experience */}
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
