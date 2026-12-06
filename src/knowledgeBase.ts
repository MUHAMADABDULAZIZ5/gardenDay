import { CropType, ExpertRule, QualityGrade, SymptomDef } from './types';

export const CROP_META: Record<
  CropType,
  {
    name: string;
    emoji: string;
    seedCost: number;
    sellPriceA: number;
    daysToMature: number;
  }
> = {
  chili: {
    name: 'Cabai',
    emoji: '🌶️',
    seedCost: 25,
    sellPriceA: 85,
    daysToMature: 3,
  },
  tomato: {
    name: 'Tomat',
    emoji: '🍅',
    seedCost: 35,
    sellPriceA: 110,
    daysToMature: 3,
  },
  strawberry: {
    name: 'Stroberi',
    emoji: '🍓',
    seedCost: 45,
    sellPriceA: 145,
    daysToMature: 3,
  },
};

export const GRADE_MULTIPLIER: Record<QualityGrade, number> = {
  A: 1.0,
  B: 0.78,
  C: 0.55,
};

export function getCropSellPrice(crop: CropType, grade: QualityGrade): number {
  return Math.round(CROP_META[crop].sellPriceA * GRADE_MULTIPLIER[grade]);
}

export const SYMPTOMS: SymptomDef[] = [
  {
    id: 'G01',
    label: 'Daun muda keriting atau menggulung ke atas',
    question: 'Apakah daun muda tanaman tampak keriting atau menggulung ke atas?',
    source: 'visual',
    defaultWeight: 0.9,
  },
  {
    id: 'G02',
    label: 'Terlihat bintik kutu/tungau kecil di daun (via Kaca Pembesar)',
    question: 'Saat dicek dengan Kaca Pembesar, apakah ada bintik kutu/tungau kecil di daun?',
    source: 'loupe',
    defaultWeight: 1.0,
  },
  {
    id: 'G03',
    label: 'Daun bagian bawah menguning merata (klorosis)',
    question: 'Apakah daun bagian bawah/tua menguning secara merata?',
    source: 'visual',
    defaultWeight: 0.9,
  },
  {
    id: 'G04',
    label: 'Pertumbuhan tanaman tampak lebih kerdil/kurus',
    question: 'Apakah ukuran dan pertumbuhan tanaman tampak kerdil atau lebih kurus dari normal?',
    source: 'visual',
    defaultWeight: 0.85,
  },
  {
    id: 'G05',
    label: 'Kadar Nitrogen (N) tanah rendah (via Soil Tester)',
    question: 'Berdasarkan Soil Tester, apakah kadar Nitrogen (N) tanah berada di bawah 40% (Rendah)?',
    source: 'soil_tester',
    defaultWeight: 1.0,
  },
  {
    id: 'G06',
    label: 'Terdapat bercak cokelat gelap pada daun bawah',
    question: 'Apakah terlihat bercak-bercak cokelat gelap pada daun bagian bawah?',
    source: 'visual',
    defaultWeight: 0.95,
  },
  {
    id: 'G07',
    label: 'Daun sekitar bercak mulai menguning dan menunduk',
    question: 'Apakah daun di sekitar bercak mulai menguning dan menunduk layu?',
    source: 'visual',
    defaultWeight: 0.85,
  },
  {
    id: 'G08',
    label: 'Lapisan serbuk putih seperti tepung di atas daun/buah',
    question: 'Apakah ada lapisan serbuk putih seperti bedak/tepung di permukaan daun atau buah?',
    source: 'visual',
    defaultWeight: 0.95,
  },
  {
    id: 'G09',
    label: 'Kelembapan kebun tinggi > 75% (via Soil Tester / pasca hujan)',
    question: 'Apakah kelembapan tanah/kebun terukur tinggi (> 75%) atau baru saja turun hujan?',
    source: 'soil_tester',
    defaultWeight: 0.9,
  },
  {
    id: 'G10',
    label: 'Spora putih/hifa halus terlihat jelas di permukaan daun (via Kaca Pembesar)',
    question: 'Melalui Kaca Pembesar, apakah terlihat spora putih atau hifa jamur halus di daun?',
    source: 'loupe',
    defaultWeight: 1.0,
  },
];

export const EXPERT_RULES: ExpertRule[] = [
  {
    id: 'R01',
    diseaseId: 'thrips',
    diseaseName: 'Serangan Hama Thrips / Tungau',
    crops: ['chili', 'tomato'],
    requiredSymptoms: ['G01'],
    optionalSymptoms: ['G02'],
    cfExpert: 0.92,
    recommendedTreatment: 'insecticide',
    treatmentLabel: 'Semprot Insektisida Nabati (Slot 7)',
    explanation:
      'Hama pengisap cairan daun muda menyebabkan tepi daun menggulung ke atas dan meninggalkan bintik hama di balik daun.',
  },
  {
    id: 'R02',
    diseaseId: 'nitrogen_def',
    diseaseName: 'Defisiensi Unsur Hara Nitrogen (N)',
    crops: ['chili', 'tomato', 'strawberry'],
    requiredSymptoms: ['G03'],
    optionalSymptoms: ['G04', 'G05'],
    cfExpert: 0.9,
    recommendedTreatment: 'fertilizer',
    treatmentLabel: 'Beri Pupuk Urea / Kompos Organik (Slot 8)',
    explanation:
      'Nitrogen bersifat mobil di tanaman sehingga kekurangannya tampak lebih dulu pada daun tua yang menguning merata serta pertumbuhan kerdil.',
  },
  {
    id: 'R03',
    diseaseId: 'early_blight',
    diseaseName: 'Penyakit Bercak Daun (Early Blight)',
    crops: ['tomato', 'chili'],
    requiredSymptoms: ['G06'],
    optionalSymptoms: ['G07', 'G09'],
    cfExpert: 0.93,
    recommendedTreatment: 'fungicide',
    treatmentLabel: 'Semprot Fungisida (Slot 6) atau Pangkas Daun Sakit (Slot 5)',
    explanation:
      'Jamur Alternaria memicu bercak nekrotik cokelat pada daun bawah yang cepat berkembang saat kelembapan kebun tinggi.',
  },
  {
    id: 'R04',
    diseaseId: 'powdery_mildew',
    diseaseName: 'Embun Tepung (Powdery Mildew)',
    crops: ['strawberry', 'chili'],
    requiredSymptoms: ['G08'],
    optionalSymptoms: ['G09', 'G10'],
    cfExpert: 0.94,
    recommendedTreatment: 'fungicide',
    treatmentLabel: 'Semprot Fungisida (Slot 6)',
    explanation:
      'Jamur permukaan membentuk lapisan spora putih seperti bedak pada daun dan buah saat kondisi lembap.',
  },
];
