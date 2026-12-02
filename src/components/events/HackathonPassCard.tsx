import React, { useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Printer,
  Copy,
  Check,
  Calendar,
  MapPin,
  Users,
  ShieldCheck,
  Crown,
  User,
  Layers,
  Building2,
} from 'lucide-react';
import logoPng from '../../assets/images/erasebg-teklozy.webp';
import { EventRegistration } from '../../types/events';
import '../../styles/pass-credential.css';

interface HackathonPassCardProps {
  registration: EventRegistration;
  compact?: boolean;
}

export interface PassParticipantEntry {
  role: string;
  name: string;
  email: string;
  phone?: string;
  college?: string;
}

export function getPassParticipants(registration: EventRegistration): PassParticipantEntry[] {
  const leader: PassParticipantEntry = {
    role: 'Team Leader',
    name: registration.fullName,
    email: registration.email,
    phone: registration.phone,
    college: registration.college,
  };

  const extraMembers: PassParticipantEntry[] = (registration.teamMembers || []).map((m, idx) => ({
    role: m.role || `Member ${idx + 2}`,
    name: m.name,
    email: m.email,
    phone: m.phone,
    college: m.college || registration.college,
  }));

  return [leader, ...extraMembers];
}

export function buildPassQrPayload(registration: EventRegistration): string {
  const participants = getPassParticipants(registration);
  return JSON.stringify({
    passId: registration.id,
    event: registration.eventTitle || 'Teklozy Hackathon 2026',
    dates: '19-20 Dec 2026',
    venue: registration.location || 'Chalapathi Institute of Engineering and Technology, Guntur',
    team: registration.teamName || registration.fullName,
    track: registration.preferredDomain,
    challenge: registration.challengeTitle || registration.motivation || '',
    status: registration.status,
    totalParticipants: participants.length,
    participants,
    registeredAt: registration.createdAt,
  });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const LaurelSprig: React.FC<{ flip?: boolean; className?: string }> = ({
  flip = false,
  className = 'w-7 h-7',
}) => (
  <svg
    className={className}
    viewBox="0 0 48 48"
    fill="none"
    style={flip ? { transform: 'scaleX(-1)' } : undefined}
    aria-hidden="true"
  >
    <path
      d="M36 40C24 35 16 25 14 10"
      stroke="#E6B866"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <ellipse cx="14" cy="11" rx="3.5" ry="6" transform="rotate(-20 14 11)" fill="#F3C978" />
    <ellipse cx="11" cy="19" rx="3.2" ry="5.5" transform="rotate(-45 11 19)" fill="#E6B866" />
    <ellipse cx="19" cy="18" rx="3.2" ry="5.5" transform="rotate(15 19 18)" fill="#F3C978" />
    <ellipse cx="14" cy="27" rx="3.2" ry="5.5" transform="rotate(-55 14 27)" fill="#E6B866" />
    <ellipse cx="22" cy="26" rx="3.2" ry="5.5" transform="rotate(10 22 26)" fill="#F3C978" />
    <ellipse cx="20" cy="34" rx="3.2" ry="5.5" transform="rotate(-65 20 34)" fill="#E6B866" />
    <ellipse cx="28" cy="33" rx="3.2" ry="5.5" transform="rotate(5 28 33)" fill="#F3C978" />
  </svg>
);

export const HackathonPassCard: React.FC<HackathonPassCardProps> = ({
  registration,
  compact = false,
}) => {
  const qrContainerRef = useRef<HTMLDivElement | null>(null);
  const [copied, setCopied] = useState(false);

  const participants = getPassParticipants(registration);
  const qrPayload = buildPassQrPayload(registration);

  const handleCopyId = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(registration.id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handlePrintPass = () => {
    const svgMarkup = qrContainerRef.current?.querySelector('svg')?.outerHTML || '';
    const printWin = window.open('', '_blank', 'width=1020,height=760');
    if (!printWin) {
      window.print();
      return;
    }

    const heroArtUrl = `${window.location.origin}/hackathon-hero.png`;
    const participantRows = participants
      .map(
        (p, idx) => `
          <div class="p-row">
            <div class="p-left">
              <div class="p-badge-icon">${idx === 0 ? '★' : '•'}</div>
              <div>
                <div class="p-name">
                  ${escapeHtml(p.name)}
                  <span class="p-role ${idx === 0 ? 'leader' : ''}">${escapeHtml(p.role)}</span>
                </div>
                <div class="p-contact">${escapeHtml(p.email)}${p.phone ? ` • ${escapeHtml(p.phone)}` : ''}</div>
              </div>
            </div>
            <div class="p-college">${escapeHtml(p.college || '—')}</div>
          </div>
        `
      )
      .join('');

    printWin.document.open();
    printWin.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Teklozy Pass - ${escapeHtml(registration.id)}</title>
  <style>
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      margin: 0;
      padding: 20px;
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
      background: #040F1E;
      color: #1e293b;
    }
    .stage {
      position: relative;
      max-width: 960px;
      margin: 0 auto;
      border-radius: 22px;
      overflow: hidden;
      background: radial-gradient(circle at 22% 28%, #123763 0%, #071A30 55%, #040F1E 100%);
      border: 2px solid #D4A95B;
      padding: 22px 24px 24px;
    }
    .statue-bg {
      position: absolute;
      inset: 0 auto 0 0;
      width: 44%;
      opacity: 0.9;
      overflow: hidden;
    }
    .statue-bg img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: 35% 15%;
      transform: scaleX(-1);
    }
    .statue-bg::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(90deg, rgba(5,19,38,0.08) 0%, rgba(5,19,38,0.5) 65%, #071A30 100%);
    }
    .top-banner { position: relative; z-index: 2; text-align: center; margin-bottom: 16px; }
    .brand-line { font-size: 14px; font-weight: 800; color: #ffffff; letter-spacing: 0.5px; }
    .hero-title { font-family: Georgia, serif; font-size: 32px; font-weight: 800; letter-spacing: 1.8px; color: #F4CA76; margin: 4px 0 6px; }
    .cred-pill { display: inline-block; padding: 4px 16px; border-radius: 9999px; background: rgba(212,169,91,0.18); border: 1px solid rgba(243,201,120,0.65); color: #FCE6B4; font-size: 10px; font-weight: 800; letter-spacing: 2px; text-transform: uppercase; }
    .ticket-wrap { position: relative; z-index: 2; width: min(100%, 760px); margin-left: auto; }
    .ticket-grid { display: grid; grid-template-columns: 1fr 225px; border-radius: 18px; overflow: hidden; border: 2px solid #D4A95B; }
    .parchment { background: linear-gradient(145deg, #FCF8EE 0%, #F4E8D2 100%); padding: 18px 20px; border-right: 2px dashed rgba(145,108,45,0.55); }
    .pass-id-box { text-align: center; border: 1.5px solid #CFA152; background: rgba(255,255,255,0.85); border-radius: 12px; padding: 9px 14px; margin-bottom: 12px; }
    .pass-id-label { font-size: 10px; font-weight: 800; letter-spacing: 2px; color: #7F5B1E; text-transform: uppercase; }
    .pass-id-value { font-family: Georgia, serif; font-size: 24px; font-weight: 800; letter-spacing: 1px; color: #091B32; margin-top: 2px; }
    .meta-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 10px 0; border-top: 1px solid rgba(180,140,74,0.3); border-bottom: 1px solid rgba(180,140,74,0.3); margin-bottom: 10px; }
    .meta-k { font-size: 10px; font-weight: 800; letter-spacing: 1px; color: #785B2A; text-transform: uppercase; }
    .meta-v { font-family: Georgia, serif; font-size: 16px; font-weight: 700; color: #0B1B30; margin-top: 2px; }
    .roster-head { font-size: 10.5px; font-weight: 800; letter-spacing: 1px; color: #785B2A; text-transform: uppercase; margin-bottom: 8px; }
    .p-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; background: rgba(255,255,255,0.72); border: 1px solid rgba(180,140,74,0.28); border-radius: 10px; padding: 7px 10px; margin-bottom: 6px; }
    .p-left { display: flex; align-items: center; gap: 8px; }
    .p-badge-icon { width: 24px; height: 24px; border-radius: 9999px; background: #F3D999; color: #785312; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 800; }
    .p-name { font-size: 12.5px; font-weight: 800; color: #0B1B30; }
    .p-role { font-size: 10px; font-weight: 700; padding: 2px 7px; border-radius: 9999px; background: #E2E8F0; color: #334155; margin-left: 6px; }
    .p-role.leader { background: #F3D999; color: #6B4B12; }
    .p-contact { font-size: 11px; color: #475569; margin-top: 2px; }
    .p-college { font-size: 11px; font-weight: 600; color: #334155; text-align: right; }
    .bottom-strip { display: flex; justify-content: space-between; gap: 10px; padding-top: 10px; margin-top: 8px; border-top: 1px solid rgba(180,140,74,0.3); font-size: 11px; font-weight: 700; color: #1E293B; }
    .qr-stub { background: linear-gradient(180deg, #092445 0%, #051428 100%); padding: 16px; display: flex; flex-direction: column; align-items: center; justify-content: space-between; text-align: center; color: #F7DDA4; }
    .crest { width: 38px; height: 38px; border-radius: 9999px; border: 2px solid #D4A95B; display: flex; align-items: center; justify-content: center; font-family: Georgia, serif; font-weight: 800; font-size: 18px; color: #F3C978; background: rgba(212,169,91,0.14); }
    .qr-frame { background: #ffffff; padding: 9px; border-radius: 12px; border: 2px solid #D4A95B; }
    .qr-frame svg { width: 146px; height: 146px; display: block; }
    .verified-pill { padding: 6px 14px; border-radius: 10px; border: 1px solid #D4A95B; background: rgba(212,169,91,0.16); font-size: 10.5px; font-weight: 800; letter-spacing: 1.4px; color: #F7DDA4; text-transform: uppercase; }
    @media print {
      @page { size: landscape; margin: 8mm; }
      body { background: #040F1E; padding: 0; }
    }
  </style>
</head>
<body>
  <div class="stage">
    <div class="statue-bg"><img src="${heroArtUrl}" alt="" /></div>
    <div class="top-banner">
      <div class="brand-line">Teklozy</div>
      <div class="hero-title">HACKATHON 2026</div>
      <div class="cred-pill">Official Participant Credential</div>
    </div>
    <div class="ticket-wrap">
      <div class="ticket-grid">
        <div class="parchment">
          <div class="pass-id-box">
            <div class="pass-id-label">Pass ID</div>
            <div class="pass-id-value">${escapeHtml(registration.id)}</div>
          </div>
          <div class="meta-pair">
            <div>
              <div class="meta-k">Team</div>
              <div class="meta-v">${escapeHtml(registration.teamName || registration.fullName)}</div>
            </div>
            <div>
              <div class="meta-k">Track</div>
              <div class="meta-v">${escapeHtml(registration.preferredDomain)}</div>
            </div>
          </div>
          <div class="roster-head">Participants (${participants.length})</div>
          ${participantRows}
          <div class="bottom-strip">
            <span>19–20 Dec 2026</span>
            <span>Chalapathi Institute, Guntur</span>
            <span>In-person</span>
          </div>
        </div>
        <div class="qr-stub">
          <div class="crest">T</div>
          <div class="qr-frame">${svgMarkup}</div>
          <div class="verified-pill">Verified Entry</div>
        </div>
      </div>
    </div>
  </div>
  <script>
    window.onload = function() {
      window.focus();
      setTimeout(function() { window.print(); }, 300);
    };
  </script>
</body>
</html>`);
    printWin.document.close();
  };

  return (
    <div className="tk-cred-wrapper space-y-3">
      <div className="tk-cred-stage">
        {/* Left Classical Statue & Arch Artwork (mirrored so statue faces credential) */}
        {!compact && (
          <div className="tk-cred-statue-bg" aria-hidden="true">
            <img src="/hackathon-hero.png" alt="" />
          </div>
        )}

        {/* Top Classical Event Title & Laurels */}
        <div className="tk-cred-header">
          <div className="tk-cred-brand-row">
            <span className="tk-cred-hairline" />
            <img src={logoPng} alt="Teklozy" className="w-5 h-5 object-contain" />
            <span className="text-sm font-extrabold tracking-tight text-white">
              Tek<span className="text-[#38BDF8]">lozy</span>
            </span>
            <span className="tk-cred-hairline" />
          </div>

          <div className="tk-cred-title-row">
            <LaurelSprig className="w-7 h-7 sm:w-9 sm:h-9 shrink-0" />
            <h3 className="tk-cred-title">HACKATHON 2026</h3>
            <LaurelSprig flip className="w-7 h-7 sm:w-9 sm:h-9 shrink-0" />
          </div>

          <div className="tk-cred-subpill">
            Official Participant Credential
          </div>
        </div>

        {/* Offset Ticket Container (leaves left statue visible on desktop) */}
        <div className={`tk-cred-ticket-area ${!compact ? 'with-statue-offset' : ''}`}>
          <div className="tk-cred-ticket">
            {/* LEFT: Ivory Marble Parchment Panel */}
            <div className="tk-cred-parchment">
              {/* Pass ID Plaque */}
              <div className="tk-cred-passid-plaque">
                <div className="tk-cred-passid-label">
                  <span>Pass ID</span>
                </div>
                <div className="tk-cred-passid-val">{registration.id}</div>
              </div>

              {/* Team & Track Row */}
              <div className="grid grid-cols-2 gap-3 py-2 border-y border-[#B48C4A]/30">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#F4E3BD]/80 text-[#7F5B1E] flex items-center justify-center shrink-0">
                    <Users size={16} />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[9.5px] font-extrabold uppercase tracking-wider text-[#785B2A]">
                      Team
                    </span>
                    <span
                      className="block text-sm sm:text-base font-bold text-[#091B32] truncate"
                      style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                    >
                      {registration.teamName || registration.fullName}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 min-w-0 border-l border-[#B48C4A]/30 pl-3">
                  <div className="w-8 h-8 rounded-lg bg-[#F4E3BD]/80 text-[#7F5B1E] flex items-center justify-center shrink-0">
                    <Layers size={16} />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[9.5px] font-extrabold uppercase tracking-wider text-[#785B2A]">
                      Track
                    </span>
                    <span
                      className="block text-sm sm:text-base font-bold text-[#091B32] truncate"
                      style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                    >
                      {registration.preferredDomain}
                    </span>
                  </div>
                </div>
              </div>

              {/* Participants Roster (Supports 1 to 4 members cleanly) */}
              <div>
                <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#785B2A] mb-1.5">
                  <Users size={12} />
                  <span>Participants ({participants.length})</span>
                </div>
                <div className="space-y-1.5">
                  {participants.map((p, idx) => (
                    <div
                      key={`${p.email}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#B48C4A]/30 bg-white/75 px-3 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                            idx === 0
                              ? 'bg-[#F3D999] text-[#6B4B12]'
                              : 'bg-slate-200/80 text-slate-600'
                          }`}
                        >
                          {idx === 0 ? <Crown size={13} /> : <User size={13} />}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-extrabold text-[#091B32]">{p.name}</span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                idx === 0
                                  ? 'bg-[#F3D999] text-[#6B4B12]'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {p.role}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600 truncate max-w-[260px] sm:max-w-[340px]">
                            {p.email}{p.phone ? ` • ${p.phone}` : ''}
                          </div>
                        </div>
                      </div>
                      {p.college && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 truncate max-w-[165px]">
                          <Building2 size={12} className="text-[#8B6524] shrink-0" />
                          <span className="truncate">{p.college}</span>
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Bottom Venue & Date Strip */}
              <div className="pt-2 border-t border-[#B48C4A]/30 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-[#1E293B]">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar size={12} className="text-[#8B6524]" /> 19–20 Dec 2026
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={12} className="text-[#8B6524]" /> Chalapathi Institute, Guntur
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Layers size={12} className="text-[#8B6524]" /> In-person
                </span>
              </div>
            </div>

            {/* RIGHT: Detachable Dark-Navy QR Stub */}
            <div className="tk-cred-stub">
              <div className="tk-cred-notch-top" aria-hidden="true" />
              <div className="tk-cred-notch-bottom" aria-hidden="true" />

              {/* Gold T Laurel Crest */}
              <div className="flex items-center gap-1">
                <LaurelSprig className="w-5 h-5" />
                <div
                  className="w-9 h-9 rounded-full border-2 border-[#D4A95B] bg-[#D4A95B]/15 flex items-center justify-center text-base font-extrabold text-[#F3C978] shadow-[0_0_16px_rgba(243,201,120,0.28)]"
                  style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                >
                  T
                </div>
                <LaurelSprig flip className="w-5 h-5" />
              </div>

              {/* Real Dynamic QR Code */}
              <div ref={qrContainerRef} className="tk-cred-qr-frame">
                <QRCodeSVG
                  value={qrPayload}
                  size={compact ? 116 : 142}
                  level="M"
                  includeMargin={false}
                  bgColor="#FFFFFF"
                  fgColor="#071A30"
                />
              </div>

              {/* Verified Entry Seal */}
              <div className="w-full space-y-1.5">
                <div className="inline-flex items-center justify-center gap-1.5 w-full px-3 py-1.5 rounded-xl border border-[#D4A95B]/80 bg-[#D4A95B]/15 text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[#FCE6B4]">
                  <ShieldCheck size={13} className="text-[#F3C978]" />
                  Verified Entry
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Screen-only Action Bar (Copy Pass ID + Print Pass) */}
      <div className="tk-cred-actions-bar flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="text-xs text-slate-500">
          Present this credential QR at check-in on <strong>19 Dec 2026</strong>.
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyId}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
          >
            {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
            {copied ? 'Copied ID' : 'Copy Pass ID'}
          </button>
          <button
            type="button"
            onClick={handlePrintPass}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#071A30] hover:bg-[#102E4F] text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
          >
            <Printer size={13} />
            Print Pass
          </button>
        </div>
      </div>
    </div>
  );
};

export default HackathonPassCard;
