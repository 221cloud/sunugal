export type Language = "fr" | "wo";
export type QuestionType = "text" | "image" | "audio";

export interface Question {
  id: string;
  region?: string;
  theme?: "lutte" | "musique";
  langue: Language;
  type: QuestionType;
  question: string;
  choix: string[];
  reponse: string;
  explication: string;
  media: string | null;
}

export interface Progress {
  cauris: number;
  streak: number;
  lastPlayedDate: string | null;
  lastScore: number | null;
  lastScoreDate: string | null;
  language: Language;
  seenQuestionIds: string[];
  successfulQuestionIds: string[];
  missedQuestionIds: string[];
  dailyQuestionIds: string[];
  congratulationsSeen: boolean;
}
