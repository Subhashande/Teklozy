import React from 'react';
import { CalendarDays, ArrowLeft, ArrowRight } from 'lucide-react';
import { Header } from '../sections/Header';
import { Footer } from '../layout/Footer';

type PageProps = {
  onNavigateHome: () => void;
  onScrollToLevel: (levelId: number) => void;
  onScrollToAchievements?: () => void;
  onOpenEvents: () => void;
  onOpenOpportunities: () => void;
  onOpenTeam: () => void;
  onOpenLogin: () => void;
  onOpenContact: () => void;
};

const REGISTRATION_LAUNCH_AT = new Date('2026-12-05T18:30:00.000Z').getTime();

const RegistrationCountdown: React.FC = () => {
  const [millisecondsRemaining, setMillisecondsRemaining] = React.useState(() => Math.max(0, REGISTRATION_LAUNCH_AT - Date.now()));

  React.useEffect(() => {
    const updateCountdown = () => setMillisecondsRemaining(Math.max(0, REGISTRATION_LAUNCH_AT - Date.now()));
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
    <div className="rounded-2xl border border-dashed border-sky-200 bg-sky-50/60 p-7 sm:p-9 text-center">
      <div className="mx-auto w-12 h-12 rounded-full bg-white text-[#0088E0] flex items-center justify-center"><CalendarDays size={22}/></div>
      <h2 aria-live="polite" className="mt-4 text-lg font-bold text-slate-800">
        {isLive ? 'Hackathon registration is live' : 'Hackathon registration opens tonight'}
      </h2>
      {isLive ? (
        <p className="mt-2 text-sm text-slate-500">Registration is now open. Check back here for the registration link.</p>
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

const PageFrame: React.FC<PageProps & { eyebrow: string; title: string; description: string; icon: React.ReactNode; children?: React.ReactNode; }> = ({ onNavigateHome, onScrollToLevel, onScrollToAchievements, onOpenEvents, onOpenOpportunities, onOpenTeam, onOpenLogin, onOpenContact, eyebrow, title, description, icon, children }) => (
  <div className="min-h-screen bg-[#F7FAFE] text-slate-900 font-manrope">
    <Header forceCapsule onScrollToLevel={onScrollToLevel} onScrollToAchievements={onScrollToAchievements} onOpenContact={onOpenContact} onOpenLogin={onOpenLogin} onOpenTeam={onOpenTeam} onOpenEvents={onOpenEvents} />
    <main className="min-h-[72vh] px-4 sm:px-6 pt-32 pb-20">
      <div className="max-w-5xl mx-auto">
        <button onClick={onNavigateHome} className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-[#0088E0] transition-colors"><ArrowLeft size={16}/> Back to Teklozy</button>
        <section className="rounded-[28px] border border-sky-100 bg-white p-7 sm:p-12 shadow-[0_18px_60px_rgba(20,70,120,0.07)]">
          <div className="w-12 h-12 rounded-2xl bg-sky-50 text-[#0088E0] flex items-center justify-center">{icon}</div>
          <p className="mt-6 text-xs font-bold tracking-[0.18em] text-[#0088E0] uppercase">{eyebrow}</p>
          <h1 className="mt-3 text-3xl sm:text-5xl font-extrabold tracking-tight text-[#10233F]">{title}</h1>
          <p className="mt-4 max-w-2xl text-sm sm:text-lg leading-relaxed text-slate-600">{description}</p>
          <div className="mt-10">{children}</div>
        </section>
      </div>
    </main>
    <Footer brandName="Teklozy" onBackToTop={() => window.scrollTo({top:0,behavior:'smooth'})} onOpenContact={onOpenContact} onOpenLogin={onOpenLogin} onOpenOpportunities={onOpenOpportunities} onOpenEvents={onOpenEvents} onNavigateToLevel={onScrollToLevel} />
  </div>
);

export const EventsPage: React.FC<PageProps> = (props) => (
  <PageFrame {...props} eyebrow="Events & Programs" title="Learn, connect and build together." description="This is the home for Teklozy events, workshops, webinars and community programs. Event details will be published here as they are confirmed." icon={<CalendarDays size={23}/> }>
    <RegistrationCountdown />
  </PageFrame>
);
