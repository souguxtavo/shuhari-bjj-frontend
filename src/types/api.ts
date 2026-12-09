export interface ProblemDetail {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  errors?: Record<string, string>;
  timestamp?: string;
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  timestamp: string;
}

export type BeltCategory = 'KIDS' | 'ADULT';

export type BeltVariation = 'SOLID' | 'WHITE_STRIPE' | 'BLACK_STRIPE';

export interface BeltDefinition {
  id: number;
  category: BeltCategory;
  name: string;
  baseColor: string;
  variation: BeltVariation;
  displayOrder: number;
  minAgeYears: number;
  minMonthsInBelt: number;
  maxStripes: number;
}
