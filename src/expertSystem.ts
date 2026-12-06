import { EXPERT_RULES, SYMPTOMS } from './knowledgeBase';
import { CropType, DiagnosisResult, PlotState, SymptomDef } from './types';

/**
 * Forward Chaining + Certainty Factor (CF) inference engine.
 */
export function runExpertDiagnosis(
  crop: CropType | null,
  activeSymptomIds: Set<string>
): DiagnosisResult[] {
  if (activeSymptomIds.size === 0) return [];

  const symptomMap = new Map(SYMPTOMS.map((s) => [s.id, s]));
  const results: DiagnosisResult[] = [];

  for (const rule of EXPERT_RULES) {
    const allRuleSymptoms = [...rule.requiredSymptoms, ...rule.optionalSymptoms];
    const matched = allRuleSymptoms.filter((id) => activeSymptomIds.has(id));
    if (matched.length === 0) continue;

    let cfCombined = 0;
    for (const symId of matched) {
      const sym = symptomMap.get(symId);
      const userWeight = sym ? sym.defaultWeight : 0.85;
      const isRequired = rule.requiredSymptoms.includes(symId);
      const stepExpertWeight = isRequired ? rule.cfExpert : rule.cfExpert * 0.72;
      const stepCf = stepExpertWeight * userWeight;
      cfCombined = cfCombined + stepCf * (1 - cfCombined);
    }

    if (crop && !rule.crops.includes(crop)) {
      cfCombined *= 0.65;
    }

    const missingKeySymptoms = rule.requiredSymptoms.filter(
      (id) => !activeSymptomIds.has(id)
    );
    if (missingKeySymptoms.length > 0) {
      cfCombined *= 0.6;
    }

    results.push({
      ruleId: rule.id,
      diseaseId: rule.diseaseId,
      diseaseName: rule.diseaseName,
      certaintyPercent: Math.min(99, Math.round(cfCombined * 100)),
      matchedSymptoms: matched,
      missingKeySymptoms,
      recommendedTreatment: rule.recommendedTreatment,
      treatmentLabel: rule.treatmentLabel,
      explanation: rule.explanation,
    });
  }

  return results.sort((a, b) => b.certaintyPercent - a.certaintyPercent);
}

/**
 * Guided Backward/Forward Chaining question selector:
 * Picks the most informative unanswered symptom for the current crop and candidate rules.
 */
export function getNextGuidedQuestion(
  crop: CropType | null,
  checkedIds: Set<string>,
  rejectedIds: Set<string>
): SymptomDef | null {
  const symptomMap = new Map(SYMPTOMS.map((s) => [s.id, s]));

  // Prioritize rules matching this crop first, then others
  const orderedRules = [...EXPERT_RULES].sort((a, b) => {
    const aMatch = crop && a.crops.includes(crop) ? 1 : 0;
    const bMatch = crop && b.crops.includes(crop) ? 1 : 0;
    return bMatch - aMatch;
  });

  // Skip rules whose required symptom was already explicitly rejected
  const viableRules = orderedRules.filter(
    (r) => !r.requiredSymptoms.some((req) => rejectedIds.has(req))
  );

  // If a rule already has some matched symptoms, ask its remaining symptoms first
  viableRules.sort((a, b) => {
    const aHits = [...a.requiredSymptoms, ...a.optionalSymptoms].filter((id) =>
      checkedIds.has(id)
    ).length;
    const bHits = [...b.requiredSymptoms, ...b.optionalSymptoms].filter((id) =>
      checkedIds.has(id)
    ).length;
    return bHits - aHits;
  });

  for (const rule of viableRules) {
    const candidates = [...rule.requiredSymptoms, ...rule.optionalSymptoms];
    for (const symId of candidates) {
      if (!checkedIds.has(symId) && !rejectedIds.has(symId)) {
        const sym = symptomMap.get(symId);
        if (sym) return sym;
      }
    }
  }
  return null;
}

export function getVisualDescription(plot: PlotState): string {
  if (!plot.crop) return 'Petak tanah kosong.';
  if (plot.stage === 0) {
    return 'Tunas bibit masih muda dan tampak segar. Jaga kelembapan tanah agar tumbuh ke tahap berikutnya.';
  }

  switch (plot.disease) {
    case 'healthy':
      return plot.stage === 2
        ? 'Tanaman tumbuh subur, daun hijau cerah, dan buah sudah matang sempurna! Siap dipanen.'
        : 'Tanaman tampak sehat dengan daun hijau segar tanpa tanda hama atau bercak.';
    case 'thrips':
      return 'Daun muda tampak keriting/menggulung ke atas dan berwarna pucat kehijauan. Coba periksa lebih dekat dengan Kaca Pembesar.';
    case 'nitrogen_def':
      return 'Pertumbuhan tanaman terlihat lebih pendek/kerdil dan daun bagian bawah menguning merata. Coba ukur kadar hara dengan Soil Tester.';
    case 'early_blight':
      return 'Terlihat bercak-bercak cokelat gelap pada daun bawah, dan sebagian daun mulai menunduk menguning.';
    case 'powdery_mildew':
      return 'Ada lapisan serbuk putih keabu-abuan seperti tepung menempel di permukaan daun dan buah.';
  }
}

export function getTrueReadingsForPlot(plot: PlotState): {
  loupeText: string;
  loupeAutoSymptoms: string[];
  soilText: string;
  soilAutoSymptoms: string[];
} {
  let loupeText = 'Tidak ditemukan kutu atau spora jamur pada permukaan daun.';
  const loupeAutoSymptoms: string[] = [];

  if (plot.disease === 'thrips') {
    loupeText =
      '🔎 Terdeteksi kutu kecil / tungau (Thrips) bergerak di permukaan dan balik daun muda!';
    loupeAutoSymptoms.push('G02');
  } else if (plot.disease === 'powdery_mildew') {
    loupeText =
      '🔎 Terlihat koloni hifa & spora putih halus menyebar di permukaan daun dan buah!';
    loupeAutoSymptoms.push('G10');
  } else if (plot.disease === 'early_blight') {
    loupeText =
      '🔎 Terlihat bercak jaringan mati (nekrosis) dengan cincin konsentris di daun bawah.';
  }

  const soilAutoSymptoms: string[] = [];
  const nStatus =
    plot.nitrogenLevel < 40
      ? 'RENDAH ⚠️'
      : plot.nitrogenLevel < 65
        ? 'Sedang'
        : 'Baik';
  const hStatus = plot.humidity >= 75 ? 'TINGGI ⚠️' : 'Normal';

  if (plot.nitrogenLevel < 40) soilAutoSymptoms.push('G05');
  if (plot.humidity >= 75) soilAutoSymptoms.push('G09');

  const soilText = `📟 Nitrogen (N): ${plot.nitrogenLevel}% (${nStatus}) | Kelembapan: ${plot.humidity}% (${hStatus}) | pH Tanah: 6.4`;

  return {
    loupeText,
    loupeAutoSymptoms,
    soilText,
    soilAutoSymptoms,
  };
}
