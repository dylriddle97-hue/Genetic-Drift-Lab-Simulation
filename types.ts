export interface GenerationData {
  generation: number;
  frequencyA: number; // Frequency of the tracked allele (e.g., Red)
  frequencyB: number; // Frequency of the other allele (e.g., Blue)
  populationSize: number; // Track N per generation (useful for Bottleneck)
}

export type ScenarioType = 'DRIFT' | 'BOTTLENECK' | 'FOUNDER';

export interface SimulationConfig {
  scenario: ScenarioType;
  populationSize: number;
  initialFrequency: number; // 0.0 to 1.0
  maxGenerations: number;
  bottleneckGen?: number; // When the disaster happens
  bottleneckSize?: number; // How small it gets
}

export enum SimulationState {
  IDLE = 'IDLE',
  RUNNING = 'RUNNING',
  FINISHED = 'FINISHED',
}

export interface AlleleColor {
  name: string;
  hex: string;
  tailwind: string;
}

export const ALLELE_A: AlleleColor = { name: 'Red', hex: '#ef4444', tailwind: 'bg-red-500' };
export const ALLELE_B: AlleleColor = { name: 'Blue', hex: '#3b82f6', tailwind: 'bg-blue-500' };

// --- New Types for Stepwise Lab ---

export interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correctIndex: number;
}

export interface LabReport {
  driftHypothesis: string;
  driftResult: string; // e.g., "Fixed Red in 20 gens"
  
  bottleneckHypothesis: string;
  bottleneckResult: string;
  
  founderHypothesis: string;
  founderResult: string;
  
  quizScore: number;
  quizTotal: number;
}