export type Subject =
  | '数学'
  | '物理'
  | '化学'
  | '英语'
  | '语文'
  | '生物'
  | '历史'
  | '地理'
  | '政治'
  | '其他';

export const SUBJECTS: Subject[] = [
  '数学',
  '物理',
  '化学',
  '英语',
  '语文',
  '生物',
  '历史',
  '地理',
  '政治',
  '其他',
];

export type MasteryStatus = 'todo' | 'reviewing' | 'mastered';

export interface RelatedKnowledgePoint {
  name: string;
  relation: string;
  difference: string;
}

export interface SimilarProblem {
  title: string;
  question: string;
  trapNote: string;
  answer: string;
  solution: string;
}

export interface RealExamProblem {
  source: string;
  difficulty: string;
  question: string;
  answer: string;
  solution: string;
}

export interface MistakeAnalysis {
  whyWrong: {
    errorType: string;
    diagnosis: string;
    wrongStep: string;
    correctApproach: string;
  };
  knowledgePoint: {
    primary: string;
    chapter: string;
    difficulty: number;
    coreSummary: string;
  };
  relatedKnowledgePoints: RelatedKnowledgePoint[];
  pitfalls: {
    summary: string;
    traps: string[];
    avoidanceTip: string;
  };
  similarProblems: SimilarProblem[];
  realExamProblems?: RealExamProblem[];
}

export interface MistakeRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  subject: Subject;
  grade: string;
  imageUrl: string | null;
  questionText: string;
  studentAnswer: string;
  correctAnswer: string;
  mastery: MasteryStatus;
  reviewCount: number;
  nextReviewAt: string | null;
  notes: string;
  analysisSource: 'ai' | 'demo';
  analysis: MistakeAnalysis;
}

export interface PublicAIConfig {
  model: string;
  providerName?: string;
  hasApiKey: boolean;
  usage: { calls: number; dailyCap: number };
}

export interface StatsData {
  total: number;
  bySubject: Record<string, number>;
  byMastery: Record<MasteryStatus, number>;
  dueForReview: number;
  weakKnowledgePoints: Array<{
    name: string;
    count: number;
    subject: Subject;
    unmastered: number;
  }>;
  topErrorTypes: Array<{
    name: string;
    count: number;
  }>;
}
