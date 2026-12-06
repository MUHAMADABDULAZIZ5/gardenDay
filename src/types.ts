export type CropType = 'chili' | 'tomato' | 'strawberry';

export type QualityGrade = 'A' | 'B' | 'C';

export type DiseaseId =
  | 'healthy'
  | 'thrips'
  | 'nitrogen_def'
  | 'early_blight'
  | 'powdery_mildew';

export type TreatmentTool =
  | 'shears'
  | 'fungicide'
  | 'insecticide'
  | 'fertilizer';

export type ToolSlot =
  | 'hoe'
  | 'seed'
  | 'water'
  | 'inspect'
  | TreatmentTool;

export type WeatherType = 'cerah' | 'mendung' | 'hujan';

export interface SymptomDef {
  id: string;
  label: string;
  question: string;
  source: 'visual' | 'loupe' | 'soil_tester';
  defaultWeight: number;
}

export interface ExpertRule {
  id: string;
  diseaseId: Exclude<DiseaseId, 'healthy'>;
  diseaseName: string;
  crops: CropType[];
  requiredSymptoms: string[];
  optionalSymptoms: string[];
  cfExpert: number;
  recommendedTreatment: TreatmentTool;
  treatmentLabel: string;
  explanation: string;
}

export interface DiagnosisResult {
  ruleId: string;
  diseaseId: Exclude<DiseaseId, 'healthy'>;
  diseaseName: string;
  certaintyPercent: number;
  matchedSymptoms: string[];
  missingKeySymptoms: string[];
  recommendedTreatment: TreatmentTool;
  treatmentLabel: string;
  explanation: string;
}

export type GrowthStage = 0 | 1 | 2; // 0 = bibit, 1 = tumbuh, 2 = dewasa/siap panen

export interface PlotState {
  id: number;
  x: number; // Three.js X
  z: number; // Three.js Z
  tilled: boolean;
  watered: boolean;
  crop: CropType | null;
  stage: GrowthStage;
  daysGrown: number;
  disease: DiseaseId;
  nitrogenLevel: number; // 0..100
  humidity: number; // 0..100
  qualityGrade: QualityGrade;
  loupeChecked: boolean;
  soilChecked: boolean;
}

export type GradeCounts = Record<QualityGrade, number>;
export type HarvestBag = Record<CropType, GradeCounts>;

export interface MissionProgress {
  inspectedWithTool: boolean;
  diagnosedCount: number;
  curedCount: number;
  soldCount: number;
  plantedCount: number;
  daysCompleted: number;
  rewardClaimed: Record<string, boolean>;
  daily: {
    plantedCount: number;
    inspectedCount: number;
    soldCount: number;
    rewardClaimed: Record<string, boolean>;
  };
  completionSummaryDismissed: boolean;
}
