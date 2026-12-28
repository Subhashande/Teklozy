/**
 * 10-Level Curriculum Milestone Specification
 */
interface FeatureChip {
  icon: string;
  label: string;
  color?: string;
}

export interface Level {
  id: number;
  key: string;
  stageName: string;
  title: string;
  highlightWord?: string;
  line: string;
  features: string[];
  chips?: FeatureChip[];
  ctaText?: string;
  accent: string;
  bubble: string;
  toy: string;
}
