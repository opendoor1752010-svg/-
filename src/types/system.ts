export type HunterRank =
  | 'E-Rank'
  | 'D-Rank'
  | 'C-Rank'
  | 'B-Rank'
  | 'A-Rank'
  | 'S-Rank'
  | 'S-Rank+';

export type StatKey = 'str' | 'agi' | 'vit' | 'int' | 'per';

export type CoreStats = Record<StatKey, number>;

export type PeakWindow = 'dawn' | 'morning' | 'afternoon' | 'night';

export type MotivationStyle = 'competitive' | 'balanced' | 'tactical';

export type ThemeMode = 'dark' | 'day';

export type DomainColor = 'cyan' | 'violet' | 'amber' | 'emerald' | 'rose' | 'indigo';

export type DomainIconKey =
  | 'code'
  | 'book'
  | 'calculator'
  | 'languages'
  | 'cpu'
  | 'target'
  | 'flask'
  | 'pen';

export type DifficultyRank = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';

export type QuestStatus = 'pending' | 'completed_unclaimed' | 'claimed' | 'overdue';

export type ProofStatus = 'unsubmitted' | 'pending_review' | 'verified' | 'rejected';

export interface ProofAttachment {
  name: string;
  mimeType: string;
  sizeBytes: number;
  previewDataUrl?: string;
}

export interface FocusSessionProofLog {
  sessionId: string;
  minutes: number;
  completedAt: string;
}

export interface ProofRewardBreakdown {
  baseExp: number;
  finalExp: number;
  intBonusPct?: number;
  strBonusPct?: number;
  agiSpeedBonusPct?: number;
  perSecretBonusPct?: number;
  overdriveBonusPct?: number;
  fatiguePenaltyPct?: number;
  skillBonusPct?: number;
  bossDamageDealt?: number;
  staminaCost?: number;
  fatigueGain?: number;
  streakDaysAfter?: number;
  rareKeyDroppedName?: string;
  notes?: string[];
}

export interface SystemProofSeal {
  verdict: 'pending_review' | 'verified' | 'rejected';
  sealTitle: string;
  sealCode: string;
  decidedAt: string;
  channelsUsed: string[];
  reason: string;
  rewardBreakdown?: ProofRewardBreakdown;
}

export interface QuestProof {
  status: ProofStatus;
  summaryText?: string;
  attachment?: ProofAttachment;
  focusSessionLog?: FocusSessionProofLog;
  submittedAt?: string;
  verifiedAt?: string;
  rejectionReason?: string;
  seal?: SystemProofSeal;
}

export interface TitleHistoryEntry {
  title: string;
  reason: string;
  changedAt: string;
  action: 'awarded' | 'upgraded' | 'revoked';
}

export type AppScreen = 'status' | 'quests' | 'exams' | 'domains' | 'system';

export type QuestTab = 'daily' | 'penalty' | 'dungeons' | 'rare_dungeons';

export interface SystemAchievement {
  id: string;
  title: string;
  description: string;
  hidden: boolean;
  unlocked: boolean;
  unlockedAt?: string;
  rewardLabel: string;
  bonusStatPoints: number;
  bonusSkillPoints: number;
  grantedTitle?: string;
}

export interface ExamQuestion {
  id: string;
  domainId: string;
  topic: string;
  type: 'mcq' | 'tf';
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface ExamAttempt {
  id: string;
  domainId: string;
  domainName: string;
  scorePct: number;
  correctCount: number;
  totalQuestions: number;
  durationSeconds: number;
  weakTopics: string[];
  recoveryQuestsGenerated: number;
  takenAt: string;
}

export interface WeaknessTopicStat {
  domainId: string;
  domainName: string;
  topic: string;
  accuracyPct: number;
  attempts: number;
  severity: 'critical' | 'moderate' | 'stable';
  lastTestedAt: string;
}

export interface PlayerProfile {
  name: string;
  title: string;
  titleReason: string;
  titleHistory: TitleHistoryEntry[];
  track: string;
  dailyHours: number;
  peakWindow: PeakWindow;
  motivationStyle: MotivationStyle;
  rank: HunterRank;
  level: number;
  exp: number;
  expToNext: number;
  stamina: number; // 0 - maxStamina (VIT scales maxStamina >= 100)
  fatigue: number; // 0 - 100
  consecutiveFocusSessions: number;
  burnoutShieldUntil?: string; // Mandatory rest lock ISO timestamp
  lastRecoveryAt?: string;
  recoveryCooldownUntil?: string;
  overdriveUntil?: string; // Awakening / Overdrive Mode ISO timestamp
  overdriveStartedAt?: string;
  overdriveReason?: string;
  statPoints: number;
  skillPoints: number;
  stats: CoreStats;
  streakDays: number;
  lastVerifiedDate?: string; // YYYY-MM-DD
  cleanProofStreak: number;
  totalQuestsCompleted: number;
  verifiedProofCount: number;
  rejectedProofCount: number;
  bossesClearedCount: number;
  penaltiesSurvivedCount: number;
  recoveryQuestsCompleted: number;
  totalFocusMinutes: number;
  rareDungeonsClearedCount?: number;
  lastQuestSyncAt?: string;
  lastDungeonSummonAt?: string;
  dungeonCooldownUntil?: string;
  createdAt: string;
}

export interface DomainItem {
  id: string;
  name: string;
  color: DomainColor;
  icon: DomainIconKey;
  level: number;
  exp: number;
  expToNext: number;
  weeklyTargetHours: number;
  completedMinutes: number;
}

export interface QuestItem {
  id: string;
  title: string;
  description: string;
  domainId: string;
  difficulty: DifficultyRank;
  status: QuestStatus;
  expReward: number;
  statTarget: StatKey;
  estimatedMinutes: number;
  systemGeneratedReason: string;
  isRecoveryQuest?: boolean;
  isSecretQuest?: boolean;
  bonusStatPoints?: number;
  speedrunWindowUntil?: string;
  weakTopic?: string;
  focusMinutesLogged: number;
  proof: QuestProof;
  createdAt: string;
}

export interface PenaltyTask {
  id: string;
  title: string;
  reason: string;
  severity: 'warning' | 'critical';
  expReward: number;
  fatigueReduction: number;
  estimatedMinutes: number;
  focusMinutesLogged: number;
  deadlineAt: string; // Mandatory countdown deadline
  escalated?: boolean;
  proof: QuestProof;
  status: 'active' | 'completed_unclaimed' | 'resolved';
  createdAt: string;
}

export interface DungeonMilestone {
  id: string;
  title: string;
  completed: boolean;
  damage: number;
  proofNote?: string;
  proof?: QuestProof;
}

export interface DungeonBoss {
  id: string;
  name: string;
  subtitle: string;
  rank: DifficultyRank;
  domainId: string;
  maxHp: number;
  currentHp: number;
  expReward: number;
  statPointsReward: number;
  skillPointsReward: number;
  milestones: DungeonMilestone[];
  status: 'active' | 'defeated_unclaimed' | 'cleared';
  deadlineLabel: string;
  startedAt?: string;
  clearedAt?: string;
  clearDurationSeconds?: number;
  trialsAttempted?: number;
  bestTrialScorePct?: number;
}

export interface SystemSkill {
  id: string;
  name: string;
  description: string;
  effectLabel: string;
  tier: 1 | 2 | 3;
  level: number;
  maxLevel: number;
  costPerLevel: number;
  prerequisiteId?: string;
  category: 'focus' | 'endurance' | 'combat' | 'intellect';
}

export interface RareDungeonReward {
  exp: number;
  statPoints: number;
  skillPoints: number;
  staminaRestore: number;
  fatigueDrop: number;
  activatesOverdrive: boolean;
  bonusLabel: string;
}

export interface RareDungeonItem {
  id: string;
  templateId: string;
  keyName: string;
  keyCode: string;
  keyRarity: 'نادر' | 'نادر جداً' | 'أسطوري';
  dungeonName: string;
  subtitle: string;
  rank: 'A' | 'S';
  locationInApp: string;
  sourceQuestTitle: string;
  droppedAt: string;
  timeLimitSeconds: number;
  passThresholdPct: number;
  questions: ExamQuestion[];
  status: 'unlocked' | 'cleared';
  attemptsCount: number;
  bestScorePct: number;
  clearedAt?: string;
  clearDurationSeconds?: number;
  reward: RareDungeonReward;
}

export type MistakeSource = 'exam' | 'dungeon' | 'rare_dungeon';
export type CurseStatus = 'active' | 'redeemed';

export interface CurseMistakeEntry {
  id: string;
  fingerprint: string;
  prompt: string;
  topic: string;
  domainId: string;
  domainName: string;
  chosenAnswer: string;
  correctAnswer: string;
  explanation?: string;
  source: MistakeSource;
  sourceLabel: string;
  mistakeCount: number;
  status: CurseStatus;
  firstOccurredAt: string;
  lastOccurredAt: string;
  redeemedAt?: string;
  redeemedBySource?: string;
}

export interface ExamShadowRecord {
  domainId: string;
  domainName: string;
  bestScorePct: number;
  fastestDurationSeconds: number;
  bestRunAt: string;
  runsCount: number;
}

export interface DungeonShadowRecord {
  key: string;
  label: string;
  kind: 'rare_dungeon' | 'boss_dungeon' | 'dungeon_trial';
  fastestClearSeconds: number;
  bestScorePct?: number;
  highestDamage?: number;
  bestRunAt: string;
  runsCount: number;
}

export interface FocusShadowRecord {
  domainId: string;
  domainName: string;
  longestSessionMinutes: number;
  bestConsecutiveStreak: number;
  bestRunAt: string;
  sessionsCount: number;
}

export interface ShadowEchoState {
  exams: Record<string, ExamShadowRecord>;
  dungeons: Record<string, DungeonShadowRecord>;
  focus: Record<string, FocusShadowRecord>;
}

export type ObservationCategory =
  | 'pacing_hesitation'
  | 'swift_streak'
  | 'deadline_watch'
  | 'perception_insight'
  | 'consistency';

export interface ObservationPing {
  id: string;
  category: ObservationCategory;
  message: string;
  subtext?: string;
  createdAt: string;
}

export type SystemLogType =
  | 'level_up'
  | 'rank_up'
  | 'title'
  | 'proof'
  | 'quest'
  | 'penalty'
  | 'boss'
  | 'rare_dungeon'
  | 'exam'
  | 'achievement'
  | 'overdrive'
  | 'burnout'
  | 'stat'
  | 'skill'
  | 'observation'
  | 'shadow_echo'
  | 'system';

export interface SystemLogEntry {
  id: string;
  timestamp: string;
  type: SystemLogType;
  title: string;
  details: string;
}

export interface AppState {
  schemaVersion: number;
  initialized: boolean;
  theme: ThemeMode;
  accentColor: string;
  soundEnabled: boolean;
  soundVolume: number;
  quietMode: boolean;
  player: PlayerProfile | null;
  domains: DomainItem[];
  quests: QuestItem[];
  penalties: PenaltyTask[];
  dungeons: DungeonBoss[];
  rareDungeons: RareDungeonItem[];
  skills: SystemSkill[];
  achievements: SystemAchievement[];
  examHistory: ExamAttempt[];
  weaknessTopics: WeaknessTopicStat[];
  curseLedger: CurseMistakeEntry[];
  shadowEcho: ShadowEchoState;
  logs: SystemLogEntry[];
}

export interface OnboardingInput {
  name: string;
  track: string;
  accentColor: string;
  domains: Array<{
    name: string;
    color: DomainColor;
    icon: DomainIconKey;
    weeklyTargetHours: number;
  }>;
  dailyHours: number;
  peakWindow: PeakWindow;
  motivationStyle: MotivationStyle;
}
