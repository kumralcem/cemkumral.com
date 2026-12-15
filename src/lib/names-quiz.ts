import data from '../data/names-quiz.json' with { type: 'json' };

export interface NameOrigin {
  title: string;
  description: string;
  /** File name in public/curiosities/names/art/ */
  image?: string;
}

export const artUrl = (image: string) => `/curiosities/names/art/${image}`;

export interface NameQuestion {
  id: string;
  name: string;
  context: string;
  difficulty: number;
  isEponym: boolean;
  personOrigin: NameOrigin;
  otherOrigin: NameOrigin;
  explanation: string;
  sourceTitle: string;
  sourceUrl: string;
  selected?: boolean;
  shortRound?: boolean;
  note?: string;
}

export interface NameAnswer {
  question: NameQuestion;
  choice: boolean | null;
}

export const questions: NameQuestion[] = data;

export function originChoices(question: NameQuestion, random = Math.random) {
  const pair = [
    { ...question.personOrigin, isPerson: true },
    { ...question.otherOrigin, isPerson: false },
  ];
  return random() < 0.5 ? pair : pair.reverse();
}

// Array position in the JSON is the presentation order, including retries.
// Short rounds prefer entries explicitly marked in the same file.
export function createRound(size: number, bank = questions): NameQuestion[] {
  const limit = Math.max(0, Math.min(Math.floor(size), bank.length));
  const selected = new Set(bank.filter((question) => question.shortRound).slice(0, limit));
  for (const question of bank) {
    if (selected.size >= limit) break;
    selected.add(question);
  }
  return bank.filter((question) => selected.has(question));
}

export const isCorrect = (answer: NameAnswer) => answer.choice === answer.question.isEponym;
