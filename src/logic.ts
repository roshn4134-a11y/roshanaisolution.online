export type ThemeMode = 'dark' | 'light';

export type CapabilityDomain = 'AI SYSTEMS' | 'PLATFORM & API' | 'DELIVERY & OPS';

export type CapabilitySchematicKey =
  | 'legacy-api'
  | 'outbound-signals'
  | 'forward-deployed'
  | 'cost-latency';

export interface CapabilityItem {
  readonly index: string;
  readonly domain: CapabilityDomain;
  readonly title: string;
  readonly architecture: string;
  readonly workflow: string;
  readonly imageSrc?: string;
  readonly schematicKey?: CapabilitySchematicKey;
  readonly imageAlt: string;
}

export interface RopeNode {
  x: number;
  y: number;
  oldX: number;
  oldY: number;
}

export interface CameraFlightState {
  z: number;
  y: number;
  fov: number;
  roll: number;
}

export interface TiltTransform {
  rx: number;
  ry: number;
  gx: number;
  gy: number;
}

export const THEME_STORAGE_KEY = 'roshan_founder_theme';
export const FOUNDER_EMAIL = 'hello@roshaniaisolution.online';
export const CAPABILITY_AUTO_ADVANCE_MS = 4000;

export const CAPABILITIES: readonly CapabilityItem[] = [
  {
    index: '01',
    domain: 'AI SYSTEMS',
    title: 'Agentic Workflows',
    architecture: 'Multi-step agents that call APIs and recover cleanly from errors inside strict guardrails.',
    workflow: 'Monitor solicitation portals, filter by criteria, extract deadlines, and update a CRM record for human review.',
    imageSrc: './src/assets/images/example_01_agentic_routing_1797090518793.jpg',
    imageAlt: 'Architectural studio render of optical glass agentic workflow nodes enclosed within a brushed steel guardrail frame',
  },
  {
    index: '02',
    domain: 'AI SYSTEMS',
    title: 'Human-in-the-Loop Verification',
    architecture: 'Confidence thresholds, programmatic checks, and mandatory human sign-off gates.',
    workflow: 'Flag low-confidence clauses against a configurable threshold, display the source paragraph, and block unverified output.',
    imageSrc: './src/assets/images/example_02_hitl_gate_1797090520334.jpg',
    imageAlt: 'Architectural photograph of stacked glass document plates passing through a cobalt optical scanner gate and micrometer bridge',
  },
  {
    index: '03',
    domain: 'AI SYSTEMS',
    title: 'Data & Intelligence Synthesis',
    architecture: 'Ingest, deduplicate, and cross-reference public datasets into unified operational records.',
    workflow: 'Match public contract awards to company structures to surface the exact proposal contact.',
    imageSrc: './src/assets/images/example_03_data_prism_1797090520377.jpg',
    imageAlt: 'Macro photograph of translucent data sheets converging through a beveled crystal prism into a structured geometric grid',
  },
  {
    index: '04',
    domain: 'PLATFORM & API',
    title: 'Full-Stack Software',
    architecture: 'Production web apps, role-based auth, databases, and APIs built with edge-case testing.',
    workflow: 'A compliance workspace with team roles, structured document parsing, and audit-ready report export.',
    imageSrc: './src/assets/images/example_04_platform_stack_1797090520605.jpg',
    imageAlt: 'Industrial render of interlocking anodized titanium and frosted architectural glass tiers with cobalt seam lighting',
  },
  {
    index: '05',
    domain: 'AI SYSTEMS',
    title: 'Document Extraction & RAG',
    architecture: 'Structured PDF parsing, page-level citations, and schema-validated JSON output.',
    workflow: 'Turn a dense multi-volume solicitation into a requirements matrix mapped to exact page and section.',
    imageSrc: './src/assets/images/example_05_citation_rag_1797090519944.jpg',
    imageAlt: 'Editorial technical photograph of bound RFP folios with index dividers and a cobalt optical alignment beam',
  },
  {
    index: '06',
    domain: 'PLATFORM & API',
    title: 'Interactive Web Experiences',
    architecture: 'Fast, accessible interactive interfaces designed for direct hands-on product evaluation.',
    workflow: 'A live browser workspace where a prospect tests document extraction on a sample solicitation.',
    imageSrc: './src/assets/images/example_06_web_surface_1797090520438.jpg',
    imageAlt: 'Architectural render of a curved optical glass surface displaying a deep cobalt and slate topographic mesh grid',
  },
  {
    index: '07',
    domain: 'PLATFORM & API',
    title: 'Legacy & API Integration',
    architecture: 'Middleware, resilient webhooks, and two-way schema mapping to CRMs and internal databases.',
    workflow: 'Synchronize verified research outputs directly into a self-hosted CRM without manual re-entry.',
    schematicKey: 'legacy-api',
    imageAlt: 'Architectural schematic of bidirectional middleware mapping legacy databases into modern CRM APIs via webhook gates',
  },
  {
    index: '08',
    domain: 'DELIVERY & OPS',
    title: 'B2B Outbound Systems',
    architecture: 'Signal-based targeting and verified contacts, with a human approving every outbound message.',
    workflow: 'Detect live bids 7 to 30 days from deadline and draft a focused briefing note for operator review.',
    schematicKey: 'outbound-signals',
    imageAlt: 'Architectural schematic of live bid signal detection 7 to 30 days from deadline routed through human approval',
  },
  {
    index: '09',
    domain: 'DELIVERY & OPS',
    title: 'Forward-Deployed Engineering',
    architecture: 'Direct bottleneck diagnosis, technical roadmaps, and working proof-of-concept builds.',
    workflow: 'Replace a brittle spreadsheet-and-PDF review step with a streamlined browser workflow.',
    schematicKey: 'forward-deployed',
    imageAlt: 'Architectural schematic converting manual spreadsheet and PDF review bottlenecks into a structured browser workflow',
  },
  {
    index: '10',
    domain: 'DELIVERY & OPS',
    title: 'Cost & Latency Optimization',
    architecture: 'Tiered model routing, semantic caching, and structured prompt compression.',
    workflow: 'Route routine classification to fast compact models while reserving frontier models for deep synthesis.',
    schematicKey: 'cost-latency',
    imageAlt: 'Architectural schematic of semantic caching and dual-tier model routing separating routine classification from synthesis',
  },
] as const;

export function parseThemePreference(
  storage: Pick<Storage, 'getItem'> | null | undefined,
  fallback: ThemeMode = 'dark'
): ThemeMode {
  if (!storage) return fallback;
  try {
    const val = storage.getItem(THEME_STORAGE_KEY);
    if (val === 'light' || val === 'dark') {
      return val;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export function saveThemePreference(
  theme: ThemeMode,
  storage: Pick<Storage, 'setItem'> | null | undefined
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(THEME_STORAGE_KEY, theme);
    return true;
  } catch {
    return false;
  }
}

export function resolveFounderRoute(hash: string): boolean {
  const normalized = (hash || '').trim().toLowerCase();
  return (
    normalized === '#founder' ||
    normalized.startsWith('#founder-') ||
    normalized.startsWith('#founder/')
  );
}

export function calculateScrollDepthPercent(
  scrollTop: number,
  scrollHeight: number,
  viewportHeight: number
): number {
  const maxScroll = scrollHeight - viewportHeight;
  if (!Number.isFinite(maxScroll) || maxScroll <= 0) {
    return 0;
  }
  const ratio = Math.min(1, Math.max(0, scrollTop / maxScroll));
  return Math.round(ratio * 100);
}

export function wrapCapabilityIndex(index: number, total = CAPABILITIES.length): number {
  if (total <= 0 || !Number.isFinite(index)) return 0;
  const mod = Math.trunc(index) % total;
  return mod < 0 ? mod + total : mod;
}

export function computeSpotlightTilt(
  normX: number,
  normY: number,
  maxDeg = 9
): TiltTransform {
  const cx = Number.isFinite(normX) ? Math.min(0.5, Math.max(-0.5, normX)) : 0;
  const cy = Number.isFinite(normY) ? Math.min(0.5, Math.max(-0.5, normY)) : 0;
  return {
    rx: Number((-cy * maxDeg * 2).toFixed(2)),
    ry: Number((cx * maxDeg * 2).toFixed(2)),
    gx: Number(((cx + 0.5) * 100).toFixed(1)),
    gy: Number(((cy + 0.5) * 100).toFixed(1)),
  };
}

export function computeCordPullState(
  deltaY: number,
  threshold = 34,
  maxPull = 62
): { clampedPull: number; triggered: boolean } {
  const safeDelta = Number.isFinite(deltaY) ? Math.max(0, deltaY) : 0;
  const clampedPull = Math.min(maxPull, safeDelta);
  return {
    clampedPull,
    triggered: clampedPull >= threshold,
  };
}

export function computeCameraFlight(progress: number): CameraFlightState {
  const t = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const eased = t * 0.85 + t * t * 0.15;
  return {
    z: 30 - eased * 138,
    y: Math.sin(t * Math.PI) * -1.1 - t * 0.6,
    fov: 58 - t * 16,
    roll: Math.sin(t * Math.PI * 2) * 0.028,
  };
}

export function stepVerletRope(
  nodes: RopeNode[],
  anchorX: number,
  anchorY: number,
  segmentLength: number,
  dt: number,
  options?: {
    endPinned?: { x: number; y: number } | null;
    gravity?: number;
    damping?: number;
    windX?: number;
    iterations?: number;
  }
): void {
  if (nodes.length < 2) return;
  const safeDt = Math.min(0.032, Math.max(0.004, dt));
  const gravity = options?.gravity ?? 1550;
  const damping = options?.damping ?? 0.965;
  const windX = options?.windX ?? 0;
  const iterations = options?.iterations ?? 6;
  const endPinned = options?.endPinned ?? null;

  for (let i = 1; i < nodes.length; i += 1) {
    const node = nodes[i];
    if (i === nodes.length - 1 && endPinned) {
      node.x = endPinned.x;
      node.y = endPinned.y;
      node.oldX = endPinned.x;
      node.oldY = endPinned.y;
      continue;
    }
    const vx = (node.x - node.oldX) * damping;
    const vy = (node.y - node.oldY) * damping;
    node.oldX = node.x;
    node.oldY = node.y;
    node.x += vx + windX * safeDt * safeDt;
    node.y += vy + gravity * safeDt * safeDt;
  }

  for (let iter = 0; iter < iterations; iter += 1) {
    nodes[0].x = anchorX;
    nodes[0].y = anchorY;
    if (endPinned) {
      const last = nodes[nodes.length - 1];
      last.x = endPinned.x;
      last.y = endPinned.y;
    }

    for (let i = 0; i < nodes.length - 1; i += 1) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const diff = (dist - segmentLength) / dist;

      const aPinned = i === 0;
      const bPinned = i + 1 === nodes.length - 1 && Boolean(endPinned);

      if (aPinned && bPinned) {
        continue;
      } else if (aPinned) {
        b.x -= dx * diff;
        b.y -= dy * diff;
      } else if (bPinned) {
        a.x += dx * diff;
        a.y += dy * diff;
      } else {
        a.x += dx * diff * 0.5;
        a.y += dy * diff * 0.5;
        b.x -= dx * diff * 0.5;
        b.y -= dy * diff * 0.5;
      }
    }
  }
}

export function computeAdaptiveParticleCount(
  currentCount: number,
  avgFps: number,
  minCount = 500
): number {
  if (!Number.isFinite(avgFps) || avgFps >= 30) {
    return currentCount;
  }
  if (currentCount <= minCount) {
    return minCount;
  }
  const reduced = Math.floor(currentCount * 0.55);
  return Math.max(minCount, reduced);
}

export function computeLenisWarpFactor(velocity: number, maxBoost = 1.8): number {
  if (!Number.isFinite(velocity) || !Number.isFinite(maxBoost) || maxBoost <= 0) {
    return 0;
  }
  const speed = Math.abs(velocity);
  const normalized = 1 - Math.exp(-speed * 0.045);
  return Number(Math.min(maxBoost, normalized * maxBoost).toFixed(4));
}

export function computePolyhedronPulse(elapsedSec: number, durationSec = 1.1): number {
  if (!Number.isFinite(elapsedSec) || !Number.isFinite(durationSec) || durationSec <= 0) {
    return 0;
  }
  if (elapsedSec < 0 || elapsedSec >= durationSec) {
    return 0;
  }
  const t = elapsedSec / durationSec;
  const decay = Math.exp(-t * 3.6);
  const ripple = 0.5 + 0.5 * Math.cos(t * Math.PI * 3);
  return Number(Math.max(0, Math.min(1, decay * (0.65 + 0.35 * ripple))).toFixed(4));
}

export function computeNextAutoAdvanceIndex(
  currentIndex: number,
  total: number,
  isPaused: boolean,
  isReducedMotion: boolean
): number {
  if (!Number.isFinite(total) || total <= 0) return 0;
  const safeCurrent = wrapCapabilityIndex(currentIndex, total);
  if (isPaused || isReducedMotion) return safeCurrent;
  return wrapCapabilityIndex(safeCurrent + 1, total);
}

export function computeAutoAdvanceRemainingMs(
  elapsedMs: number,
  totalMs = CAPABILITY_AUTO_ADVANCE_MS
): number {
  if (!Number.isFinite(totalMs) || totalMs <= 0) return CAPABILITY_AUTO_ADVANCE_MS;
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return totalMs;
  if (elapsedMs >= totalMs) return 0;
  return Math.round(totalMs - elapsedMs);
}

export interface PipelineStage {
  readonly step: string;
  readonly title: string;
  readonly summary: string;
  readonly control: string;
}

export const PIPELINE_STAGES: readonly PipelineStage[] = [
  {
    step: '01',
    title: 'Solicitation Ingest',
    summary: 'Parse multi-volume RFP documents, amendments, and attachments into normalized structural blocks.',
    control: 'Layout tree + amendment diff',
  },
  {
    step: '02',
    title: 'Page-Level Citation Lock',
    summary: 'Bind every extracted requirement, page limit, and clause directly to source document page and section.',
    control: 'Schema-validated JSON + anchor',
  },
  {
    step: '03',
    title: 'Guardrailed Verification',
    summary: 'Run deterministic confidence checks and flag ambiguous requirements against configurable thresholds.',
    control: 'Block unverified outputs',
  },
  {
    step: '04',
    title: 'Human Review Sign-Off',
    summary: 'Surface source paragraphs beside each finding so a person inspects and signs off before delivery.',
    control: 'Human-reviewed final gate',
  },
] as const;

export const POLYHEDRON_TITLES: readonly string[] = [
  'Icosahedron Guardrail Core',
  'Stella Octangula Verification',
  'Dodecahedron Data Synthesis',
  'Compound Cubic Platform',
  'Hexagonal Extraction Spire',
  'Torus-Knot Spatial Surface',
  'Dual Bipyramid API Bridge',
  'Geodesic Signal Beacon',
  'Pentagonal Field Architecture',
  'Tri-Beam Optical Diamond',
] as const;

export function matchCapabilityCustomImage(
  capabilityNumber: number,
  customFiles: Record<string, string> | null | undefined
): string | null {
  if (!customFiles || !Number.isFinite(capabilityNumber)) return null;
  const num = Math.trunc(capabilityNumber);
  if (num < 1) return null;
  const pattern = new RegExp(`^0?${num}(?:[^0-9]|$)`);
  const sortedKeys = Object.keys(customFiles).sort();
  for (const fullPath of sortedKeys) {
    const fileName = fullPath.split('/').pop() || '';
    if (pattern.test(fileName)) {
      const url = customFiles[fullPath];
      if (url) return url;
    }
  }
  return null;
}


