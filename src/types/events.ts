type ParticipantRegistrationStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Confirmed'
  | 'Waitlisted'
  | 'Rejected'
  | 'Cancelled';

export type TeamMember = TeamMemberInput;

interface TeamMemberInput {
  name: string;
  email: string;
  phone?: string;
  college?: string;
  role?: string;
}

export interface EventRegistration {
  id: string; // e.g. TK-EVT-2026-10492
  eventId: string;
  eventTitle: string;
  studentId?: string;
  fullName: string;
  email: string;
  phone: string;
  college: string;
  degree: string;
  branch: string;
  currentYear: string;
  location: string;
  participationType: 'Individual' | 'Team';
  teamName?: string;
  teamSize?: number;
  teamMembers?: TeamMemberInput[];
  preferredDomain: string;
  technicalSkills: string[];
  experienceLevel: string;
  githubUrl?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
  projectHighlight?: string;
  motivation: string;
  status: ParticipantRegistrationStatus;
  challengeTitle?: string;
  track?: string;
  paymentAmount?: number;
  paymentStatus?: 'Pending' | 'Paid' | 'Failed';
  orderId?: string;
  paymentTransactionId?: string;
  teamMembersDetailed?: TeamMemberInput[];
  submissionUrl?: string;
  createdAt: string;
  updatedAt: string;
  reviewerNotes?: string;
}
