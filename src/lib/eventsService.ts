import { EventRegistration } from '../types/events';
import { getValidSession, isSupabaseConfigured } from './supabase';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

const REGISTRATIONS_STORAGE_KEY = 'teklozy_event_registrations_v2';

function loadRegistrations(): EventRegistration[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(REGISTRATIONS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

function saveRegistrations(registrations: EventRegistration[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REGISTRATIONS_STORAGE_KEY, JSON.stringify(registrations));
  } catch {
    // ignore
  }
}

/** Checks the whole form on the server, so nobody pays for a registration that cannot be saved. */
export async function checkHackathonRegistrationEligibility(form: Record<string, unknown>): Promise<void> {
  if (typeof window === 'undefined' || !isSupabaseConfigured) {
    return;
  }
  const session = await getValidSession();
  if (!session?.access_token) {
    throw new Error('Authentication required. Please log in with Google, GitHub, or email before paying.');
  }

  const response = await fetch('/api/hackathon/register', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({ ...form, checkDuplicateOnly: true }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.ok) {
    throw new Error(data.error || 'We could not check your registration. Please try again.');
  }
}

type RegistrationForm = Omit<EventRegistration, 'id' | 'createdAt' | 'updatedAt' | 'status'> & {
  termsAccepted?: boolean;
  termsVersion?: string;
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  razorpay_signature?: string;
};

export async function registerForEvent(input: RegistrationForm): Promise<EventRegistration> {
  if (!isSupabaseConfigured) throw new Error('Registration is not available right now.');

  const session = await getValidSession();
  if (!session?.access_token) {
    throw new Error('Authentication required. Please log in with Google, GitHub, or email before registering.');
  }

  const response = await fetch('/api/hackathon/register', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify(input),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.ok || !data.registration) {
    throw new Error(data.error || 'Could not complete hackathon registration. Please try again.');
  }

  const confirmedReg = data.registration as EventRegistration;
  const existing = loadRegistrations().filter((r) => r.id !== confirmedReg.id);
  saveRegistrations([confirmedReg, ...existing]);
  return confirmedReg;
}

export async function getStudentEventRegistrations(email?: string, userId?: string): Promise<EventRegistration[]> {
  const local = loadRegistrations();
  let remote: EventRegistration[] = [];

  if (isSupabaseConfigured) {
    try {
      const session = await getValidSession();
      if (session?.access_token) {
        const uid = userId || session.user.id;
        const res = await fetch(
          `${SUPABASE_URL}/rest/v1/hackathon_registrations?user_id=eq.${encodeURIComponent(uid)}&order=created_at.desc`,
          {
            headers: {
              apikey: SUPABASE_ANON_KEY,
              Authorization: `Bearer ${session.access_token}`,
            },
          }
        );
        if (res.ok) {
          const rows = await res.json();
          if (Array.isArray(rows)) {
            remote = rows.map((r: any) => {
              const [domainPart, challengePart] = String(r.track || '').split(' — ');
              return {
                id: r.registration_id || r.id,
                eventId: r.event_id || 'teklozy-hackathon-2026',
                eventTitle: r.event_title || 'Teklozy Hackathon 2026',
                studentId: r.user_id,
                fullName: r.team_leader_name || r.leader_name || '',
                email: r.email || r.leader_email || '',
                phone: r.phone || r.leader_phone || '',
                college: r.college || r.leader_college || '',
                degree: 'B.Tech / Undergraduate',
                branch: r.leader_department || '',
                currentYear: r.leader_year || '',
                location: 'Chalapathi Institute of Engineering and Technology, Guntur',
                participationType: 'Team',
                teamName: r.team_name,
                teamSize: r.team_size,
                teamMembers: r.participants || [],
                preferredDomain: domainPart || r.challenge_domain || '',
                challengeTitle: challengePart || r.challenge_name || '',
                technicalSkills: [],
                experienceLevel: 'Intermediate',
                githubUrl: r.leader_github || undefined,
                linkedinUrl: r.leader_linkedin || undefined,
                motivation: `Selected Challenge: ${challengePart || r.challenge_name || ''} (${domainPart || r.challenge_domain || ''})`,
                paymentAmount: r.total_fee,
                paymentStatus: r.payment_status,
                paymentReference: r.payment_reference || undefined,
                status: r.registration_status || r.status || 'Submitted',
                createdAt: r.created_at,
                updatedAt: r.updated_at,
              };
            });
          }
        }
      }
    } catch {
      // fallback to local cache
    }
  }

  const byId = new Map<string, EventRegistration>();
  for (const r of [...remote, ...local]) {
    if (!byId.has(r.id)) byId.set(r.id, r);
  }
  const merged = Array.from(byId.values());
  if (!email && !userId) return merged;
  return merged.filter(
    (r) =>
      (userId && r.studentId === userId) ||
      (email && r.email.toLowerCase() === email.toLowerCase()) ||
      (email && r.teamMembers?.some((m) => m.email.toLowerCase() === email.toLowerCase()))
  );
}

