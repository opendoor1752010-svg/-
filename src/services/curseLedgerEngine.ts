import {
  CurseMistakeEntry,
  DomainItem,
  ExamQuestion,
  MistakeSource,
} from '../types/system';

function normalizePromptKey(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[\s\u064B-\u065F]+/g, ' ')
    .replace(/[.,،؛:!?()[\]{}"'`~_\\/\-]/g, '');
}

export function buildMistakeFingerprint(
  domainId: string,
  topic: string,
  prompt: string
): string {
  return `${domainId}::${normalizePromptKey(topic)}::${normalizePromptKey(prompt).slice(0, 80)}`;
}

export function getActiveCursesForDomain(
  ledger: CurseMistakeEntry[],
  domainId?: string
): CurseMistakeEntry[] {
  return ledger
    .filter((entry) => {
      if (entry.status !== 'active') return false;
      if (!domainId) return true;
      return entry.domainId === domainId;
    })
    .sort((a, b) => b.mistakeCount - a.mistakeCount);
}

export function getActiveCurseTopicCounts(
  ledger: CurseMistakeEntry[],
  domainId?: string
): Record<string, { count: number; totalMistakes: number }> {
  const result: Record<string, { count: number; totalMistakes: number }> = {};
  for (const entry of ledger) {
    if (entry.status !== 'active') continue;
    if (domainId && entry.domainId !== domainId) continue;
    if (!result[entry.topic]) {
      result[entry.topic] = { count: 0, totalMistakes: 0 };
    }
    result[entry.topic].count += 1;
    result[entry.topic].totalMistakes += entry.mistakeCount;
  }
  return result;
}

export function processRunMistakesAndRedemptions(params: {
  existingLedger: CurseMistakeEntry[];
  questions: ExamQuestion[];
  answers: Record<string, number>;
  domains: DomainItem[];
  fallbackDomainId?: string;
  fallbackDomainName?: string;
  source: MistakeSource;
  sourceLabel: string;
  nowIso?: string;
}): {
  updatedLedger: CurseMistakeEntry[];
  newMistakesCount: number;
  repeatedMistakesCount: number;
  redeemedEntries: CurseMistakeEntry[];
  activeCursesTriggered: CurseMistakeEntry[];
} {
  const {
    existingLedger,
    questions,
    answers,
    domains,
    fallbackDomainId = 'general',
    fallbackDomainName = 'تحدي النظام',
    source,
    sourceLabel,
    nowIso = new Date().toISOString(),
  } = params;

  const map = new Map<string, CurseMistakeEntry>();
  for (const entry of existingLedger) {
    map.set(entry.fingerprint, { ...entry });
  }

  let newMistakesCount = 0;
  let repeatedMistakesCount = 0;
  const redeemedEntries: CurseMistakeEntry[] = [];
  const activeCursesTriggered: CurseMistakeEntry[] = [];

  for (const q of questions) {
    const userChoiceIdx = answers[q.id];
    const domain = domains.find((d) => d.id === q.domainId);
    const domainId = domain?.id ?? q.domainId ?? fallbackDomainId;
    const domainName = domain?.name ?? fallbackDomainName;
    const fp = buildMistakeFingerprint(domainId, q.topic, q.prompt);
    const altFp = buildMistakeFingerprint('rare_domain', q.topic, q.prompt);

    const isCorrect = userChoiceIdx === q.correctIndex;

    if (isCorrect) {
      // Redeem matching active curse if answered correctly on subsequent run
      const candidate = map.get(fp) ?? map.get(altFp);
      if (candidate && candidate.status === 'active') {
        const redeemed: CurseMistakeEntry = {
          ...candidate,
          status: 'redeemed',
          redeemedAt: nowIso,
          redeemedBySource: sourceLabel,
        };
        map.set(candidate.fingerprint, redeemed);
        redeemedEntries.push(redeemed);
      }
      continue;
    }

    // Wrong or unanswered question -> record or escalate curse
    const chosenText =
      userChoiceIdx !== undefined && q.options[userChoiceIdx]
        ? q.options[userChoiceIdx]
        : 'انتهى الوقت دون إجابة';
    const correctText = q.options[q.correctIndex] ?? '';

    const existing = map.get(fp);
    if (existing) {
      const updated: CurseMistakeEntry = {
        ...existing,
        chosenAnswer: chosenText,
        correctAnswer: correctText,
        explanation: q.explanation,
        source,
        sourceLabel,
        mistakeCount: existing.mistakeCount + 1,
        status: 'active',
        lastOccurredAt: nowIso,
        redeemedAt: undefined,
        redeemedBySource: undefined,
      };
      map.set(fp, updated);
      repeatedMistakesCount += 1;
      activeCursesTriggered.push(updated);
    } else {
      const created: CurseMistakeEntry = {
        id: `curse_${Math.random().toString(36).slice(2, 8)}_${Date.now().toString(36)}`,
        fingerprint: fp,
        prompt: q.prompt,
        topic: q.topic,
        domainId,
        domainName,
        chosenAnswer: chosenText,
        correctAnswer: correctText,
        explanation: q.explanation,
        source,
        sourceLabel,
        mistakeCount: 1,
        status: 'active',
        firstOccurredAt: nowIso,
        lastOccurredAt: nowIso,
      };
      map.set(fp, created);
      newMistakesCount += 1;
      activeCursesTriggered.push(created);
    }
  }

  const updatedLedger = Array.from(map.values()).sort((a, b) => {
    if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
    if (b.mistakeCount !== a.mistakeCount) return b.mistakeCount - a.mistakeCount;
    return new Date(b.lastOccurredAt).getTime() - new Date(a.lastOccurredAt).getTime();
  });

  return {
    updatedLedger,
    newMistakesCount,
    repeatedMistakesCount,
    redeemedEntries,
    activeCursesTriggered,
  };
}
