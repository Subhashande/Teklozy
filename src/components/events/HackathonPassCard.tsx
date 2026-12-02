import React, { useId, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Printer,
  Copy,
  Check,
  Download,
  Info,
  Calendar,
  MapPin,
  Users,
  ShieldCheck,
  Crown,
  User,
  Layers,
  Building2,
  Mail,
  Sprout,
  HeartPulse,
  Landmark,
  Phone,
} from 'lucide-react';
import logoPng from '../../assets/images/erasebg-teklozy.webp';
import { EventRegistration } from '../../types/events';
import '../../styles/pass-credential.css';

interface HackathonPassCardProps {
  registration: EventRegistration;
  compact?: boolean;
  actionsOnTop?: boolean;
  extraActions?: React.ReactNode;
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
}) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `tkGoldLeaf-${uid}`;
  return (
    <svg
      className={className}
      viewBox="0 0 72 72"
      fill="none"
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="8" y1="8" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF2BF" />
          <stop offset="45%" stopColor="#E5B24C" />
          <stop offset="100%" stopColor="#946216" />
        </linearGradient>
      </defs>
      <path
        d="M60 62C28 56 13 36 22 8"
        stroke={`url(#${gradId})`}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path d="M19 6C14 13 14 20 19 24C24 20 24 13 19 6Z" fill={`url(#${gradId})`} stroke="#8A5D16" strokeWidth="0.35" />
      <path d="M9 17C9 24 13 29 20 30C21 24 16 19 9 17Z" fill={`url(#${gradId})`} stroke="#8A5D16" strokeWidth="0.35" />
      <path d="M28 16C22 19 21 26 25 30C30 27 31 20 28 16Z" fill={`url(#${gradId})`} stroke="#8A5D16" strokeWidth="0.35" />
      <path d="M10 29C11 36 17 41 24 41C23 35 17 30 10 29Z" fill={`url(#${gradId})`} stroke="#8A5D16" strokeWidth="0.35" />
      <path d="M31 27C25 30 25 37 30 41C36 37 36 30 31 27Z" fill={`url(#${gradId})`} stroke="#8A5D16" strokeWidth="0.35" />
      <path d="M15 42C17 48 24 51 31 50C29 44 22 41 15 42Z" fill={`url(#${gradId})`} stroke="#8A5D16" strokeWidth="0.35" />
      <path d="M38 39C33 42 33 49 39 51C44 48 44 41 38 39Z" fill={`url(#${gradId})`} stroke="#8A5D16" strokeWidth="0.35" />
      <path d="M24 51C28 57 36 59 43 57C39 51 31 49 24 51Z" fill={`url(#${gradId})`} stroke="#8A5D16" strokeWidth="0.35" />
      <path d="M46 49C42 53 43 59 49 60C53 56 52 50 46 49Z" fill={`url(#${gradId})`} stroke="#8A5D16" strokeWidth="0.35" />
    </svg>
  );
};

const CrestWreath: React.FC = () => {
  const uid = useId().replace(/:/g, '');
  const gId = `tkCrestGold-${uid}`;
  return (
    <svg className="tk-cred-crest-wreath" viewBox="0 0 110 68" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={gId} x1="10" y1="8" x2="100" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF2BF" />
          <stop offset="50%" stopColor="#E5B24C" />
          <stop offset="100%" stopColor="#9A6818" />
        </linearGradient>
      </defs>
      {/* Left curved branch */}
      <path d="M52 58C32 54 18 40 22 14" stroke={`url(#${gId})`} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M22 10C17 16 17 22 22 25C26 21 26 15 22 10Z" fill={`url(#${gId})`} />
      <path d="M14 21C14 27 18 32 24 32C24 26 20 22 14 21Z" fill={`url(#${gId})`} />
      <path d="M29 20C24 23 24 29 28 32C32 29 33 23 29 20Z" fill={`url(#${gId})`} />
      <path d="M16 34C18 40 23 43 29 42C28 37 22 33 16 34Z" fill={`url(#${gId})`} />
      <path d="M33 32C28 35 28 41 33 43C38 40 37 34 33 32Z" fill={`url(#${gId})`} />
      <path d="M24 46C28 51 35 53 41 50C38 45 31 44 24 46Z" fill={`url(#${gId})`} />
      <path d="M40 44C36 48 37 54 43 55C47 51 46 45 40 44Z" fill={`url(#${gId})`} />
      {/* Right mirrored branch */}
      <g transform="translate(110, 0) scale(-1, 1)">
        <path d="M52 58C32 54 18 40 22 14" stroke={`url(#${gId})`} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M22 10C17 16 17 22 22 25C26 21 26 15 22 10Z" fill={`url(#${gId})`} />
        <path d="M14 21C14 27 18 32 24 32C24 26 20 22 14 21Z" fill={`url(#${gId})`} />
        <path d="M29 20C24 23 24 29 28 32C32 29 33 23 29 20Z" fill={`url(#${gId})`} />
        <path d="M16 34C18 40 23 43 29 42C28 37 22 33 16 34Z" fill={`url(#${gId})`} />
        <path d="M33 32C28 35 28 41 33 43C38 40 37 34 33 32Z" fill={`url(#${gId})`} />
        <path d="M24 46C28 51 35 53 41 50C38 45 31 44 24 46Z" fill={`url(#${gId})`} />
        <path d="M40 44C36 48 37 54 43 55C47 51 46 45 40 44Z" fill={`url(#${gId})`} />
      </g>
    </svg>
  );
};

const TicketSilhouetteSvg: React.FC = () => {
  const uid = useId().replace(/:/g, '');
  const borderGradId = `tkBorder-${uid}`;
  const pathD =
    'M 22,2 L 734,2 C 739,2 741,14 750,14 C 759,14 761,2 766,2 L 978,2 A 20,20 0 0 1 998,22 L 998,398 A 20,20 0 0 1 978,418 L 766,418 C 761,418 759,406 750,406 C 741,406 739,418 734,418 L 22,418 A 20,20 0 0 1 2,398 L 2,22 A 20,20 0 0 1 22,2 Z';
  return (
    <svg
      className="tk-cred-silhouette-svg"
      viewBox="0 0 1000 420"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <clipPath id="tk-pass-ticket-clip" clipPathUnits="objectBoundingBox">
          <path d={pathD} transform="scale(0.001, 0.00238095238)" />
        </clipPath>
        <linearGradient id={borderGradId} x1="0" y1="0" x2="1000" y2="420" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C9943D" />
          <stop offset="22%" stopColor="#FFEFA8" />
          <stop offset="50%" stopColor="#C9943D" />
          <stop offset="76%" stopColor="#FFF0B2" />
          <stop offset="100%" stopColor="#A87424" />
        </linearGradient>
      </defs>
      <path
        d={pathD}
        fill="none"
        stroke={`url(#${borderGradId})`}
        strokeWidth="3.5"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
};

const CornerFlourish: React.FC<{ pos: 'tl' | 'tr' | 'bl' | 'br' }> = ({ pos }) => {
  const transforms: Record<'tl' | 'tr' | 'bl' | 'br', string> = {
    tl: '',
    tr: 'scaleX(-1)',
    bl: 'scaleY(-1)',
    br: 'scale(-1, -1)',
  };
  return (
    <svg
      className={`tk-cred-flourish ${pos}`}
      viewBox="0 0 40 40"
      fill="none"
      style={transforms[pos] ? { transform: transforms[pos] } : undefined}
      aria-hidden="true"
    >
      <path
        d="M3 32V12C3 7 7 3 12 3H32"
        stroke="#C9943D"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M8 22C8 13 13 8 22 8"
        stroke="#E6B866"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <circle cx="9" cy="9" r="2.2" fill="#F5C66B" />
    </svg>
  );
};

const LAUREL_LEAVES = (() => {
  const P = [[46, 126], [14, 100], [8, 50], [34, 4]];
  const pt = (t: number) => {
    const u = 1 - t;
    const x = u ** 3 * P[0][0] + 3 * u * u * t * P[1][0] + 3 * u * t * t * P[2][0] + t ** 3 * P[3][0];
    const y = u ** 3 * P[0][1] + 3 * u * u * t * P[1][1] + 3 * u * t * t * P[2][1] + t ** 3 * P[3][1];
    return [x, y];
  };
  const leaves: { x: number; y: number; r: number; k: number }[] = [];
  for (let i = 0; i < 9; i++) {
    const t = 0.1 + i * 0.1;
    const [x, y] = pt(t);
    const [x2, y2] = pt(t + 0.02);
    const ang = (Math.atan2(y2 - y, x2 - x) * 180) / Math.PI;
    const k = 1 - i * 0.045;
    leaves.push({ x, y, r: ang - 55, k }, { x, y, r: ang + 55, k });
  }
  return leaves;
})();

const LaurelBranch: React.FC<{ flip?: boolean; className?: string }> = ({ flip = false, className }) => (
  <svg
    className={className}
    viewBox="0 0 60 130"
    fill="none"
    style={flip ? { transform: 'scaleX(-1)' } : undefined}
    aria-hidden="true"
  >
    <path d="M46 126C14 100 8 50 34 4" stroke="#E6B866" strokeWidth="2.2" strokeLinecap="round" />
    {LAUREL_LEAVES.map((l, i) => (
      <ellipse
        key={i}
        cx={0}
        cy={-7 * l.k}
        rx={4.2 * l.k}
        ry={8.5 * l.k}
        transform={`translate(${l.x} ${l.y}) rotate(${l.r + 90})`}
        fill={i % 2 ? '#E6B866' : '#F3C978'}
      />
    ))}
  </svg>
);

const getTrackStyle = (track?: string): { tone: string; Icon: React.ElementType } => {
  const t = (track || '').toLowerCase();
  if (t.includes('agri')) return { tone: 'green', Icon: Sprout };
  if (t.includes('med') || t.includes('health')) return { tone: 'red', Icon: HeartPulse };
  if (t.includes('fin')) return { tone: 'gold', Icon: Landmark };
  return { tone: 'blue', Icon: Layers };
};

export const HackathonPassCard: React.FC<HackathonPassCardProps> = ({
  registration,
  compact = false,
  actionsOnTop = false,
  extraActions,
}) => {
  const qrContainerRef = useRef<HTMLDivElement | null>(null);
  const [copied, setCopied] = useState(false);

  const trackStyle = getTrackStyle(registration.preferredDomain);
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

    const heroArtUrl = `${window.location.origin}/pass-statue.jpg`;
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

  const handleDownloadPass = async () => {
    try {
      const svgEl = qrContainerRef.current?.querySelector('svg');
      if (!svgEl) {
        handlePrintPass();
        return;
      }

      const canvas = document.createElement('canvas');
      canvas.width = 1500;
      canvas.height = 760;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        handlePrintPass();
        return;
      }

      const loadImage = (src: string) =>
        new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = src;
        });

      // Base warm ivory card
      const grad = ctx.createLinearGradient(0, 0, 1120, 760);
      grad.addColorStop(0, '#FDF9EF');
      grad.addColorStop(1, '#F2E5CB');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1130, 760);

      // Left statue art
      try {
        const statueImg = await loadImage('/pass-statue.jpg');
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, 320, 760);
        ctx.clip();
        const scale = Math.max(320 / statueImg.width, 760 / statueImg.height);
        const w = statueImg.width * scale;
        const h = statueImg.height * scale;
        ctx.drawImage(statueImg, (320 - w) / 2, 0, w, h);
        const fade = ctx.createLinearGradient(210, 0, 320, 0);
        fade.addColorStop(0, 'rgba(251, 245, 232, 0)');
        fade.addColorStop(1, 'rgba(251, 245, 232, 1)');
        ctx.fillStyle = fade;
        ctx.fillRect(210, 0, 110, 760);
        ctx.restore();
      } catch {
        // Proceed without statue image if blocked
      }

      // Right dark-navy QR stub
      const stubGrad = ctx.createLinearGradient(1130, 0, 1130, 760);
      stubGrad.addColorStop(0, '#0B284D');
      stubGrad.addColorStop(1, '#041224');
      ctx.fillStyle = stubGrad;
      ctx.fillRect(1130, 0, 370, 760);

      // Gold outer border + dashed tear line
      ctx.strokeStyle = '#D4A95B';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, 1494, 754);

      ctx.save();
      ctx.setLineDash([8, 8]);
      ctx.strokeStyle = '#D4A95B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(1130, 12);
      ctx.lineTo(1130, 748);
      ctx.stroke();
      ctx.restore();

      // Header
      ctx.fillStyle = '#0A1E38';
      ctx.font = 'bold 26px Georgia, serif';
      ctx.fillText('Teklozy  |  HACKATHON 2026', 360, 78);

      ctx.fillStyle = '#E6B866';
      ctx.fillRect(360, 96, 330, 34);
      ctx.fillStyle = '#2B1B04';
      ctx.font = 'bold 14px Segoe UI, sans-serif';
      ctx.fillText('OFFICIAL PARTICIPANT PASS', 392, 118);

      // Pass ID
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(360, 155, 730, 98);
      ctx.strokeStyle = '#D4A95B';
      ctx.lineWidth = 2;
      ctx.strokeRect(360, 155, 730, 98);
      ctx.fillStyle = '#856022';
      ctx.font = 'bold 13px Segoe UI, sans-serif';
      ctx.fillText('PASS ID', 385, 184);
      ctx.fillStyle = '#091B32';
      ctx.font = 'bold 36px Georgia, serif';
      ctx.fillText(registration.id, 385, 228);

      // Team & Track
      ctx.fillStyle = '#785B2A';
      ctx.font = 'bold 13px Segoe UI, sans-serif';
      ctx.fillText('TEAM', 360, 294);
      ctx.fillText('TRACK', 730, 294);
      ctx.fillStyle = '#0B1B30';
      ctx.font = 'bold 24px Georgia, serif';
      ctx.fillText(registration.teamName || registration.fullName, 360, 326);
      ctx.fillText(registration.preferredDomain || 'Open Innovation', 730, 326);

      // Participants
      ctx.fillStyle = '#785B2A';
      ctx.font = 'bold 14px Segoe UI, sans-serif';
      ctx.fillText(`TEAM MEMBERS (${participants.length})`, 360, 384);
      participants.slice(0, 4).forEach((p, idx) => {
        const y = 404 + idx * 66;
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillRect(360, y, 730, 56);
        ctx.strokeStyle = 'rgba(180,140,74,0.4)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(360, y, 730, 56);
        ctx.fillStyle = '#0B1B30';
        ctx.font = 'bold 17px Segoe UI, sans-serif';
        ctx.fillText(`${p.name} (${p.role})`, 380, y + 25);
        ctx.fillStyle = '#475569';
        ctx.font = '13px Segoe UI, sans-serif';
        ctx.fillText(`${p.email}${p.phone ? ` • ${p.phone}` : ''}`, 380, y + 44);
        ctx.fillStyle = '#1E293B';
        ctx.font = 'bold 13px Segoe UI, sans-serif';
        ctx.fillText(p.college || '', 900, y + 34);
      });

      // Bottom strip
      ctx.fillStyle = '#1E293B';
      ctx.font = 'bold 15px Segoe UI, sans-serif';
      ctx.fillText('19–20 Dec 2026   •   Chalapathi Institute, Guntur   •   In-person', 360, 712);

      // QR Code on stub
      const svgData = new XMLSerializer().serializeToString(svgEl);
      const svgUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgData)}`;
      const qrImg = await loadImage(svgUrl);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(1195, 210, 240, 240);
      ctx.strokeStyle = '#D4A95B';
      ctx.lineWidth = 4;
      ctx.strokeRect(1195, 210, 240, 240);
      ctx.drawImage(qrImg, 1211, 226, 208, 208);

      ctx.fillStyle = '#F7DDA4';
      ctx.font = 'bold 28px Georgia, serif';
      ctx.fillText('T', 1304, 140);
      ctx.font = 'bold 15px Segoe UI, sans-serif';
      ctx.fillText('SCAN FOR ENTRY', 1244, 505);
      ctx.strokeStyle = '#D4A95B';
      ctx.lineWidth = 2;
      ctx.strokeRect(1210, 548, 210, 48);
      ctx.fillText('VERIFIED ENTRY', 1244, 578);

      const link = document.createElement('a');
      link.download = `Teklozy-Pass-${registration.id}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch {
      handlePrintPass();
    }
  };

  const actionBar = actionsOnTop ? (
    <div className="tk-cred-actions-bar tk-cred-actions-top flex flex-wrap items-center justify-between gap-2 px-1">
      <div className="tk-cred-action-row flex items-center gap-2 w-full sm:w-auto">
        {extraActions}
        <button
          type="button"
          onClick={handleCopyId}
          aria-label="Copy Pass ID"
          className="inline-flex flex-1 sm:flex-none justify-center items-center whitespace-nowrap gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
        >
          {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
          {copied ? 'Copied' : 'Copy ID'}
        </button>
        <button
          type="button"
          onClick={handleDownloadPass}
          className="inline-flex flex-1 sm:flex-none justify-center items-center whitespace-nowrap gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
        >
          <Download size={14} />
          Download
        </button>
        <button
          type="button"
          onClick={handlePrintPass}
          className="inline-flex flex-1 sm:flex-none justify-center items-center whitespace-nowrap gap-1.5 px-4 py-2 rounded-full bg-[#071A30] hover:bg-[#102E4F] text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
        >
          <Printer size={14} />
          Print
        </button>
      </div>
    </div>
  ) : (
    <div className="tk-cred-actions-bar tk-cred-actions-bottom">
      <div className="tk-cred-checkin-note">
        <Info size={14} className="shrink-0 text-slate-500" />
        <span>
          Present this credential QR at check-in on <strong>19 Dec 2026</strong>.
        </span>
      </div>
      <div className="tk-cred-action-grid">
        {extraActions}
        <button
          type="button"
          onClick={handleDownloadPass}
          className="tk-cred-btn-primary"
        >
          <Download size={15} />
          Download Pass
        </button>
        <div className="tk-cred-btn-pair">
          <button
            type="button"
            onClick={handleCopyId}
            aria-label="Copy Pass ID"
            className="tk-cred-btn-secondary"
          >
            {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
            {copied ? 'Copied ID' : 'Copy Pass ID'}
          </button>
          <button
            type="button"
            onClick={handlePrintPass}
            className="tk-cred-btn-secondary"
          >
            <Printer size={14} />
            Print Pass
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className={`tk-cred-wrapper space-y-2.5 ${compact ? 'tk-cred-compact' : ''}`}>
      {actionsOnTop && actionBar}
      <div className="tk-cred-stage">
        <TicketSilhouetteSvg />
        <div className="tk-cred-ticket">
          <div className="tk-cred-main">
            <CornerFlourish pos="tl" />
            <CornerFlourish pos="bl" />
            <div className="tk-cred-marble-veins" aria-hidden="true" />
            <div className="tk-cred-statue-bg" aria-hidden="true">
              <img src="/pass-statue-arch.png" alt="" />
            </div>

            <div className="tk-cred-header">
              <div className="tk-cred-brand-row">
                <img src="/pass-teklozy-logo.png" alt="Teklozy" className="tk-cred-brand-img" />
                <div className="tk-cred-brand-mobile">
                  <img src={logoPng} alt="Teklozy" className="w-6 h-6 object-contain" />
                  <span className="tk-cred-brand">
                    Tek<span className="tk-cred-brand-accent">lozy</span>
                  </span>
                </div>
              </div>
              <div className="tk-cred-title-cluster">
                <img
                  src="/pass-header-title.png"
                  alt="HACKATHON 2026 — Official Participant Pass"
                  className="tk-cred-title-img"
                />
                <div className="tk-cred-title-mobile">
                  <LaurelSprig className="tk-cred-laurel" />
                  <div className="tk-cred-titlebox">
                    <h3 className="tk-cred-title">
                      HACKATHON <em>2026</em>
                    </h3>
                    <div className="tk-cred-subpill">
                      <span className="tk-cred-subpill-gem" aria-hidden="true">◆</span>
                      Official Participant Pass
                      <span className="tk-cred-subpill-gem" aria-hidden="true">◆</span>
                    </div>
                  </div>
                  <LaurelSprig flip className="tk-cred-laurel" />
                </div>
              </div>
            </div>

            <div className="tk-cred-parchment">
              <div className="tk-cred-passid-row">
                <div className="min-w-0">
                  <div className="tk-cred-passid-label">
                    <LaurelSprig className="tk-cred-passid-laurel" />
                    <span>Pass ID</span>
                    <LaurelSprig flip className="tk-cred-passid-laurel" />
                  </div>
                  <div className="tk-cred-passid-val">{registration.id}</div>
                </div>
                <button type="button" onClick={handleCopyId} className="tk-cred-copy-btn" aria-label="Copy Pass ID">
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                </button>
              </div>

              <div className="tk-cred-meta">
                <div className="tk-cred-meta-item">
                  <span className="tk-cred-ico blue"><Users size={20} /></span>
                  <div className="min-w-0">
                    <span className="tk-cred-k">Team</span>
                    <span className="tk-cred-v">{registration.teamName || registration.fullName}</span>
                  </div>
                </div>
                <div className="tk-cred-meta-item">
                  <span className={`tk-cred-ico ${trackStyle.tone}`}><trackStyle.Icon size={20} /></span>
                  <div className="min-w-0">
                    <span className="tk-cred-k">Track</span>
                    <span className="tk-cred-v">{registration.preferredDomain}</span>
                  </div>
                </div>
              </div>

              <div className="tk-cred-roster-head">
                <span>Team Members ({participants.length})</span>
                <i />
              </div>
              <div className="tk-cred-roster">
                {participants.map((p, idx) => (
                  <div key={`${p.email}-${idx}`} className="tk-cred-member">
                    <span className={`tk-cred-avatar ${idx === 0 ? 'lead' : ''}`}>
                      {idx === 0 ? <Crown size={16} /> : <User size={16} />}
                    </span>
                    <div className="tk-cred-member-main">
                      <div className="tk-cred-member-top">
                        <b>{p.name}</b>
                        <span className={`tk-cred-role ${idx === 0 ? 'lead' : ''}`}>{p.role}</span>
                      </div>
                      <div className="tk-cred-contact">
                        <span><Mail size={12} />{p.email}</span>
                        {p.phone && <span><Phone size={12} />{p.phone}</span>}
                      </div>
                    </div>
                    {p.college && (
                      <div className="tk-cred-college">
                        <Building2 size={16} />
                        <span>{p.college}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="tk-cred-info">
                <div>
                  <span className="tk-cred-ico sm"><Calendar size={16} /></span>
                  <span>19 – 20 Dec 2026</span>
                </div>
                <div>
                  <span className="tk-cred-ico sm"><MapPin size={16} /></span>
                  <span>Chalapathi Institute, Guntur</span>
                </div>
                <div>
                  <span className="tk-cred-ico sm"><Layers size={16} /></span>
                  <span>In-person</span>
                </div>
              </div>
            </div>
          </div>

          <div className="tk-cred-stub">
              <div className="tk-cred-stub-inner-frame" aria-hidden="true">
                <CornerFlourish pos="tr" />
                <CornerFlourish pos="br" />
              </div>
              <div className="tk-cred-notch left" aria-hidden="true" />
              <div className="tk-cred-notch right" aria-hidden="true" />
              <div className="tk-cred-crest-row">
                <img src="/pass-t-crest.png" alt="" className="tk-cred-crest-img" aria-hidden="true" />
                <div className="tk-cred-crest tk-cred-crest-mobile" aria-hidden="true">
                  <CrestWreath />
                  <span className="tk-cred-crest-circle">T</span>
                </div>
              </div>
              <div className="tk-cred-qr-wrap">
                <i className="c tl" /><i className="c tr" /><i className="c bl" /><i className="c br" />
                <div ref={qrContainerRef} className="tk-cred-qr-frame">
                  <QRCodeSVG value={qrPayload} size={160} level="L" includeMargin={false} bgColor="#FFFFFF" fgColor="#071A30" />
                </div>
              </div>
              <div className="tk-cred-stub-info">
                <div className="tk-cred-scan">Scan for entry</div>
                <div className="tk-cred-star-line" aria-hidden="true">
                  <span className="tk-cred-star-diamond">✦</span>
                </div>
                <div className="tk-cred-verified">
                  <span className="tk-cred-verified-seal" aria-hidden="true">
                    <ShieldCheck size={14} />
                  </span>
                  Verified Entry
                </div>
              </div>
            </div>
        </div>
      </div>

      {!actionsOnTop && actionBar}
    </div>
  );
};

export default HackathonPassCard;
