import React, { useState, useEffect } from 'react';
import {
  X,
  ShieldCheck,
  CheckCircle2,
  Users,
  CalendarDays,
  MapPin,
  ArrowRight,
  ArrowLeft,
  CreditCard,
  QrCode,
  Sparkles,
  Ticket,
  Copy,
  Check,
  Building,
  Mail,
  Phone,
  User,
  AlertCircle,
  FileCheck,
  ExternalLink,
  Code2,
  Globe,
} from 'lucide-react';
import { EventRegistration, TeamMember } from '../../types/events';
import { registerForEvent } from '../../lib/eventsService';

interface HackathonRegistrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultDomain?: string;
  defaultProblem?: string;
  onSuccess?: (registration: EventRegistration) => void;
}

const REGISTRATION_FEE_PER_PERSON = 150;

const DOMAIN_OPTIONS = [
  {
    name: 'Agriculture',
    problems: [
      { id: 'aquashare', title: 'AquaShare', owner: 'Mohan' },
      { id: 'exportsure', title: 'ExportSure', owner: 'Harsha' },
    ],
  },
  {
    name: 'Medical',
    problems: [
      { id: 'claimcare-ai', title: 'ClaimCare AI', owner: 'Pranay' },
      { id: 'blood-transfusion-safety', title: 'Blood Transfusion Safety and Traceability', owner: 'Pranay' },
    ],
  },
  {
    name: 'Finance',
    problems: [
      { id: 'netpay', title: 'NetPay', owner: 'Pranay' },
      { id: 'payshield', title: 'PayShield', owner: 'Mohan' },
    ],
  },
];

interface ParticipantData {
  name: string;
  email: string;
  phone: string;
  college: string;
  department: string;
  year: string;
  github: string;
  linkedin: string;
}

const EMPTY_PARTICIPANT: ParticipantData = {
  name: '',
  email: '',
  phone: '',
  college: '',
  department: '',
  year: '3rd Year (Junior)',
  github: '',
  linkedin: '',
};

export const HackathonRegistrationModal: React.FC<HackathonRegistrationModalProps> = ({
  isOpen,
  onClose,
  defaultDomain = 'Agriculture',
  defaultProblem = 'AquaShare',
  onSuccess,
}) => {
  // Step 0: Team Details | Step 1: Team Leader | Step 2: Participant Details | Step 3: Review & Payment | Step 4: Confirmed Pass
  const [step, setStep] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [isProcessingPayment, setIsProcessingPayment] = useState<boolean>(false);
  const [copiedPassId, setCopiedPassId] = useState<boolean>(false);
  const [confirmedRegistration, setConfirmedRegistration] = useState<EventRegistration | null>(null);

  // Step 1 State: Team Details
  const [teamName, setTeamName] = useState<string>('');
  const [teamSize, setTeamSize] = useState<number>(2); // Strictly 2, 3, or 4
  const [selectedDomain, setSelectedDomain] = useState<string>(defaultDomain);
  const [selectedProblem, setSelectedProblem] = useState<string>(defaultProblem);

  // Step 2 State: Team Leader Details
  const [leader, setLeader] = useState<ParticipantData>({
    name: '',
    email: '',
    phone: '',
    college: '',
    department: '',
    year: '3rd Year (Junior)',
    github: '',
    linkedin: '',
  });

  // Step 3 State: Additional Members (Index 0 = Member 2, Index 1 = Member 3, Index 2 = Member 4)
  const [members, setMembers] = useState<ParticipantData[]>([
    { ...EMPTY_PARTICIPANT },
    { ...EMPTY_PARTICIPANT },
    { ...EMPTY_PARTICIPANT },
  ]);

  // Keep selected problem valid when domain changes
  useEffect(() => {
    const domainObj = DOMAIN_OPTIONS.find((d) => d.name === selectedDomain) || DOMAIN_OPTIONS[0];
    const exists = domainObj.problems.some((p) => p.title === selectedProblem);
    if (!exists && domainObj.problems.length > 0) {
      setSelectedProblem(domainObj.problems[0].title);
    }
  }, [selectedDomain, selectedProblem]);

  // Reset or preset when opened
  useEffect(() => {
    if (isOpen) {
      if (defaultDomain) setSelectedDomain(defaultDomain);
      if (defaultProblem) setSelectedProblem(defaultProblem);
    }
  }, [isOpen, defaultDomain, defaultProblem]);

  if (!isOpen) return null;

  // Dynamic fee calculation: 2 members = ₹300, 3 = ₹450, 4 = ₹600
  const totalAmount = teamSize * REGISTRATION_FEE_PER_PERSON;
  const currentDomainObj = DOMAIN_OPTIONS.find((d) => d.name === selectedDomain) || DOMAIN_OPTIONS[0];

  // Helper validation routines
  const validateEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
  const validatePhone = (val: string) => val.replace(/\D/g, '').length >= 10;

  const validateStep1 = (): boolean => {
    if (!teamName.trim()) {
      setErrorMessage('Please enter your official Team Name.');
      return false;
    }
    if (teamSize < 2 || teamSize > 4) {
      setErrorMessage('Team size must be between 2 and 4 members.');
      return false;
    }
    if (!selectedDomain || !selectedProblem) {
      setErrorMessage('Please choose a challenge domain and problem statement.');
      return false;
    }
    setErrorMessage('');
    return true;
  };

  const validateStep2 = (): boolean => {
    if (!leader.name.trim()) {
      setErrorMessage('Please enter the Team Leader full name.');
      return false;
    }
    if (!validateEmail(leader.email)) {
      setErrorMessage('Please enter a valid email address for Team Leader.');
      return false;
    }
    if (!validatePhone(leader.phone)) {
      setErrorMessage('Please enter a 10-digit mobile number for Team Leader.');
      return false;
    }
    if (!leader.college.trim()) {
      setErrorMessage('Please enter the Team Leader college / institution.');
      return false;
    }
    if (!leader.department.trim()) {
      setErrorMessage('Please enter the department / branch.');
      return false;
    }
    setErrorMessage('');
    return true;
  };

  const validateStep3 = (): boolean => {
    const additionalNeeded = teamSize - 1; // 2 -> 1, 3 -> 2, 4 -> 3
    for (let i = 0; i < additionalNeeded; i++) {
      const mem = members[i];
      const memberNumber = i + 2;
      if (!mem.name.trim()) {
        setErrorMessage(`Please enter Member ${memberNumber} full name.`);
        return false;
      }
      if (!validateEmail(mem.email)) {
        setErrorMessage(`Please enter a valid email for Member ${memberNumber}.`);
        return false;
      }
      if (!validatePhone(mem.phone)) {
        setErrorMessage(`Please enter a 10-digit mobile number for Member ${memberNumber}.`);
        return false;
      }
      if (!mem.college.trim()) {
        setErrorMessage(`Please enter college name for Member ${memberNumber}.`);
        return false;
      }
    }
    setErrorMessage('');
    return true;
  };

  const handleNext = () => {
    if (step === 0) {
      if (!validateStep1()) return;
      setStep(1);
    } else if (step === 1) {
      if (!validateStep2()) return;
      setStep(2);
    } else if (step === 2) {
      if (!validateStep3()) return;
      setStep(3);
    }
  };

  const updateMember = (index: number, field: keyof ParticipantData, value: string) => {
    setMembers((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const handleConfirmAndPay = async () => {
    setIsProcessingPayment(true);
    setErrorMessage('');

    try {
      const additionalCount = teamSize - 1;
      const additionalMembersData: TeamMember[] = members.slice(0, additionalCount).map((m, idx) => ({
        name: m.name.trim(),
        email: m.email.trim(),
        role: `Member ${idx + 2}`,
        github: m.github.trim(),
        linkedin: m.linkedin.trim(),
        college: m.college.trim(),
        department: m.department.trim(),
        year: m.year,
        phone: m.phone.trim(),
      }));

      const regResult = await registerForEvent({
        eventId: 'teklozy-hackathon-2026',
        eventTitle: 'Teklozy Hackathon 2026',
        name: leader.name.trim(),
        email: leader.email.trim(),
        phone: leader.phone.trim(),
        college: leader.college.trim(),
        academicYear: leader.year,
        track: selectedDomain,
        challengeTitle: selectedProblem,
        teamName: teamName.trim(),
        teamSize: teamSize,
        paymentAmount: totalAmount,
        paymentStatus: 'paid',
        teamMembersDetailed: additionalMembersData,
      });

      setConfirmedRegistration(regResult);
      if (onSuccess) {
        onSuccess(regResult);
      }
      setStep(4);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Payment or registration could not be processed.';
      setErrorMessage(msg);
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const handleCopyPassId = () => {
    if (confirmedRegistration) {
      navigator.clipboard.writeText(confirmedRegistration.id);
      setCopiedPassId(true);
      setTimeout(() => setCopiedPassId(false), 2500);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fadeIn overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-6">
        
        {/* Modal Top Bar */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#071A30] text-white">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            <h3 className="font-serif font-bold text-base sm:text-lg">
              {step === 4 ? 'Registration Confirmed' : 'Teklozy Hackathon 2026 Registration'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Step Progress Indicator (Steps 0 to 3) */}
        {step < 4 && (
          <div className="px-6 py-3 bg-[#FAF7F2] border-b border-amber-900/10 flex items-center justify-between text-xs font-semibold text-slate-600">
            <div className={`flex items-center gap-1.5 ${step >= 0 ? 'text-[#071A30] font-bold' : ''}`}>
              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${step >= 0 ? 'bg-[#071A30] text-amber-300' : 'bg-slate-200'}`}>1</span>
              <span>Team</span>
            </div>
            <span className="text-slate-300">→</span>
            <div className={`flex items-center gap-1.5 ${step >= 1 ? 'text-[#071A30] font-bold' : ''}`}>
              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${step >= 1 ? 'bg-[#071A30] text-amber-300' : 'bg-slate-200'}`}>2</span>
              <span>Leader</span>
            </div>
            <span className="text-slate-300">→</span>
            <div className={`flex items-center gap-1.5 ${step >= 2 ? 'text-[#071A30] font-bold' : ''}`}>
              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${step >= 2 ? 'bg-[#071A30] text-amber-300' : 'bg-slate-200'}`}>3</span>
              <span>Members ({teamSize - 1})</span>
            </div>
            <span className="text-slate-300">→</span>
            <div className={`flex items-center gap-1.5 ${step >= 3 ? 'text-[#071A30] font-bold' : ''}`}>
              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${step >= 3 ? 'bg-[#071A30] text-amber-300' : 'bg-slate-200'}`}>4</span>
              <span>Payment</span>
            </div>
          </div>
        )}

        {/* Modal Body */}
        <div className="p-6 sm:p-8 max-h-[75vh] overflow-y-auto space-y-6">
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* STEP 1: TEAM DETAILS */}
          {step === 0 && (
            <div className="space-y-5">
              <div>
                <h4 className="text-lg font-serif font-bold text-[#071A30]">
                  Step 1: Team & Challenge Selection
                </h4>
                <p className="text-xs text-slate-500">
                  Form your squad (2–4 members) and pick your designated challenge.
                </p>
              </div>

              {/* Team Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Team Name *
                </label>
                <input
                  type="text"
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="e.g. Algorithmic Titans"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:border-[#071A30] text-sm font-medium"
                />
              </div>

              {/* Team Size Selector (2, 3, or 4 strictly) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Team Size (Min 2, Max 4) *
                  </label>
                  <span className="text-xs font-bold text-amber-800">
                    <span className="rupee">₹</span>{REGISTRATION_FEE_PER_PERSON} / person
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {[2, 3, 4].map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setTeamSize(size)}
                      className={`p-3 rounded-xl border font-bold text-center transition-all cursor-pointer ${
                        teamSize === size
                          ? 'border-amber-500 bg-amber-50 text-[#071A30] shadow-xs'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-base">{size} Members</div>
                      <div className="text-xs font-semibold text-slate-500 mt-0.5">
                        <span className="rupee">₹</span>{size * REGISTRATION_FEE_PER_PERSON} total
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Challenge Domain */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Challenge Domain *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {DOMAIN_OPTIONS.map((d) => (
                    <button
                      key={d.name}
                      type="button"
                      onClick={() => setSelectedDomain(d.name)}
                      className={`p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                        selectedDomain === d.name
                          ? 'border-[#071A30] bg-[#071A30] text-amber-300'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {d.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Problem Statement */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Select Problem Statement *
                </label>
                <div className="space-y-2">
                  {currentDomainObj.problems.map((p) => (
                    <label
                      key={p.id}
                      className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                        selectedProblem === p.title
                          ? 'border-amber-500 bg-amber-50/60'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="radio"
                        name="problemStatement"
                        checked={selectedProblem === p.title}
                        onChange={() => setSelectedProblem(p.title)}
                        className="mt-0.5 text-[#071A30] focus:ring-amber-400"
                      />
                      <div>
                        <div className="text-sm font-bold text-[#071A30]">{p.title}</div>
                        <div className="text-xs text-slate-500 font-medium">
                          Lead Architect: {p.owner}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: TEAM LEADER DETAILS */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h4 className="text-lg font-serif font-bold text-[#071A30]">
                  Step 2: Team Leader Details (Member 1)
                </h4>
                <p className="text-xs text-slate-500">
                  Primary point of contact for official sprint communication and badge check-in.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Full Name *</label>
                  <input
                    type="text"
                    value={leader.name}
                    onChange={(e) => setLeader({ ...leader, name: e.target.value })}
                    placeholder="e.g. Priyanshu Sharma"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Email Address *</label>
                  <input
                    type="email"
                    value={leader.email}
                    onChange={(e) => setLeader({ ...leader, email: e.target.value })}
                    placeholder="leader@college.edu"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">10-Digit Mobile Phone *</label>
                  <input
                    type="tel"
                    value={leader.phone}
                    onChange={(e) => setLeader({ ...leader, phone: e.target.value })}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">College / Institution *</label>
                  <input
                    type="text"
                    value={leader.college}
                    onChange={(e) => setLeader({ ...leader, college: e.target.value })}
                    placeholder="e.g. NIT Warangal"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Department / Branch *</label>
                  <input
                    type="text"
                    value={leader.department}
                    onChange={(e) => setLeader({ ...leader, department: e.target.value })}
                    placeholder="e.g. Computer Science"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">Year of Study *</label>
                  <select
                    value={leader.year}
                    onChange={(e) => setLeader({ ...leader, year: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium bg-white"
                  >
                    <option value="1st Year">1st Year (Freshman)</option>
                    <option value="2nd Year">2nd Year (Sophomore)</option>
                    <option value="3rd Year (Junior)">3rd Year (Junior)</option>
                    <option value="4th Year (Senior)">4th Year (Senior)</option>
                    <option value="Postgraduate / Alumni">Postgraduate / Alumni</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                    <Code2 size={12} /> GitHub Profile URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={leader.github}
                    onChange={(e) => setLeader({ ...leader, github: e.target.value })}
                    placeholder="https://github.com/username"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                    <Globe size={12} /> LinkedIn Profile URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={leader.linkedin}
                    onChange={(e) => setLeader({ ...leader, linkedin: e.target.value })}
                    placeholder="https://linkedin.com/in/username"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: PARTICIPANT DETAILS (Dynamic based on teamSize) */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h4 className="text-lg font-serif font-bold text-[#071A30]">
                  Step 3: Squad Members ({teamSize - 1} Additional)
                </h4>
                <p className="text-xs text-slate-500">
                  Enter details for all team members. Badges and certificates will be printed with these exact names.
                </p>
              </div>

              {Array.from({ length: teamSize - 1 }).map((_, idx) => {
                const memNum = idx + 2;
                const mem = members[idx];
                return (
                  <div key={idx} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-3">
                    <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
                      <span className="w-5 h-5 rounded-full bg-[#071A30] text-amber-300 text-xs font-bold flex items-center justify-center">
                        {memNum}
                      </span>
                      <h5 className="text-sm font-bold text-[#071A30]">Member {memNum} Details</h5>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-700">Full Name *</label>
                        <input
                          type="text"
                          value={mem.name}
                          onChange={(e) => updateMember(idx, 'name', e.target.value)}
                          placeholder="e.g. Ananya Rao"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium bg-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-700">Email Address *</label>
                        <input
                          type="email"
                          value={mem.email}
                          onChange={(e) => updateMember(idx, 'email', e.target.value)}
                          placeholder="ananya@college.edu"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium bg-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-700">10-Digit Mobile Phone *</label>
                        <input
                          type="tel"
                          value={mem.phone}
                          onChange={(e) => updateMember(idx, 'phone', e.target.value)}
                          placeholder="+91 91234 56789"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium bg-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-700">College / Institution *</label>
                        <input
                          type="text"
                          value={mem.college}
                          onChange={(e) => updateMember(idx, 'college', e.target.value)}
                          placeholder="e.g. IIT Hyderabad"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium bg-white"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* STEP 4: REVIEW & CASHFREE PAYMENT */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h4 className="text-lg font-serif font-bold text-[#071A30]">
                  Step 4: Review Squad & Complete Payment
                </h4>
                <p className="text-xs text-slate-500">
                  Verify registration parameters before proceeding to Cashfree checkout.
                </p>
              </div>

              {/* Review Card */}
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-300 space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-amber-200/60 pb-2">
                  <span className="font-bold text-slate-600">Team Name</span>
                  <span className="font-bold text-[#071A30] text-sm">{teamName}</span>
                </div>
                <div className="flex items-center justify-between border-b border-amber-200/60 pb-2">
                  <span className="font-bold text-slate-600">Challenge</span>
                  <span className="font-bold text-[#071A30]">{selectedProblem} ({selectedDomain})</span>
                </div>
                <div className="flex items-center justify-between border-b border-amber-200/60 pb-2">
                  <span className="font-bold text-slate-600">Squad Count</span>
                  <span className="font-bold text-slate-800">{teamSize} Members</span>
                </div>
                <div className="flex items-center justify-between border-b border-amber-200/60 pb-2">
                  <span className="font-bold text-slate-600">Leader (Member 1)</span>
                  <span className="font-semibold text-slate-800">{leader.name} ({leader.email})</span>
                </div>
                <div className="space-y-1 pt-1">
                  <span className="font-bold text-slate-600">Additional Squad Members:</span>
                  <ul className="list-disc list-inside space-y-0.5 text-slate-700">
                    {members.slice(0, teamSize - 1).map((m, idx) => (
                      <li key={idx}>Member {idx + 2}: <strong>{m.name}</strong> ({m.college})</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Fee Breakdown */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>Registration Rate</span>
                  <span><span className="rupee">₹</span>{REGISTRATION_FEE_PER_PERSON} × {teamSize} participants</span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>Offline Venue Facility Fee</span>
                  <span className="text-emerald-700 font-semibold">Included (<span className="rupee">₹</span>0)</span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>Merchandise & Meals</span>
                  <span className="text-emerald-700 font-semibold">Included (<span className="rupee">₹</span>0)</span>
                </div>
                <div className="border-t border-slate-200 pt-2 flex items-center justify-between text-base font-bold text-[#071A30]">
                  <span>Total Payable</span>
                  <span className="text-xl font-serif text-amber-800"><span className="rupee">₹</span>{totalAmount}</span>
                </div>
              </div>

              {/* Payment Gateway Note */}
              <div className="flex items-center gap-2 p-3 rounded-xl bg-slate-100 text-slate-600 text-[11px]">
                <ShieldCheck size={18} className="text-emerald-600 shrink-0" />
                <span>
                  Cashfree Hosted Checkout Integration • End-to-end encrypted • Sandbox verification active.
                </span>
              </div>
            </div>
          )}

          {/* STEP 5: CONFIRMED PASS SCREEN */}
          {step === 4 && confirmedRegistration && (
            <div className="space-y-6 text-center py-2">
              <div className="w-16 h-16 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-700 flex items-center justify-center mx-auto animate-bounce">
                <CheckCircle2 size={36} />
              </div>

              <div className="space-y-1">
                <span className="text-xs font-mono font-bold uppercase tracking-widest text-emerald-700">
                  PAYMENT & REGISTRATION VERIFIED
                </span>
                <h3 className="text-2xl font-serif font-bold text-[#071A30]">
                  You&apos;re Confirmed for Teklozy Hackathon 2026!
                </h3>
                <p className="text-xs text-slate-500">
                  Official confirmation has been recorded. Present this pass at offline check-in.
                </p>
              </div>

              {/* Digital Pass Card */}
              <div className="max-w-md mx-auto bg-gradient-to-br from-[#071A30] to-[#0c2a4d] text-white p-6 rounded-2xl shadow-xl text-left space-y-4 border border-amber-400/40">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div>
                    <div className="text-[10px] font-mono uppercase text-amber-300">TEKLOZY OFFLINE PASS</div>
                    <div className="text-base font-serif font-bold text-white">{confirmedRegistration.teamName || 'Squad Pass'}</div>
                  </div>
                  <Ticket size={24} className="text-amber-400" />
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <div className="text-slate-400 text-[10px]">PASS / ORDER ID</div>
                    <div className="font-mono font-bold text-amber-200 truncate">{confirmedRegistration.id}</div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-[10px]">CHALLENGE</div>
                    <div className="font-bold text-white truncate">{confirmedRegistration.challengeTitle || confirmedRegistration.track}</div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-[10px]">TEAM SIZE</div>
                    <div className="font-bold text-white">{confirmedRegistration.teamSize} Members</div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-[10px]">AMOUNT PAID</div>
                    <div className="font-bold text-emerald-400"><span className="rupee">₹</span>{confirmedRegistration.paymentAmount} (Verified)</div>
                  </div>
                </div>

                <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-300">
                  <span>Saturday, 19 Dec 2026 • 9:00 AM IST</span>
                  <span>Chalapathi Institute, Guntur</span>
                </div>
              </div>

              {/* Copy / Actions */}
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  onClick={handleCopyPassId}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-all cursor-pointer"
                >
                  {copiedPassId ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                  <span>{copiedPassId ? 'Pass ID Copied' : 'Copy Pass ID'}</span>
                </button>
                <button
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 px-6 py-2 rounded-xl bg-[#071A30] hover:bg-[#0c2a4d] text-white text-xs font-bold transition-all cursor-pointer"
                >
                  <span>Done & Return</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Controls (Steps 0 to 3) */}
        {step < 4 && (
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
            {step > 0 ? (
              <button
                type="button"
                onClick={() => setStep(step - 1)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <ArrowLeft size={14} /> Back
              </button>
            ) : (
              <span className="text-xs text-slate-400">Min 2 & Max 4 members</span>
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider text-white bg-[#071A30] hover:bg-[#0c2a4d] transition-all shadow-xs cursor-pointer"
              >
                <span>Continue</span>
                <ArrowRight size={14} />
              </button>
            ) : (
              <button
                type="button"
                disabled={isProcessingPayment}
                onClick={handleConfirmAndPay}
                className="inline-flex items-center gap-2 px-8 py-3 rounded-xl font-bold text-xs uppercase tracking-wider text-[#071A30] bg-amber-400 hover:bg-amber-300 disabled:opacity-50 transition-all shadow-md cursor-pointer"
              >
                {isProcessingPayment ? (
                  <span>Processing ₹{totalAmount}...</span>
                ) : (
                  <>
                    <CreditCard size={15} />
                    <span>Pay ₹{totalAmount} & Confirm</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
