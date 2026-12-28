import React, { useEffect, useRef, useState } from 'react';
import {
  User,
  Mail,
  GraduationCap,
  Phone,
  LogOut,
  Ticket,
  ArrowRight,
  Calendar,
  MapPin,
  Camera,
  Trash2,
  Globe,
  Save,
  CheckCircle2,
  Building2,
  BookOpen,
  Pencil,
} from 'lucide-react';

const GithubIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
  </svg>
);

const LinkedinIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 8.76a1.53 1.53 0 1 0 0-3.06 1.53 1.53 0 0 0 0 3.06m1.39 9.74v-8.37H5.07v8.37h2.78z" />
  </svg>
);
import { Header } from '../sections/Header';
import { Footer } from '../layout/Footer';
import { HackathonPassCard } from '../events/HackathonPassCard';
import {
  AUTH_CHANGE_EVENT,
  getSavedProfile,
  getValidSession,
  signOut,
  SupabaseSession,
  updateUserProfile,
  UserProfileData,
} from '../../lib/supabase';
import { getStudentEventRegistrations } from '../../lib/eventsService';
import { EventRegistration } from '../../types/events';

interface ProfilePageProps {
  section?: 'profile' | 'passes';
  onChangeSection?: (section: 'profile' | 'passes') => void;
  onNavigateHome: () => void;
  onScrollToLevel: (levelId: number) => void;
  onScrollToAchievements?: () => void;
  onOpenEvents: (subView?: 'discover' | 'detail') => void;
  onOpenClubs?: () => void;
  onOpenOpportunities: () => void;
  onOpenTeam: () => void;
  onOpenLogin: (mode?: 'login' | 'signup') => void;
  onOpenContact: () => void;
}

const EMPTY_PROFILE: UserProfileData = {
  fullName: '',
  phone: '',
  college: '',
  degree: 'B.Tech',
  branch: '',
  year: '3rd Year',
  location: '',
  githubUrl: '',
  linkedinUrl: '',
  portfolioUrl: '',
  bio: '',
  avatarUrl: '',
};

function resizeAvatarToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  section = 'profile',
  onChangeSection,
  onNavigateHome,
  onScrollToLevel,
  onScrollToAchievements,
  onOpenEvents,
  onOpenClubs,
  onOpenOpportunities,
  onOpenTeam,
  onOpenLogin,
  onOpenContact,
}) => {
  const [session, setSession] = useState<SupabaseSession | null>(null);
  const [registrations, setRegistrations] = useState<EventRegistration[]>([]);
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<UserProfileData>(EMPTY_PROFILE);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState('');
  const [saveError, setSaveError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const hydrateProfileFromSession = (valid: SupabaseSession | null) => {
    if (!valid) {
      setProfile(EMPTY_PROFILE);
      return;
    }
    const meta = (valid.user.user_metadata || {}) as Record<string, string | undefined>;
    const saved = getSavedProfile(valid.user.id);
    setProfile({
      fullName: saved.fullName ?? meta.full_name ?? meta.name ?? valid.user.email?.split('@')[0] ?? '',
      phone: saved.phone ?? meta.phone ?? '',
      college: saved.college ?? meta.college ?? '',
      degree: saved.degree ?? meta.degree ?? 'B.Tech',
      branch: saved.branch ?? meta.branch ?? '',
      year: saved.year ?? meta.year ?? '3rd Year',
      location: saved.location ?? meta.location ?? '',
      githubUrl: saved.githubUrl ?? meta.github_url ?? '',
      linkedinUrl: saved.linkedinUrl ?? meta.linkedin_url ?? '',
      portfolioUrl: saved.portfolioUrl ?? meta.portfolio_url ?? '',
      bio: saved.bio ?? meta.bio ?? '',
      avatarUrl: saved.avatarUrl ?? meta.avatar_url ?? '',
    });
  };

  const loadProfileData = async () => {
    setLoading(true);
    try {
      const valid = await getValidSession();
      setSession(valid);
      hydrateProfileFromSession(valid);

      if (valid) {
        const filtered = await getStudentEventRegistrations(valid.user.email, valid.user.id);
        setRegistrations(filtered);
      } else {
        setRegistrations([]);
      }
    } catch {
      // The login service cannot be reached. Keep what is on screen and stay logged in.
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfileData();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const onAuthChange = () => {
      loadProfileData();
    };
    window.addEventListener(AUTH_CHANGE_EVENT, onAuthChange);
    return () => window.removeEventListener(AUTH_CHANGE_EVENT, onAuthChange);
  }, []);

  const handleLogout = async () => {
    await signOut();
    setSession(null);
    onNavigateHome();
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setSaveError('Profile photo must be smaller than 5 MB.');
      return;
    }
    try {
      setSaveError('');
      const dataUrl = await resizeAvatarToDataUrl(file);
      const updated = { ...profile, avatarUrl: dataUrl };
      setProfile(updated);
      await updateUserProfile(updated);
      setSaveSuccess('Profile picture updated.');
      window.setTimeout(() => setSaveSuccess(''), 2500);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to upload profile picture.');
    } finally {
      e.target.value = '';
    }
  };

  const handleRemoveAvatar = async () => {
    const updated = { ...profile, avatarUrl: '' };
    setProfile(updated);
    await updateUserProfile(updated);
    setSaveSuccess('Profile picture removed.');
    window.setTimeout(() => setSaveSuccess(''), 2500);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = profile.fullName.trim();
    if (!cleanName || !/^[A-Za-z\s.'-]+$/.test(cleanName)) {
      setSaveError('Enter a valid Full Name (letters only, no emojis).');
      return;
    }
    if (profile.phone.trim() && !/^\d{10}$/.test(profile.phone.trim())) {
      setSaveError('Enter a valid 10-digit phone number.');
      return;
    }
    if (profile.location.trim() && /[^\x20-\x7E]/.test(profile.location)) {
      setSaveError('City / Location cannot contain emojis.');
      return;
    }
    if (profile.college.trim() && /[^\x20-\x7E]/.test(profile.college)) {
      setSaveError('College / Institution cannot contain emojis.');
      return;
    }
    if (profile.branch.trim() && /[^\x20-\x7E]/.test(profile.branch)) {
      setSaveError('Branch / Department cannot contain emojis.');
      return;
    }
    const githubRegex = /^https?:\/\/(www\.)?github\.com\/[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?(\/[A-Za-z0-9_.-]+)*\/?$/i;
    if (profile.githubUrl.trim() && !githubRegex.test(profile.githubUrl.trim())) {
      setSaveError('Enter a valid GitHub URL (https://github.com/username).');
      return;
    }
    const linkedinRegex = /^https?:\/\/(www\.)?linkedin\.com\/(in|pub|company)\/[A-Za-z0-9_.-]+\/?$/i;
    if (profile.linkedinUrl.trim() && !linkedinRegex.test(profile.linkedinUrl.trim())) {
      setSaveError('Enter a valid LinkedIn URL (https://linkedin.com/in/username).');
      return;
    }
    if (profile.portfolioUrl.trim() && (!/^https?:\/\/[^\s]+$/i.test(profile.portfolioUrl.trim()) || /[^\x20-\x7E]/.test(profile.portfolioUrl))) {
      setSaveError('Enter a valid Portfolio URL starting with http:// or https://.');
      return;
    }
    setIsSaving(true);
    setSaveError('');
    setSaveSuccess('');
    try {
      const updatedSession = await updateUserProfile(profile);
      if (updatedSession) setSession(updatedSession);
      setIsEditing(false);
      setSaveSuccess('Your profile details have been saved.');
      window.setTimeout(() => setSaveSuccess(''), 3000);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setIsSaving(false);
    }
  };

  const meta = (session?.user?.user_metadata || {}) as Record<string, string | undefined>;
  const email = session?.user?.email || '';
  const role = meta.role || 'student';
  const displayName = profile.fullName || email.split('@')[0] || 'Teklozy Builder';

  const completionFields = [
    profile.fullName,
    profile.phone,
    profile.college,
    profile.branch,
    profile.year,
    profile.githubUrl,
    profile.linkedinUrl,
  ];
  const completionPct = Math.round(
    (completionFields.filter((f) => Boolean(f && f.trim())).length / completionFields.length) * 100
  );

  return (
    <div className="min-h-screen bg-[#F7F7F2] text-slate-900 font-manrope flex flex-col">
      <Header
        activeNav={section}
        onScrollToLevel={onScrollToLevel}
        onScrollToAchievements={onScrollToAchievements}
        onOpenContact={onOpenContact}
        onOpenLogin={() => onOpenLogin('login')}
        onOpenProfile={(sec) => {
          if (onChangeSection) onChangeSection(sec || 'profile');
          else if (typeof window !== 'undefined') window.location.hash = sec === 'passes' ? '#passes' : '#profile';
        }}
        onOpenTeam={onOpenTeam}
        onOpenEvents={() => onOpenEvents('detail')}
        onOpenClubs={onOpenClubs}
      />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 pt-24 pb-16 space-y-8">
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500 shadow-2xs">
            Loading your Teklozy profile...
          </div>
        ) : !session ? (
          <div className="max-w-lg mx-auto rounded-3xl border border-slate-200 bg-white p-8 sm:p-10 text-center shadow-sm space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-sky-50 text-[#0088E0] flex items-center justify-center">
              <User size={26} />
            </div>
            <h1 className="font-display text-2xl font-extrabold text-[#10233F] tracking-tight">
              Sign in to your Teklozy Profile
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Log in or create an account to set up your developer profile, view your Hackathon Pass ID, and print your QR entry pass.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onOpenLogin('signup')}
                className="px-6 py-2.5 rounded-full bg-[#0088E0] hover:bg-[#0077CC] text-white text-sm font-bold transition-colors cursor-pointer"
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => onOpenLogin('login')}
                className="px-6 py-2.5 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-bold transition-colors cursor-pointer"
              >
                Log In
              </button>
            </div>
          </div>
        ) : (
          <>
            {section === 'profile' && (
              <>
                {/* Executive Account Banner */}
            <section className="rounded-3xl bg-white border border-slate-200/90 shadow-xs overflow-hidden">
              <div className="bg-[#071A30] px-6 py-6 sm:px-8 sm:py-7 text-white flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-center gap-4 sm:gap-5">
                  <div className="relative shrink-0">
                    <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-2xl bg-white/10 border border-white/20 overflow-hidden flex items-center justify-center text-2xl font-extrabold text-sky-300">
                      {profile.avatarUrl ? (
                        <img
                          src={profile.avatarUrl}
                          alt={displayName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        displayName.charAt(0).toUpperCase()
                      )}
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={handleAvatarChange}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      title="Upload profile photo"
                      aria-label="Upload profile photo"
                      className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-[#0088E0] hover:bg-[#0077CC] text-white border-2 border-[#071A30] flex items-center justify-center shadow cursor-pointer transition-colors"
                    >
                      <Camera size={13} />
                    </button>
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-white truncate">
                        {displayName}
                      </h1>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[11px] font-bold uppercase tracking-wider">
                        {role}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-300 truncate">
                      {profile.college
                        ? `${profile.college}${profile.branch ? ` • ${profile.branch}` : ''}${profile.year ? ` (${profile.year})` : ''}`
                        : email}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {profile.githubUrl && (
                        <a
                          href={profile.githubUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-slate-200 transition-colors"
                        >
                          <GithubIcon className="w-3 h-3" /> GitHub
                        </a>
                      )}
                      {profile.linkedinUrl && (
                        <a
                          href={profile.linkedinUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-slate-200 transition-colors"
                        >
                          <LinkedinIcon className="w-3 h-3" /> LinkedIn
                        </a>
                      )}
                      {profile.portfolioUrl && (
                        <a
                          href={profile.portfolioUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-slate-200 transition-colors"
                        >
                          <Globe size={12} /> Portfolio
                        </a>
                      )}
                      {profile.avatarUrl && (
                        <button
                          type="button"
                          onClick={handleRemoveAvatar}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/5 hover:bg-red-500/20 text-[11px] text-slate-300 hover:text-red-200 transition-colors cursor-pointer"
                        >
                          <Trash2 size={11} /> Remove photo
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 self-start md:self-center">
                  <button
                    type="button"
                    onClick={() => setIsEditing((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-[#071A30] hover:bg-slate-100 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Pencil size={13} />
                    {isEditing ? 'Close Editor' : 'Edit Profile'}
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-white/20 hover:bg-white/10 text-xs font-semibold text-white transition-colors cursor-pointer"
                  >
                    <LogOut size={13} />
                    Log out
                  </button>
                </div>
              </div>

              {/* Profile Completion & Quick Info Bar */}
              <div className="px-6 py-3.5 sm:px-8 bg-slate-50/80 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <Mail size={14} className="text-[#0088E0]" /> {email}
                  </span>
                  {profile.phone && (
                    <span className="inline-flex items-center gap-1.5">
                      <Phone size={14} className="text-[#0088E0]" /> {profile.phone}
                    </span>
                  )}
                  {profile.location && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin size={14} className="text-[#0088E0]" /> {profile.location}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="text-[11px] font-bold text-slate-500">
                    Profile {completionPct}% complete
                  </span>
                  <div className="w-24 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full bg-[#0088E0] rounded-full transition-all duration-300"
                      style={{ width: `${completionPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Alerts */}
            {saveSuccess && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs sm:text-sm font-semibold text-emerald-800 flex items-center gap-2">
                <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
                <span>{saveSuccess}</span>
              </div>
            )}
            {saveError && (
              <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm font-semibold text-red-700">
                {saveError}
              </div>
            )}

            {/* Personal, Academic & Developer Profile Details */}
            <section className="rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 shadow-2xs space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#10233F]">
                    Personal &amp; Academic Profile
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Keep your college, branch, year, and developer links up to date for hackathon &amp; club registrations.
                  </p>
                </div>
                {!isEditing && (
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 hover:border-[#0088E0] hover:text-[#0088E0] text-xs font-bold text-slate-700 transition-colors cursor-pointer"
                  >
                    <Pencil size={13} /> Edit Details
                  </button>
                )}
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Full Name <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        required
                        disabled={!isEditing}
                        value={profile.fullName}
                        onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                        placeholder="Your full name"
                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm disabled:bg-slate-50 disabled:text-slate-700 focus:outline-none focus:border-[#0088E0]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Phone Number
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        pattern="\d{10}"
                        disabled={!isEditing}
                        value={profile.phone}
                        onChange={(e) => setProfile({ ...profile, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                        placeholder="10-digit mobile"
                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm disabled:bg-slate-50 disabled:text-slate-700 focus:outline-none focus:border-[#0088E0]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      City / Location
                    </label>
                    <div className="relative">
                      <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        disabled={!isEditing}
                        value={profile.location}
                        onChange={(e) => setProfile({ ...profile, location: e.target.value })}
                        placeholder="e.g. Guntur, Andhra Pradesh"
                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm disabled:bg-slate-50 disabled:text-slate-700 focus:outline-none focus:border-[#0088E0]"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2 lg:col-span-1">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      College / Institution
                    </label>
                    <div className="relative">
                      <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        disabled={!isEditing}
                        value={profile.college}
                        onChange={(e) => setProfile({ ...profile, college: e.target.value })}
                        placeholder="e.g. Chalapathi Institute of Engineering"
                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm disabled:bg-slate-50 disabled:text-slate-700 focus:outline-none focus:border-[#0088E0]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Degree &amp; Branch
                    </label>
                    <div className="grid grid-cols-[110px_1fr] gap-2">
                      <select
                        disabled={!isEditing}
                        value={profile.degree}
                        onChange={(e) => setProfile({ ...profile, degree: e.target.value })}
                        className="px-2.5 py-2 rounded-xl border border-slate-200 text-sm bg-white disabled:bg-slate-50 disabled:text-slate-700 focus:outline-none focus:border-[#0088E0]"
                      >
                        <option value="B.Tech">B.Tech</option>
                        <option value="B.E.">B.E.</option>
                        <option value="M.Tech">M.Tech</option>
                        <option value="BCA">BCA</option>
                        <option value="MCA">MCA</option>
                        <option value="B.Sc">B.Sc</option>
                        <option value="Other">Other</option>
                      </select>
                      <div className="relative">
                        <BookOpen className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          disabled={!isEditing}
                          value={profile.branch}
                          onChange={(e) => setProfile({ ...profile, branch: e.target.value })}
                          placeholder="e.g. CSE / AI & ML"
                          className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm disabled:bg-slate-50 disabled:text-slate-700 focus:outline-none focus:border-[#0088E0]"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Current Year
                    </label>
                    <div className="relative">
                      <GraduationCap className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <select
                        disabled={!isEditing}
                        value={profile.year}
                        onChange={(e) => setProfile({ ...profile, year: e.target.value })}
                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm bg-white disabled:bg-slate-50 disabled:text-slate-700 focus:outline-none focus:border-[#0088E0]"
                      >
                        <option value="1st Year">1st Year</option>
                        <option value="2nd Year">2nd Year</option>
                        <option value="3rd Year">3rd Year</option>
                        <option value="4th Year">4th Year</option>
                        <option value="Recent Graduate">Recent Graduate</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Developer Links */}
                <div className="pt-2 border-t border-slate-100">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3">
                    Developer &amp; Social Profiles
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        GitHub Profile URL
                      </label>
                      <div className="relative">
                        <GithubIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                        <input
                          type="url"
                          disabled={!isEditing}
                          value={profile.githubUrl}
                          onChange={(e) => setProfile({ ...profile, githubUrl: e.target.value })}
                          placeholder="https://github.com/username"
                          className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm disabled:bg-slate-50 disabled:text-slate-700 focus:outline-none focus:border-[#0088E0]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        LinkedIn Profile URL
                      </label>
                      <div className="relative">
                        <LinkedinIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                        <input
                          type="url"
                          disabled={!isEditing}
                          value={profile.linkedinUrl}
                          onChange={(e) => setProfile({ ...profile, linkedinUrl: e.target.value })}
                          placeholder="https://linkedin.com/in/username"
                          className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm disabled:bg-slate-50 disabled:text-slate-700 focus:outline-none focus:border-[#0088E0]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Portfolio / Website
                      </label>
                      <div className="relative">
                        <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                        <input
                          type="url"
                          disabled={!isEditing}
                          value={profile.portfolioUrl}
                          onChange={(e) => setProfile({ ...profile, portfolioUrl: e.target.value })}
                          placeholder="https://yourportfolio.dev"
                          className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm disabled:bg-slate-50 disabled:text-slate-700 focus:outline-none focus:border-[#0088E0]"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bio */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Short Bio / Primary Skills
                  </label>
                  <textarea
                    rows={2}
                    disabled={!isEditing}
                    value={profile.bio}
                    onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                    placeholder="Full-stack builder interested in React, Node.js, AI/ML, and FinTech..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm disabled:bg-slate-50 disabled:text-slate-700 focus:outline-none focus:border-[#0088E0] resize-none"
                  />
                </div>

                {isEditing && (
                  <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        hydrateProfileFromSession(session);
                        setIsEditing(false);
                        setSaveError('');
                      }}
                      className="px-5 py-2 rounded-full border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="inline-flex items-center gap-1.5 px-6 py-2 rounded-full bg-[#0088E0] hover:bg-[#0077CC] text-white text-xs font-bold shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <Save size={14} />
                      {isSaving ? 'Saving...' : 'Save Profile'}
                    </button>
                  </div>
                )}
              </form>
            </section>
              </>
            )}

            {section === 'passes' && (
              /* Hackathon Registrations & Entry Passes */
              <section className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#0088E0]">
                    <Ticket size={14} /> Hackathon Passes &amp; QR Codes
                  </div>
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#10233F] mt-1 tracking-tight">
                    My Passes ({registrations.length})
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onChangeSection ? onChangeSection('profile') : (window.location.hash = '#profile')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
                >
                  <User size={13} className="text-[#0088E0]" />
                  Back to Profile
                </button>
              </div>

              {registrations.length === 0 ? (
                <div className="rounded-3xl border border-slate-200 bg-white p-8 sm:p-10 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="space-y-2 max-w-xl">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200/80 text-[11px] font-bold text-[#0088E0]">
                      <Calendar size={12} /> 19–20 December 2026
                    </div>
                    <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#10233F]">
                      No Hackathon Registrations Yet
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Register for <strong>Teklozy Hackathon 2026</strong> to generate your unique <strong>Hackathon Pass ID</strong>, team QR code, and printable entry pass.
                    </p>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 pt-1">
                      <MapPin size={13} className="text-slate-400 shrink-0" />
                      <span>Chalapathi Institute of Engineering and Technology, Guntur</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenEvents('detail')}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#0088E0] hover:bg-[#0077CC] text-white text-sm font-bold shadow-sm transition-colors cursor-pointer shrink-0"
                  >
                    Register for Hackathon <ArrowRight size={15} />
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6">
                  {registrations.map((reg) => (
                    <HackathonPassCard key={reg.id} registration={reg} />
                  ))}
                </div>
              )}
            </section>
            )}
          </>
        )}
      </main>

      <Footer
        brandName="Teklozy"
        onBackToTop={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onOpenContact={onOpenContact}
        onOpenLogin={() => onOpenLogin('login')}
        onOpenOpportunities={onOpenOpportunities}
        onOpenEvents={() => onOpenEvents('detail')}
        onOpenClubs={onOpenClubs}
        onNavigateToLevel={onScrollToLevel}
      />
    </div>
  );
};

export default ProfilePage;
