/**
 * Pure presentation helpers that map internal forensic codes (`MODxxx`, `EVxxxx`, `MODELxxxx`,
 * `rule_id`, failure codes) into clear, everyday English for non-technical users while preserving
 * raw technical identifiers for collapsible audit drawers.
 */

export const MODEL_CATALOG = {
  MODEL0001: {
    name: "ResNet-50",
    role: "CNN Visual Detector",
    family: "Residual CNN",
    experimentId: "EXP0001",
    description: "Analyzes local facial textures and visual artifacts using a deep residual network.",
  },
  MODEL0003: {
    name: "EfficientNet-B4",
    role: "Fine-Detail CNN",
    family: "Compound CNN",
    experimentId: "EXP0007",
    description: "Examines multi-scale surface details and subtle blending patterns.",
  },
  MODEL0004: {
    name: "ViT-B/16",
    role: "Vision Transformer",
    family: "Vision Transformer",
    experimentId: "EXP0008",
    description: "Evaluates global facial geometry and lighting consistency across image patches.",
  },
};

export function getModelMeta(modelId, fallbackArchitecture = "") {
  if (modelId && MODEL_CATALOG[modelId]) {
    return MODEL_CATALOG[modelId];
  }
  return {
    name: fallbackArchitecture || modelId || "AI Detector",
    role: "AI Specialist",
    family: "Neural Network",
    experimentId: "—",
    description: "Trained synthetic-face detection specialist.",
  };
}

export function humanizeModelName(modelId, fallbackArchitecture = "") {
  return getModelMeta(modelId, fallbackArchitecture).name;
}

export function humanizeModelList(specialistModels, fallbackModelId) {
  const list =
    Array.isArray(specialistModels) && specialistModels.length > 0
      ? specialistModels
      : fallbackModelId
        ? [fallbackModelId]
        : [];
  if (list.length === 0) return "—";
  return list.map((id) => humanizeModelName(id)).join(", ");
}

export function humanizeMode(mode) {
  if (String(mode || "").toLowerCase() === "k3") return "Multi-Model (3 AI)";
  return "Single Model";
}

export function humanizeDecision(decisionWord) {
  switch (decisionWord) {
    case "Real":
      return {
        raw: "Real",
        badge: "Likely Real",
        title: "Likely Authentic Photo",
        tone: "Real",
        summary: "AI and forensic checks indicate this image is likely a genuine photograph.",
      };
    case "Fake":
      return {
        raw: "Fake",
        badge: "Likely AI-Generated",
        title: "Likely AI-Generated Image",
        tone: "Fake",
        summary: "AI and forensic checks detected strong indicators of synthetic AI generation.",
      };
    case "Inconclusive":
      return {
        raw: "Inconclusive",
        badge: "Inconclusive",
        title: "Inconclusive — Needs Human Review",
        tone: "Inconclusive",
        summary:
          "Signals were mixed or confidence was not high enough, so the system abstained instead of guessing.",
      };
    case "Unknown":
      return {
        raw: "Unknown",
        badge: "Unable to Verify",
        title: "Unable to Verify Authenticity",
        tone: "Unknown",
        summary:
          "No AI detector score was available for this check, so authenticity could not be evaluated.",
      };
    default:
      return {
        raw: decisionWord || "",
        badge: decisionWord || "Pending",
        title: decisionWord || "Analysis in Progress",
        tone: "Unknown",
        summary: "Waiting for forensic checks to complete.",
      };
  }
}

const RULE_EXPLANATIONS = {
  validated_positive_lean_fake:
    "The AI detector score crossed the synthetic-generation threshold with sufficient supporting signal quality.",
  validated_negative_lean_real:
    "The AI detector score stayed clearly in the authentic-photograph range with sufficient supporting signal quality.",
  contested_directional_evidence_inconclusive:
    "Different AI models disagreed on this image, so the system marked the result inconclusive rather than guessing.",
  conflicting_evidence_inconclusive:
    "Supporting forensic signals conflicted with one another, so human review is recommended.",
  low_decision_confidence_inconclusive:
    "Overall reliability fell below the safety threshold for a firm Real/Fake verdict, so the system abstained.",
  no_directional_evidence_unknown:
    "No trained AI detector model was loaded to score this image, so authenticity could not be determined.",
  unmapped_positive_class_unknown:
    "The detector output could not be safely mapped to an authenticity label.",
};

export function humanizeRule(ruleId, lean = "") {
  if (ruleId && RULE_EXPLANATIONS[ruleId]) {
    return RULE_EXPLANATIONS[ruleId];
  }
  if (lean === "contested") {
    return "Detectors showed mixed signals on this image, so the result was safely marked inconclusive.";
  }
  if (lean === "no_directional_evidence") {
    return "No AI authenticity score was produced for this case.";
  }
  return "Verdict derived from combining validated forensic checks with calibrated reliability scores.";
}

const EVIDENCE_TYPE_LABELS = {
  face_detection: {
    title: "Face Detection Check",
    summary: "Verifies that a single clear human face is visible in the frame.",
  },
  face_quality: {
    title: "Image Sharpness & Clarity",
    summary: "Measures resolution, focus sharpness, and visual detail quality.",
  },
  image_statistics: {
    title: "Lighting & Contrast Profile",
    summary: "Checks brightness range, exposure balance, and overall tonal distribution.",
  },
  color_distribution: {
    title: "Color Balance Analysis",
    summary: "Inspects RGB color channels for unnatural saturation or color shifts.",
  },
  compression_artifacts: {
    title: "JPEG & Compression Check",
    summary: "Detects heavy re-compression or block artifacts that can mask forensic clues.",
  },
  frequency_domain: {
    title: "Frequency Pattern Analysis",
    summary: "Examines high-frequency pixel patterns often altered by AI image generators.",
  },
  texture_analysis: {
    title: "Skin & Surface Texture Check",
    summary: "Evaluates micro-texture consistency across the face and background.",
  },
  metadata: {
    title: "File & Camera Metadata",
    summary: "Inspects embedded file format, dimensions, and EXIF metadata headers.",
  },
  deep_learning_prediction: {
    title: "AI Detector Analysis",
    summary: "Neural network assessment comparing the image against real and AI-generated faces.",
  },
  explainability_input: {
    title: "Visual Attention Heatmap",
    summary: "Spatial Grad-CAM map highlighting regions that influenced the AI detector.",
  },
  fused_conclusion: {
    title: "Combined Evidence Synthesis",
    summary: "Combines all validated forensic checks and AI detector outputs into one consensus.",
  },
  confidence: {
    title: "Reliability Assessment",
    summary: "Estimates how trustworthy the overall analysis is based on calibration and signal health.",
  },
};

export function humanizeEvidenceType(evidenceType, item = null) {
  const base = EVIDENCE_TYPE_LABELS[evidenceType] || {
    title: String(evidenceType || "Forensic Check")
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase()),
    summary: "Recorded forensic check.",
  };
  if (evidenceType === "deep_learning_prediction" && item) {
    const mid = item.processed_output?.model_id || item.raw_output?.model_id;
    const arch = item.raw_output?.architecture;
    if (mid || arch) {
      return {
        ...base,
        title: `AI Detector — ${humanizeModelName(mid, arch)}`,
      };
    }
  }
  return base;
}

const MODULE_LABELS = {
  MOD001: "Image Upload Check",
  MOD002: "Image & Face Verification",
  MOD003: "Visual Forensics",
  MOD004: "AI Detector",
  MOD005: "Evidence Storage",
  MOD006: "Quality Verification",
  MOD007: "Result Synthesis",
  MOD008: "Verdict Engine",
  MOD009: "Reliability Estimator",
  MOD010: "Heatmap Builder",
  MOD011: "Explanation Builder",
  MOD012: "Report Generator",
  MOD013: "Server API",
  MOD014: "Web Interface",
  MOD015: "Case History",
  MOD016: "System Notice",
};

export function humanizeModule(moduleId) {
  return MODULE_LABELS[moduleId] || moduleId || "System";
}

const QUALITY_LABELS = {
  high: "High Reliability",
  medium: "Moderate Reliability",
  low: "Low Reliability",
  unusable: "Not Usable",
};

export function humanizeQuality(quality) {
  return QUALITY_LABELS[quality] || quality || "Unknown";
}

const FAILURE_COPY = {
  no_face: {
    title: "No Clear Face Detected",
    message:
      "We could not detect a clear human face in this image. Please upload a clear, front-facing portrait.",
  },
  multiple_faces: {
    title: "Multiple Faces Detected",
    message:
      "This platform checks one face at a time. Please crop the photo to a single face and upload again.",
  },
  corrupted_image: {
    title: "Unreadable Image File",
    message:
      "This file appears damaged or unreadable. Try re-saving it as a standard JPG or PNG image.",
  },
  unsupported_format: {
    title: "Unsupported File Type",
    message: "Please upload an image in JPG, JPEG, PNG, or WEBP format.",
  },
  model_unavailable: {
    title: "AI Detector Model Not Loaded",
    message:
      "One or more AI model weights are not installed on this server yet, so that specialist was skipped.",
  },
  low_confidence: {
    title: "Lower Confidence Notice",
    message:
      "Overall reliability is lower than usual for this image. Please inspect the visual heatmap and individual checks before drawing conclusions.",
  },
  timeout: {
    title: "Analysis Timed Out",
    message: "The server took too long to finish analyzing this image. Please try again.",
  },
  unexpected_error: {
    title: "Analysis Error",
    message: "Something unexpected happened while processing this request.",
  },
};

export function humanizeFailure(failure) {
  const rec =
    failure && typeof failure === "object"
      ? failure
      : { name: "unexpected_error", detail: String(failure || "") };
  const mapped = FAILURE_COPY[rec.name] || FAILURE_COPY.unexpected_error;
  const isNetwork = Boolean(rec.isNetworkError);
  if (isNetwork) {
    return {
      title: "Cannot Connect to Analysis Server",
      message: rec.detail || "Backend API is unreachable. No decision was produced.",
      stageLabel: humanizeModule(rec.module_id),
    };
  }
  return {
    title: mapped.title,
    message:
      rec.name === "unexpected_error" && rec.detail
        ? rec.detail
        : mapped.message,
    stageLabel: humanizeModule(rec.module_id),
  };
}

export function formatConfidencePercent(value) {
  if (value === null || value === undefined || value === "") {
    return "Not estimated";
  }
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return "Not estimated";
  }
  return `${Math.round(Math.max(0, Math.min(1, num)) * 100)}%`;
}

export function humanizeLimitation(text) {
  if (!text || typeof text !== "string") return text;
  if (/decision_confidence is empty/i.test(text)) {
    return "Overall trust score could not be estimated because directional AI evidence was missing or uncertain.";
  }
  if (/Single-source directional lean/i.test(text)) {
    return "This verdict relied on a single AI detector; running multiple models provides stronger cross-checking.";
  }
  return text
    .replace(/\bMOD00\d\b|\bMOD01\d\b/g, (m) => humanizeModule(m))
    .replace(/\bMODEL000[134]\b/g, (m) => humanizeModelName(m));
}
