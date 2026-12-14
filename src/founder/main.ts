import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { FounderAudioEngine } from './audio';
import {
  CAPABILITIES,
  CAPABILITY_AUTO_ADVANCE_MS,
  CapabilitySchematicKey,
  FOUNDER_EMAIL,
  PIPELINE_STAGES,
  POLYHEDRON_TITLES,
  ThemeMode,
  calculateScrollDepthPercent,
  computeAutoAdvanceRemainingMs,
  computeLenisWarpFactor,
  computeNextAutoAdvanceIndex,
  computeSpotlightTilt,
  matchCapabilityCustomImage,
  parseThemePreference,
  resolveFounderRoute,
  saveThemePreference,
  wrapCapabilityIndex,
} from './logic';
import { PullCordController } from './pullcord';
import type { FounderSceneHandle } from './scene';

const CUSTOM_EXAMPLE_IMAGES = import.meta.glob(
  '../../examples/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP,AVIF}',
  { eager: true, query: '?url', import: 'default' }
) as Record<string, string>;

gsap.registerPlugin(ScrollTrigger);

function attachHoloTilt(
  el: HTMLElement | null,
  getReducedMotion: () => boolean,
  maxDeg: number,
  cssPrefix: string
): void {
  if (!el || !window.matchMedia('(hover: hover)').matches) return;
  el.addEventListener('pointermove', (e) => {
    if (getReducedMotion()) return;
    const rect = el.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    const t = computeSpotlightTilt(nx, ny, maxDeg);
    el.style.setProperty(`--${cssPrefix}-rx`, `${t.rx}deg`);
    el.style.setProperty(`--${cssPrefix}-ry`, `${t.ry}deg`);
    el.style.setProperty(`--${cssPrefix}-gx`, `${t.gx}%`);
    el.style.setProperty(`--${cssPrefix}-gy`, `${t.gy}%`);
  });
  el.addEventListener('pointerleave', () => {
    el.style.setProperty(`--${cssPrefix}-rx`, '0deg');
    el.style.setProperty(`--${cssPrefix}-ry`, '0deg');
  });
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
  text?: string
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => {
    node.setAttribute(k, String(v));
  });
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

interface SchematicNodeSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  tag: string;
  title: string;
  accent?: boolean;
}

interface SchematicEdgeSpec {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label?: string;
}

const SCHEMATIC_SPECS: Record<
  CapabilitySchematicKey,
  {
    header: string;
    subtitle: string;
    nodes: SchematicNodeSpec[];
    edges: SchematicEdgeSpec[];
    footer: string;
  }
> = {
  'legacy-api': {
    header: 'BIDIRECTIONAL MIDDLEWARE · SCHEMA BRIDGE',
    subtitle: 'WEBHOOKS + TWO-WAY CRM MAPPING',
    nodes: [
      { x: 34, y: 112, w: 158, h: 126, tag: 'SOURCE 01', title: 'Legacy SQL & Files' },
      { x: 241, y: 92, w: 158, h: 166, tag: 'GATEWAY 02', title: 'Transform & Queue', accent: true },
      { x: 448, y: 112, w: 158, h: 126, tag: 'TARGET 03', title: 'Self-Hosted CRM' },
    ],
    edges: [
      { x1: 192, y1: 152, x2: 241, y2: 152, label: 'SYNC' },
      { x1: 241, y1: 198, x2: 192, y2: 198 },
      { x1: 399, y1: 152, x2: 448, y2: 152, label: 'API' },
      { x1: 448, y1: 198, x2: 399, y2: 198 },
    ],
    footer: 'IDEMPOTENT RETRY · SCHEMA LOCK · TWO-WAY AUDIT LOG',
  },
  'outbound-signals': {
    header: 'B2B OUTBOUND · SIGNAL & HUMAN APPROVAL',
    subtitle: 'LIVE BID WINDOW 7–30 DAYS OUT',
    nodes: [
      { x: 34, y: 112, w: 158, h: 126, tag: 'SIGNAL 01', title: 'Live Bid Monitor' },
      { x: 241, y: 112, w: 158, h: 126, tag: 'SYNTHESIS 02', title: 'Verified Briefing' },
      { x: 448, y: 92, w: 158, h: 166, tag: 'GATE 03', title: 'Human Approval', accent: true },
    ],
    edges: [
      { x1: 192, y1: 175, x2: 241, y2: 175, label: '7-30D' },
      { x1: 399, y1: 175, x2: 448, y2: 175, label: 'DRAFT' },
    ],
    footer: 'VERIFIED CONTACTS ONLY · ZERO UNREVIEWED SENDS',
  },
  'forward-deployed': {
    header: 'FORWARD-DEPLOYED · WORKFLOW REPLACEMENT',
    subtitle: 'BOTTLENECK DIAGNOSIS TO LIVE TOOL',
    nodes: [
      { x: 34, y: 112, w: 158, h: 126, tag: 'MANUAL 01', title: 'PDF + Sheet Queue' },
      { x: 241, y: 112, w: 158, h: 126, tag: 'BUILD 02', title: 'Parser & Rules' },
      { x: 448, y: 92, w: 158, h: 166, tag: 'LIVE 03', title: 'Browser Workspace', accent: true },
    ],
    edges: [
      { x1: 192, y1: 175, x2: 241, y2: 175, label: 'MAP' },
      { x1: 399, y1: 175, x2: 448, y2: 175, label: 'SHIP' },
    ],
    footer: 'FAST DIAGNOSTIC · WORKING POC · OPERATOR HANDOFF',
  },
  'cost-latency': {
    header: 'COST & LATENCY · TWO-TIER MODEL ROUTER',
    subtitle: 'SEMANTIC CACHE + PROMPT COMPRESSION',
    nodes: [
      { x: 34, y: 112, w: 158, h: 126, tag: 'CACHE 01', title: 'Semantic Filter' },
      { x: 241, y: 74, w: 158, h: 92, tag: 'TIER A · FAST', title: 'Small Classifier', accent: true },
      { x: 241, y: 184, w: 158, h: 92, tag: 'TIER B · DEEP', title: 'Synthesis Model' },
      { x: 448, y: 112, w: 158, h: 126, tag: 'OUTPUT 04', title: 'Validated JSON' },
    ],
    edges: [
      { x1: 192, y1: 154, x2: 241, y2: 120, label: 'FAST' },
      { x1: 192, y1: 196, x2: 241, y2: 230, label: 'DEEP' },
      { x1: 399, y1: 120, x2: 448, y2: 154 },
      { x1: 399, y1: 230, x2: 448, y2: 196 },
    ],
    footer: 'ROUTINE TO SMALL MODELS · COMPLEXITY ESCALATION',
  },
};

function renderCapabilitySchematic(
  container: HTMLElement,
  key: CapabilitySchematicKey,
  alt: string
): void {
  const spec = SCHEMATIC_SPECS[key];
  container.replaceChildren();

  const svg = svgEl('svg', {
    viewBox: '0 0 640 360',
    role: 'img',
    'aria-label': alt,
  });

  // Fine architectural blueprint grid
  const defs = svgEl('defs', {});
  const pattern = svgEl('pattern', {
    id: `grid-${key}`,
    width: 32,
    height: 32,
    patternUnits: 'userSpaceOnUse',
  });
  pattern.appendChild(
    svgEl('path', {
      d: 'M 32 0 L 0 0 0 32',
      fill: 'none',
      stroke: 'var(--f-border)',
      'stroke-width': 0.8,
      opacity: 0.45,
    })
  );
  defs.appendChild(pattern);
  svg.appendChild(defs);

  svg.appendChild(
    svgEl('rect', {
      x: 0,
      y: 0,
      width: 640,
      height: 360,
      fill: `url(#grid-${key})`,
    })
  );

  // Outer blueprint frame
  svg.appendChild(
    svgEl('rect', {
      x: 16,
      y: 16,
      width: 608,
      height: 328,
      rx: 10,
      fill: 'none',
      stroke: 'var(--f-border)',
      'stroke-width': 1.2,
    })
  );

  svg.appendChild(
    svgEl(
      'text',
      {
        x: 34,
        y: 44,
        fill: 'var(--f-accent-text)',
        'font-family': 'var(--f-mono)',
        'font-size': 11,
        'font-weight': 700,
        'letter-spacing': '0.1em',
      },
      spec.header
    )
  );

  svg.appendChild(
    svgEl(
      'text',
      {
        x: 606,
        y: 44,
        'text-anchor': 'end',
        fill: 'var(--f-muted)',
        'font-family': 'var(--f-mono)',
        'font-size': 10.5,
        'letter-spacing': '0.06em',
      },
      spec.subtitle
    )
  );

  svg.appendChild(
    svgEl('line', {
      x1: 34,
      y1: 58,
      x2: 606,
      y2: 58,
      stroke: 'var(--f-border)',
      'stroke-width': 1,
    })
  );

  // Connection paths
  spec.edges.forEach((edge) => {
    svg.appendChild(
      svgEl('line', {
        x1: edge.x1,
        y1: edge.y1,
        x2: edge.x2,
        y2: edge.y2,
        stroke: 'var(--f-accent)',
        'stroke-width': 2,
        'stroke-dasharray': '4 3',
      })
    );
    svg.appendChild(
      svgEl('circle', {
        cx: edge.x2,
        cy: edge.y2,
        r: 3.5,
        fill: 'var(--f-accent)',
      })
    );
    if (edge.label) {
      const mx = (edge.x1 + edge.x2) / 2;
      const my = (edge.y1 + edge.y2) / 2 - 8;
      svg.appendChild(
        svgEl(
          'text',
          {
            x: mx,
            y: my,
            'text-anchor': 'middle',
            fill: 'var(--f-accent-text)',
            'font-family': 'var(--f-mono)',
            'font-size': 9.5,
            'font-weight': 700,
          },
          edge.label
        )
      );
    }
  });

  // Architectural module nodes
  spec.nodes.forEach((node) => {
    svg.appendChild(
      svgEl('rect', {
        x: node.x,
        y: node.y,
        width: node.w,
        height: node.h,
        rx: 10,
        fill: 'var(--f-bg-card)',
        stroke: node.accent ? 'var(--f-accent)' : 'var(--f-border)',
        'stroke-width': node.accent ? 2 : 1.3,
      })
    );
    svg.appendChild(
      svgEl('line', {
        x1: node.x + 14,
        y1: node.y + 34,
        x2: node.x + node.w - 14,
        y2: node.y + 34,
        stroke: 'var(--f-border)',
        'stroke-width': 1,
      })
    );
    svg.appendChild(
      svgEl(
        'text',
        {
          x: node.x + 14,
          y: node.y + 24,
          fill: 'var(--f-accent-text)',
          'font-family': 'var(--f-mono)',
          'font-size': 10,
          'font-weight': 700,
          'letter-spacing': '0.08em',
        },
        node.tag
      )
    );
    svg.appendChild(
      svgEl(
        'text',
        {
          x: node.x + node.w / 2,
          y: node.y + node.h / 2 + 16,
          'text-anchor': 'middle',
          fill: 'var(--f-ink)',
          'font-family': 'var(--f-display)',
          'font-size': 13.5,
          'font-weight': 700,
        },
        node.title
      )
    );
  });

  // Footer spec strip
  svg.appendChild(
    svgEl('line', {
      x1: 34,
      y1: 304,
      x2: 606,
      y2: 304,
      stroke: 'var(--f-border)',
      'stroke-width': 1,
    })
  );

  svg.appendChild(
    svgEl(
      'text',
      {
        x: 320,
        y: 326,
        'text-anchor': 'middle',
        fill: 'var(--f-muted)',
        'font-family': 'var(--f-mono)',
        'font-size': 10.5,
        'letter-spacing': '0.1em',
      },
      spec.footer
    )
  );

  container.appendChild(svg);
}

function bootstrapFounderExperience(): void {
  const siteShell = document.getElementById('site-shell');
  const founderSection = document.getElementById('founder');
  if (!siteShell || !founderSection) return;

  const navFounderLink = document.getElementById('navFounderLink') as HTMLAnchorElement | null;
  const closeBtn = document.getElementById('founder-close-btn') as HTMLButtonElement | null;
  const cordBtn = document.getElementById('founder-cord-btn') as HTMLButtonElement | null;
  const cordPath = document.getElementById('founder-cord-path') as SVGPathElement | null;
  const cordHandle = document.getElementById('founder-cord-handle') as SVGGElement | null;
  const audioBtn = document.getElementById('founder-audio-btn') as HTMLButtonElement | null;
  const audioLabel = document.getElementById('founder-audio-label');
  const depthValueEl = document.getElementById('founder-depth-value');
  const stageLabelEl = document.getElementById('founder-stage-label');
  const copyEmailBtn = document.getElementById('founder-copy-email') as HTMLButtonElement | null;
  const toastEl = document.getElementById('founder-toast');
  const contactCard = document.getElementById('founder-contact-card');
  const portraitFrame = document.getElementById('founder-portrait-frame');
  const portraitBurst = document.getElementById('founder-portrait-burst');
  const seeCapBtn = document.getElementById('founder-see-capabilities') as HTMLAnchorElement | null;
  const heroScanBtn = document.getElementById('founder-scan-hero-btn') as HTMLButtonElement | null;
  const heroMorphBtn = document.getElementById('founder-morph-poly-btn') as HTMLButtonElement | null;
  const polyBadgeBtn = document.getElementById('founder-poly-badge') as HTMLButtonElement | null;
  const polyBadgeCode = document.getElementById('founder-poly-code');
  const polyBadgeTitle = document.getElementById('founder-poly-title');
  const canvasMount = document.getElementById('founder-canvas-mount');
  const bgStatic = document.getElementById('founder-bg-static');
  const founderMain = document.getElementById('founder-main');
  const reticleEl = document.getElementById('founder-reticle');

  // Interactive Pipeline Console & Polyhedron Matrix DOM elements
  const pipelineBtns = founderSection.querySelectorAll<HTMLButtonElement>('.pipeline-stage-btn');
  const pipelineStepEl = document.getElementById('pipeline-detail-step');
  const pipelineControlEl = document.getElementById('pipeline-detail-control');
  const pipelineTitleEl = document.getElementById('pipeline-detail-title');
  const pipelineSummaryEl = document.getElementById('pipeline-detail-summary');
  const pipelineDetailCard = document.getElementById('pipeline-detail-card');
  const polyMatrixBtns = founderSection.querySelectorAll<HTMLButtonElement>('.poly-matrix-btn');
  const polyMatrixActiveName = document.getElementById('poly-matrix-active-name');
  const pipelineShockwaveBtn = document.getElementById('pipeline-shockwave-btn') as HTMLButtonElement | null;

  // Capability showcase DOM elements
  const stageWrap = document.getElementById('cap-stage-wrap');
  const stageVisual = document.getElementById('cap-stage-visual');
  const stageImg = document.getElementById('cap-stage-img') as HTMLImageElement | null;
  const stageSchematic = document.getElementById('cap-stage-schematic');
  const stageIndexEl = document.getElementById('cap-stage-index');
  const stageDomainEl = document.getElementById('cap-stage-domain');
  const stageTimerStatusEl = document.getElementById('cap-stage-timer-status');
  const counterCurrentEl = document.getElementById('cap-counter-current');
  const stageTitleEl = document.getElementById('cap-stage-title');
  const stageArchEl = document.getElementById('cap-stage-arch-text');
  const stageWorkflowEl = document.getElementById('cap-stage-workflow-text');
  const visualCodeEl = document.getElementById('cap-visual-code');
  const visualPolyEl = document.getElementById('cap-visual-poly');
  const specsGridEl = document.getElementById('cap-specs-grid');
  const visualSweepEl = document.getElementById('cap-visual-sweep');
  const progressFillEl = document.getElementById('cap-progress-fill');
  const autoFillEl = document.getElementById('cap-auto-fill');
  const autoToggleBtn = document.getElementById('cap-auto-toggle') as HTMLButtonElement | null;
  const autoToggleLabel = document.getElementById('cap-auto-label');
  const prevBtn = document.getElementById('cap-prev-btn') as HTMLButtonElement | null;
  const nextBtn = document.getElementById('cap-next-btn') as HTMLButtonElement | null;
  const inlineNextBtn = document.getElementById('cap-stage-next-inline') as HTMLButtonElement | null;
  const pulseBtn = document.getElementById('cap-pulse-btn') as HTMLButtonElement | null;
  const railTabs = founderSection.querySelectorAll<HTMLButtonElement>('.cap-rail-tab');

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = motionQuery.matches;
  let currentTheme: ThemeMode = parseThemePreference(
    typeof window !== 'undefined' ? window.localStorage : null,
    'dark'
  );
  let isOpen = false;
  let cameFromMainSite = false;
  let savedMainScrollY = 0;
  let sceneHandle: FounderSceneHandle | null = null;
  let sceneLoading = false;
  let webglFailed = false;
  let activeDepthSection = 'hero';
  let activeCapIndex = 0;
  let autoPlayEnabled = true;
  let isHoverPaused = false;
  let autoAdvanceTimer = 0;
  let autoCycleStartedAt = 0;
  let autoCycleRemainingMs = CAPABILITY_AUTO_ADVANCE_MS;
  let imagesPreloaded = false;
  let motionInitialized = false;
  let lastScrollY = 0;
  let lastLenisVelocity = 0;
  let scrollRaf = 0;
  let copyTimer = 0;
  let toastTimer = 0;
  let lenis: Lenis | null = null;
  let lenisTickerCb: ((time: number) => void) | null = null;

  const audio = new FounderAudioEngine(reducedMotion);

  const preloadCapabilityImages = (): void => {
    if (imagesPreloaded) return;
    imagesPreloaded = true;
    CAPABILITIES.forEach((cap, idx) => {
      const src = matchCapabilityCustomImage(idx + 1, CUSTOM_EXAMPLE_IMAGES) || cap.imageSrc;
      if (!src) return;
      const img = new Image();
      img.decoding = 'async';
      img.src = src;
    });
  };

  const triggerVisualSweep = (): void => {
    if (!visualSweepEl || reducedMotion) return;
    visualSweepEl.classList.remove('is-sweeping');
    void visualSweepEl.offsetWidth;
    visualSweepEl.classList.add('is-sweeping');
  };

  const triggerPortraitScan = (): void => {
    audio.unlock();
    if (!reducedMotion && portraitBurst) {
      portraitBurst.classList.remove('is-scanning');
      void portraitBurst.offsetWidth;
      portraitBurst.classList.add('is-scanning');
    }
    const rect = portraitFrame?.getBoundingClientRect();
    if (rect) {
      sceneHandle?.triggerShockwave(rect.left + rect.width * 0.5, rect.top + rect.height * 0.45);
    }
    sceneHandle?.pulsePolyCore();
    audio.playPortraitScan();
    audio.playPolyChime(activeCapIndex);
  };

  const scrollToElement = (target: HTMLElement, offset = -72): void => {
    if (lenis && !reducedMotion) {
      lenis.scrollTo(target, { offset, duration: 1.05 });
    } else {
      target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  };

  const initMotionChoreography = (): void => {
    if (motionInitialized || reducedMotion) return;
    motionInitialized = true;

    const heroTargets = founderSection.querySelectorAll(
      '#founder-hero .founder-kicker, #founder-hero h1, #founder-hero .founder-hero-sub, #founder-hero .founder-actions, #founder-hero .founder-spec-item, #founder-hero .founder-portrait-stage'
    );
    if (heroTargets.length) {
      gsap.fromTo(
        heroTargets,
        { y: 20, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.48, stagger: 0.04, ease: 'power3.out', clearProps: 'transform,opacity' }
      );
    }

    // GSAP ScrollTrigger zoom-in-from-blur choreography on each section after Hero
    const zoomSections = founderSection.querySelectorAll<HTMLElement>(
      '#founder-about, #founder-capabilities, #founder-contact'
    );
    zoomSections.forEach((sec) => {
      const endTrigger = sec.id === 'founder-contact' ? 'top 78%' : 'top 54%';
      gsap.fromTo(
        sec,
        {
          scale: 0.93,
          filter: 'blur(10px)',
          opacity: 0.25,
        },
        {
          scale: 1,
          filter: 'blur(0px)',
          opacity: 1,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: sec,
            start: 'top 96%',
            end: endTrigger,
            scrub: 0.42,
            invalidateOnRefresh: true,
          },
        }
      );
    });

    const revealGroups: Array<{ selector: string; trigger: string }> = [
      { selector: '.founder-pillar', trigger: '#founder-about' },
      { selector: '.pipeline-console', trigger: '#founder-about' },
      { selector: '.cap-rail-tab', trigger: '#founder-capabilities' },
      { selector: '.cap-stage-wrap', trigger: '#founder-capabilities' },
      { selector: '#founder-contact-card', trigger: '#founder-contact' },
    ];

    revealGroups.forEach(({ selector, trigger }) => {
      const els = founderSection.querySelectorAll(selector);
      const triggerEl = founderSection.querySelector(trigger);
      if (!els.length || !triggerEl) return;
      gsap.fromTo(
        els,
        { y: 18, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.44,
          stagger: 0.03,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: triggerEl,
            start: 'top 90%',
            once: true,
          },
        }
      );
    });

    // Subtle vertical parallax drift on the Hero Portrait Frame
    const portraitStage = founderSection.querySelector('#founder-hero .founder-portrait-stage');
    const heroSec = document.getElementById('founder-hero');
    if (portraitStage && heroSec) {
      gsap.fromTo(
        portraitStage,
        { y: 0 },
        {
          y: -18,
          ease: 'none',
          scrollTrigger: {
            trigger: heroSec,
            start: 'top top',
            end: 'bottom top',
            scrub: 0.6,
          },
        }
      );
    }

    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      document.fonts.ready.then(() => {
        if (isOpen) ScrollTrigger.refresh();
      });
    }
  };

  const clearAutoAdvanceTimer = (): void => {
    if (autoAdvanceTimer) {
      clearTimeout(autoAdvanceTimer);
      autoAdvanceTimer = 0;
    }
  };

  const updateAutoAdvanceUI = (): void => {
    const enabled = isOpen && autoPlayEnabled && !reducedMotion && !document.hidden;
    if (autoToggleBtn) {
      autoToggleBtn.setAttribute('aria-pressed', autoPlayEnabled && !reducedMotion ? 'true' : 'false');
      autoToggleBtn.setAttribute(
        'aria-label',
        reducedMotion
          ? 'Automatic rotation disabled while reduced motion is active'
          : autoPlayEnabled
            ? 'Pause 4 second automatic capability rotation'
            : 'Resume 4 second automatic capability rotation'
      );
    }
    if (autoToggleLabel) {
      autoToggleLabel.textContent = reducedMotion || !autoPlayEnabled ? 'AUTO: PAUSED' : 'AUTO: 4S';
    }
    if (stageTimerStatusEl) {
      if (!enabled) {
        stageTimerStatusEl.textContent = 'PAUSED';
      } else if (isHoverPaused) {
        stageTimerStatusEl.textContent = 'PAUSED · HOVER';
      } else {
        stageTimerStatusEl.textContent = 'AUTO · 4S';
      }
    }
  };

  const scheduleAutoAdvance = (resetFull = true): void => {
    clearAutoAdvanceTimer();
    if (resetFull) {
      autoCycleRemainingMs = CAPABILITY_AUTO_ADVANCE_MS;
    }
    updateAutoAdvanceUI();

    if (!isOpen || !autoPlayEnabled || reducedMotion || document.hidden) {
      if (autoFillEl) {
        autoFillEl.classList.remove('is-running');
        autoFillEl.style.animationPlayState = '';
      }
      return;
    }

    if (isHoverPaused) {
      if (autoFillEl) {
        autoFillEl.style.animationPlayState = 'paused';
      }
      return;
    }

    if (autoFillEl) {
      if (resetFull || !autoFillEl.classList.contains('is-running')) {
        autoFillEl.classList.remove('is-running');
        void autoFillEl.offsetWidth;
        autoFillEl.classList.add('is-running');
      }
      autoFillEl.style.animationPlayState = 'running';
    }

    autoCycleStartedAt = performance.now();
    const waitMs = Math.max(80, autoCycleRemainingMs);
    autoAdvanceTimer = window.setTimeout(() => {
      autoAdvanceTimer = 0;
      const nextIdx = computeNextAutoAdvanceIndex(
        activeCapIndex,
        CAPABILITIES.length,
        !autoPlayEnabled || !isOpen || document.hidden || isHoverPaused,
        reducedMotion
      );
      if (nextIdx !== activeCapIndex) {
        selectCapability(nextIdx, {
          sound: activeDepthSection === 'capabilities',
          animate: true,
        });
      }
    }, waitMs);
  };

  const selectCapability = (
    rawIndex: number,
    opts: { sound?: boolean; animate?: boolean; scrollToStage?: boolean } = {}
  ): void => {
    const nextIdx = wrapCapabilityIndex(rawIndex, CAPABILITIES.length);
    const cap = CAPABILITIES[nextIdx];
    const polyTitle = POLYHEDRON_TITLES[nextIdx] || POLYHEDRON_TITLES[0];
    const direction = nextIdx >= activeCapIndex ? 1 : -1;
    activeCapIndex = nextIdx;

    if (stageIndexEl) stageIndexEl.textContent = cap.index;
    if (stageDomainEl) stageDomainEl.textContent = cap.domain;
    if (counterCurrentEl) counterCurrentEl.textContent = cap.index;
    if (stageTitleEl) stageTitleEl.textContent = cap.title;
    if (stageArchEl) stageArchEl.textContent = cap.architecture;
    if (stageWorkflowEl) stageWorkflowEl.textContent = cap.workflow;
    if (visualCodeEl) visualCodeEl.textContent = `SYSTEM · ${cap.index}`;
    if (visualPolyEl) visualPolyEl.textContent = `CORE ${cap.index} · ${polyTitle.toUpperCase()}`;

    if (polyBadgeCode) polyBadgeCode.textContent = `CORE ${cap.index}`;
    if (polyBadgeTitle) polyBadgeTitle.textContent = polyTitle;
    if (polyMatrixActiveName) polyMatrixActiveName.textContent = polyTitle;

    polyMatrixBtns.forEach((btn) => {
      const idx = Number(btn.getAttribute('data-poly-matrix-index'));
      btn.setAttribute('aria-pressed', idx === nextIdx ? 'true' : 'false');
    });

    if (progressFillEl) {
      progressFillEl.style.width = `${((nextIdx + 1) / CAPABILITIES.length) * 100}%`;
    }

    const resolvedImageSrc = matchCapabilityCustomImage(nextIdx + 1, CUSTOM_EXAMPLE_IMAGES) || cap.imageSrc;

    if (resolvedImageSrc && stageImg) {
      stageImg.hidden = false;
      stageImg.src = resolvedImageSrc;
      stageImg.alt = cap.imageAlt;
      if (stageSchematic) {
        stageSchematic.hidden = true;
        stageSchematic.replaceChildren();
      }
    } else if (cap.schematicKey && stageSchematic) {
      if (stageImg) {
        stageImg.hidden = true;
      }
      stageSchematic.hidden = false;
      renderCapabilitySchematic(stageSchematic, cap.schematicKey, cap.imageAlt);
    }

    railTabs.forEach((tab) => {
      const tabIdx = Number(tab.getAttribute('data-cap-index'));
      tab.setAttribute('aria-selected', tabIdx === nextIdx ? 'true' : 'false');
    });

    const railEl = document.getElementById('cap-selector-rail');
    const activeTab = Array.from(railTabs).find(
      (tab) => Number(tab.getAttribute('data-cap-index')) === nextIdx
    );
    if (railEl && activeTab && railEl.scrollWidth > railEl.clientWidth + 8) {
      const targetLeft = activeTab.offsetLeft - (railEl.clientWidth - activeTab.clientWidth) / 2;
      railEl.scrollTo({
        left: Math.max(0, targetLeft),
        behavior: reducedMotion || opts.animate === false ? 'auto' : 'smooth',
      });
    }

    if (opts.animate !== false && !reducedMotion) {
      if (stageVisual) {
        gsap.fromTo(
          stageVisual,
          { opacity: 0.42, x: direction * 26, scale: 0.975 },
          { opacity: 1, x: 0, scale: 1, duration: 0.36, ease: 'power3.out', overwrite: 'auto' }
        );
      }
      if (stageTitleEl) {
        gsap.fromTo(
          stageTitleEl,
          { opacity: 0.35, y: 10 },
          { opacity: 1, y: 0, duration: 0.32, ease: 'power2.out', overwrite: 'auto' }
        );
      }
      if (specsGridEl) {
        gsap.fromTo(
          specsGridEl,
          { opacity: 0.55, y: 8 },
          { opacity: 1, y: 0, duration: 0.34, ease: 'power2.out', overwrite: 'auto' }
        );
      }
      triggerVisualSweep();
    }

    sceneHandle?.focusCapabilityDepth(nextIdx);
    if (opts.sound !== false) {
      audio.unlock();
      audio.playSlideWhoosh(nextIdx);
      audio.playSlideDetent(nextIdx);
    }
    if (opts.scrollToStage && stageWrap) {
      scrollToElement(stageWrap, -84);
    }
    scheduleAutoAdvance(true);
  };

  const selectPipelineStage = (rawIndex: number, playAudio = true): void => {
    const idx = Math.max(0, Math.min(PIPELINE_STAGES.length - 1, Math.trunc(rawIndex)));
    const stage = PIPELINE_STAGES[idx];

    pipelineBtns.forEach((btn) => {
      const btnIdx = Number(btn.getAttribute('data-pipeline-index'));
      btn.setAttribute('aria-selected', btnIdx === idx ? 'true' : 'false');
    });

    if (pipelineStepEl) pipelineStepEl.textContent = `STAGE ${stage.step}`;
    if (pipelineControlEl) pipelineControlEl.textContent = stage.control;
    if (pipelineTitleEl) pipelineTitleEl.textContent = stage.title;
    if (pipelineSummaryEl) pipelineSummaryEl.textContent = stage.summary;

    if (!reducedMotion && pipelineDetailCard) {
      gsap.fromTo(
        pipelineDetailCard,
        { opacity: 0.55, y: 8 },
        { opacity: 1, y: 0, duration: 0.28, ease: 'power2.out', overwrite: 'auto' }
      );
    }

    if (playAudio) {
      audio.unlock();
      audio.playPipelineNode(idx);
      sceneHandle?.pulsePolyCore();
    }
  };

  const applyTheme = (theme: ThemeMode, persist = true): void => {
    currentTheme = theme;
    founderSection.setAttribute('data-founder-theme', theme);
    document.documentElement.setAttribute('data-founder-theme', theme);
    if (cordBtn) {
      cordBtn.setAttribute('aria-pressed', theme === 'light' ? 'true' : 'false');
    }
    if (persist) {
      saveThemePreference(
        theme,
        typeof window !== 'undefined' ? window.localStorage : null
      );
    }
    sceneHandle?.setTheme(theme);
  };

  const updateAudioUI = (): void => {
    if (!audioBtn) return;
    const active = audio.isEnabled();
    if (audioLabel) {
      audioLabel.textContent = active ? 'AUDIO: ON' : 'AUDIO: OFF';
    } else {
      audioBtn.textContent = active ? 'AUDIO: ON' : 'AUDIO: OFF';
    }
    audioBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
    audioBtn.setAttribute(
      'aria-label',
      reducedMotion
        ? 'Audio paused while reduced motion is active'
        : 'Audio always active — pulse 3D harmonic synthesizer'
    );
    if (reducedMotion) {
      audioBtn.setAttribute('aria-disabled', 'true');
    } else {
      audioBtn.removeAttribute('aria-disabled');
    }
  };

  const showStaticFallback = (): void => {
    webglFailed = true;
    founderSection.setAttribute('data-webgl', 'static');
    if (bgStatic) {
      bgStatic.setAttribute('data-visible', 'true');
    }
  };

  const ensureSceneLoaded = (): void => {
    if (!isOpen || !canvasMount) return;
    if (reducedMotion || webglFailed) {
      showStaticFallback();
      return;
    }
    if (sceneHandle) {
      sceneHandle.setActive(true);
      sceneHandle.refreshScroll();
      return;
    }
    if (sceneLoading) return;
    sceneLoading = true;

    requestAnimationFrame(() => {
      import('./scene')
        .then(({ initFounderScene }) => {
          sceneLoading = false;
          if (!isOpen) return;
          sceneHandle = initFounderScene({
            mountEl: canvasMount,
            founderSection,
            initialTheme: currentTheme,
            reducedMotion,
            onWebGLUnavailable: showStaticFallback,
            onCanvasPulse: () => {
              audio.unlock();
              audio.playShockwavePing();
            },
            onPolyInteract: (idx) => {
              audio.unlock();
              if (idx !== activeCapIndex) {
                selectCapability(idx, { sound: true, animate: true });
              }
              audio.playPolyChime(idx);
              audio.playLaserSweep();
            },
          });
          if (!webglFailed) {
            founderSection.setAttribute('data-webgl', 'active');
            sceneHandle.focusCapabilityDepth(activeCapIndex);
          }
        })
        .catch(() => {
          sceneLoading = false;
          showStaticFallback();
        });
    });
  };

  const destroyLenis = (): void => {
    if (lenisTickerCb) {
      gsap.ticker.remove(lenisTickerCb);
      lenisTickerCb = null;
    }
    if (lenis) {
      lenis.destroy();
      lenis = null;
    }
    lastLenisVelocity = 0;
  };

  const initLenis = (): void => {
    destroyLenis();
    if (reducedMotion || !isOpen) return;
    lenis = new Lenis({
      lerp: 0.085,
      smoothWheel: true,
      wheelMultiplier: 1.05,
      touchMultiplier: 1.35,
    });
    lenis.on('scroll', (e) => {
      lastLenisVelocity = Math.abs(e.velocity || 0);
      ScrollTrigger.update();
      sceneHandle?.setScrollVelocity(e.velocity || 0);
      onWindowScroll();
      if (lastLenisVelocity > 2.8) {
        audio.playScrollWhoosh(Math.min(2.2, lastLenisVelocity * 0.42));
      }
    });
    lenisTickerCb = (time: number) => {
      lenis?.raf(time * 1000);
    };
    gsap.ticker.add(lenisTickerCb);
    gsap.ticker.lagSmoothing(0);
  };

  const updateScrollDepth = (): void => {
    scrollRaf = 0;
    if (!isOpen) return;
    const yNow = window.scrollY;
    const scrollDelta = Math.abs(yNow - lastScrollY);
    lastScrollY = yNow;

    const pct = calculateScrollDepthPercent(
      yNow,
      document.documentElement.scrollHeight,
      window.innerHeight
    );
    if (depthValueEl) {
      depthValueEl.textContent = `${pct}%`;
    }
    const warp = computeLenisWarpFactor(Math.max(lastLenisVelocity, scrollDelta * 0.05), 1.8);
    audio.setAmbientDepth(pct, warp);

    const sections = founderSection.querySelectorAll<HTMLElement>('[data-depth-section]');
    const midY = window.innerHeight * 0.42;
    let current = activeDepthSection;
    sections.forEach((sec) => {
      const rect = sec.getBoundingClientRect();
      if (rect.top <= midY && rect.bottom >= midY) {
        const name = sec.getAttribute('data-depth-section');
        if (name) current = name;
      }
    });
    if (current !== activeDepthSection) {
      activeDepthSection = current;
      if (stageLabelEl) {
        stageLabelEl.textContent = current.toUpperCase();
      }
      audio.playScrollWhoosh(
        Math.max(0.8, Math.min(2.1, Math.max(scrollDelta / 120, lastLenisVelocity * 0.35)))
      );
    }
  };

  const onWindowScroll = (): void => {
    if (!isOpen || scrollRaf) return;
    scrollRaf = requestAnimationFrame(updateScrollDepth);
  };

  const onFirstGestureUnlock = (): void => {
    if (!isOpen) return;
    audio.unlock();
  };

  const attachGestureAutoUnlock = (): void => {
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
    events.forEach((evt) => {
      window.addEventListener(evt, onFirstGestureUnlock, { passive: true, once: true });
    });
  };

  const openFounder = (subAnchor?: string): void => {
    if (!isOpen) {
      savedMainScrollY = window.scrollY;
      lastScrollY = 0;
      isOpen = true;
      document.documentElement.setAttribute('data-founder-open', 'true');
      siteShell.hidden = true;
      siteShell.setAttribute('aria-hidden', 'true');
      founderSection.hidden = false;
      founderSection.removeAttribute('aria-hidden');

      const links = document.getElementById('links');
      const burger = document.getElementById('burger');
      links?.classList.remove('open');
      burger?.setAttribute('aria-expanded', 'false');

      window.addEventListener('scroll', onWindowScroll, { passive: true });
      audio.setSessionActive(true);
      updateAudioUI();
      attachGestureAutoUnlock();
      initLenis();
      ensureSceneLoaded();
      preloadCapabilityImages();
      scheduleAutoAdvance(true);
    } else {
      audio.unlock();
    }

    requestAnimationFrame(() => {
      if (subAnchor && subAnchor !== '#founder') {
        const target = document.getElementById(subAnchor.slice(1));
        if (target && founderSection.contains(target)) {
          scrollToElement(target, -72);
        }
      } else {
        if (lenis) {
          lenis.scrollTo(0, { immediate: true });
        } else {
          window.scrollTo({ top: 0, behavior: 'auto' });
        }
      }
      initMotionChoreography();
      updateScrollDepth();
      sceneHandle?.refreshScroll();
      ScrollTrigger.refresh();
      founderMain?.focus({ preventScroll: true });
    });
  };

  const closeFounder = (updateHistory: boolean): void => {
    if (!isOpen) return;
    isOpen = false;
    isHoverPaused = false;
    clearAutoAdvanceTimer();
    document.documentElement.removeAttribute('data-founder-open');
    founderSection.hidden = true;
    founderSection.setAttribute('aria-hidden', 'true');
    siteShell.hidden = false;
    siteShell.removeAttribute('aria-hidden');

    window.removeEventListener('scroll', onWindowScroll);
    if (scrollRaf) {
      cancelAnimationFrame(scrollRaf);
      scrollRaf = 0;
    }
    destroyLenis();
    audio.setSessionActive(false);
    sceneHandle?.setActive(false);

    if (updateHistory) {
      if (cameFromMainSite && window.history.length > 1) {
        cameFromMainSite = false;
        window.history.back();
        return;
      }
      history.pushState(null, '', window.location.pathname + window.location.search);
    }

    requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
      window.scrollTo({ top: savedMainScrollY, behavior: 'auto' });
      const burger = document.getElementById('burger');
      if (navFounderLink && navFounderLink.offsetParent !== null) {
        navFounderLink.focus({ preventScroll: true });
      } else {
        burger?.focus({ preventScroll: true });
      }
    });
  };

  // Initialize theme, audio UI, pipeline stage, and first slide
  applyTheme(currentTheme, false);
  updateAudioUI();
  selectPipelineStage(0, false);
  selectCapability(0, { sound: false, animate: false });

  // Verlet physics pull-rope controller
  let pullCord: PullCordController | null = null;
  if (cordBtn && cordPath && cordHandle) {
    pullCord = new PullCordController({
      button: cordBtn,
      cordPath,
      handleGroup: cordHandle,
      getReducedMotion: () => reducedMotion,
      onTensionTick: (progress) => audio.playTensionTick(progress),
      onActivate: () => {
        const nextTheme: ThemeMode = currentTheme === 'dark' ? 'light' : 'dark';
        applyTheme(nextTheme, true);
        audio.unlock();
        audio.playCordSnap();
        sceneHandle?.triggerShockwave(window.innerWidth - 60, 80);
        sceneHandle?.pulsePolyCore();
      },
    });
  }

  // Always-on audio status pill: pulses 3D harmonic core & spatial chord
  audioBtn?.addEventListener('click', () => {
    if (reducedMotion) return;
    audio.setEnabled(true);
    audio.unlock();
    updateAudioUI();
    audio.playPolyChime(activeCapIndex);
    audio.playLaserSweep();
    sceneHandle?.pulsePolyCore();
    updateScrollDepth();
  });

  heroScanBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    triggerPortraitScan();
  });

  const cycleNextPolyhedron = (): void => {
    audio.unlock();
    selectCapability(activeCapIndex + 1, { sound: true, animate: true });
    sceneHandle?.pulsePolyCore();
    audio.playPolyChime(activeCapIndex);
  };

  heroMorphBtn?.addEventListener('click', cycleNextPolyhedron);
  polyBadgeBtn?.addEventListener('click', cycleNextPolyhedron);

  // Interactive Pipeline Stage Console & 10-Polyhedron Matrix
  pipelineBtns.forEach((btn) => {
    const idx = Number(btn.getAttribute('data-pipeline-index'));
    btn.addEventListener('pointerenter', () => audio.playHoverTick());
    btn.addEventListener('click', () => selectPipelineStage(Number.isFinite(idx) ? idx : 0, true));
  });

  polyMatrixBtns.forEach((btn) => {
    const idx = Number(btn.getAttribute('data-poly-matrix-index'));
    btn.addEventListener('pointerenter', () => audio.playHoverTick());
    btn.addEventListener('click', () => {
      const targetIdx = Number.isFinite(idx) ? idx : 0;
      selectCapability(targetIdx, { sound: true, animate: true });
      sceneHandle?.pulsePolyCore();
      audio.playPolyChime(targetIdx);
    });
  });

  pipelineShockwaveBtn?.addEventListener('click', () => {
    audio.unlock();
    sceneHandle?.pulsePolyCore();
    sceneHandle?.triggerShockwave(window.innerWidth * 0.5, window.innerHeight * 0.5);
    audio.playArchitecturePulse(activeCapIndex);
    audio.playLaserSweep();
  });

  // Portrait frame holographic interaction
  if (portraitFrame) {
    attachHoloTilt(portraitFrame, () => reducedMotion, 7, 'p');
    portraitFrame.addEventListener('pointerenter', () => audio.playHoverTick());
    portraitFrame.addEventListener('click', triggerPortraitScan);
    portraitFrame.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        triggerPortraitScan();
      }
    });
  }

  // 3D tilt parallax on Capability visual & Contact card
  attachHoloTilt(stageVisual, () => reducedMotion, 5.5, 'cap');
  attachHoloTilt(contactCard, () => reducedMotion, 9, 'holo');

  // Precision cursor reticle on desktop pointer-hover devices
  if (reticleEl && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let rx = -100;
    let ry = -100;
    let tx = -100;
    let ty = -100;
    let reticleRaf = 0;

    const stepReticle = () => {
      reticleRaf = 0;
      if (!isOpen || reducedMotion) {
        reticleEl.removeAttribute('data-visible');
        return;
      }
      rx += (tx - rx) * 0.24;
      ry += (ty - ry) * 0.24;
      reticleEl.style.transform = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0)`;
      if (Math.abs(tx - rx) > 0.3 || Math.abs(ty - ry) > 0.3) {
        reticleRaf = requestAnimationFrame(stepReticle);
      }
    };

    window.addEventListener(
      'pointermove',
      (e) => {
        if (!isOpen || reducedMotion) return;
        tx = e.clientX;
        ty = e.clientY;
        reticleEl.setAttribute('data-visible', 'true');
        const target = e.target as HTMLElement | null;
        if (
          target &&
          target.closest(
            'a, button, .cap-dir-item, .cap-stage-visual, .founder-portrait-frame, .pipeline-stage-btn, .poly-matrix-btn'
          )
        ) {
          reticleEl.setAttribute('data-hover', 'true');
        } else {
          reticleEl.removeAttribute('data-hover');
        }
        if (!reticleRaf) {
          reticleRaf = requestAnimationFrame(stepReticle);
        }
      },
      { passive: true }
    );
  }

  // Navigation & routing
  navFounderLink?.addEventListener('click', (e) => {
    e.preventDefault();
    cameFromMainSite = true;
    if (window.location.hash !== '#founder') {
      history.pushState({ founder: true }, '', '#founder');
    }
    openFounder('#founder');
  });

  closeBtn?.addEventListener('click', () => {
    closeFounder(true);
  });

  founderSection.querySelectorAll<HTMLAnchorElement>('[data-founder-jump]').forEach((link) => {
    link.addEventListener('click', (e) => {
      const targetId = link.getAttribute('href')?.replace(/^#/, '');
      if (!targetId) return;
      const target = document.getElementById(targetId);
      if (target && founderSection.contains(target)) {
        e.preventDefault();
        audio.unlock();
        audio.playHoverTick();
        scrollToElement(target, -72);
      }
    });
  });

  seeCapBtn?.addEventListener('click', (e) => {
    const capEl = document.getElementById('founder-capabilities');
    if (capEl) {
      e.preventDefault();
      audio.unlock();
      audio.playLaserSweep();
      scrollToElement(capEl, -72);
    }
  });

  const handleRouteSync = (): void => {
    const hash = window.location.hash;
    if (resolveFounderRoute(hash)) {
      openFounder(hash);
    } else if (isOpen) {
      closeFounder(false);
    }
  };

  window.addEventListener('hashchange', handleRouteSync);
  window.addEventListener('popstate', handleRouteSync);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen) {
      closeFounder(true);
    }
  });

  // Tactile hover ticks on founder pillars & primary action controls
  founderSection
    .querySelectorAll<HTMLElement>('.founder-pillar, .founder-btn, #founder-close-btn, .founder-poly-badge')
    .forEach((el) => {
      el.addEventListener('pointerenter', () => audio.playHoverTick());
    });

  // Capability Slide Showcase controls & hover pause
  autoToggleBtn?.addEventListener('click', () => {
    if (reducedMotion) return;
    autoPlayEnabled = !autoPlayEnabled;
    audio.unlock();
    audio.playHoverTick();
    scheduleAutoAdvance(true);
  });

  if (stageWrap) {
    let pointerInside = false;
    let focusInside = false;

    const pauseOnInteraction = (): void => {
      if (!isHoverPaused) {
        isHoverPaused = true;
        if (autoCycleStartedAt > 0 && autoPlayEnabled && !reducedMotion) {
          const elapsed = performance.now() - autoCycleStartedAt;
          autoCycleRemainingMs = computeAutoAdvanceRemainingMs(elapsed, autoCycleRemainingMs);
        }
        clearAutoAdvanceTimer();
        if (autoFillEl) {
          autoFillEl.style.animationPlayState = 'paused';
        }
        updateAutoAdvanceUI();
      }
    };

    const resumeIfClear = (): void => {
      if (pointerInside || focusInside) return;
      if (isHoverPaused) {
        isHoverPaused = false;
        scheduleAutoAdvance(false);
      }
    };

    stageWrap.addEventListener('pointerenter', () => {
      pointerInside = true;
      audio.playHoverTick();
      pauseOnInteraction();
    });

    stageWrap.addEventListener('pointerleave', () => {
      pointerInside = false;
      resumeIfClear();
    });

    stageWrap.addEventListener('focusin', () => {
      focusInside = true;
      pauseOnInteraction();
    });

    stageWrap.addEventListener('focusout', (e) => {
      const next = e.relatedTarget as Node | null;
      if (!next || !stageWrap.contains(next)) {
        focusInside = false;
        resumeIfClear();
      }
    });
  }

  prevBtn?.addEventListener('click', () => selectCapability(activeCapIndex - 1));
  nextBtn?.addEventListener('click', () => selectCapability(activeCapIndex + 1));
  inlineNextBtn?.addEventListener('click', () => selectCapability(activeCapIndex + 1));

  pulseBtn?.addEventListener('click', () => {
    audio.unlock();
    triggerVisualSweep();
    sceneHandle?.focusCapabilityDepth(activeCapIndex);
    sceneHandle?.pulsePolyCore();
    audio.playArchitecturePulse(activeCapIndex);
    scheduleAutoAdvance(true);
  });

  railTabs.forEach((tab) => {
    const tabIdx = Number(tab.getAttribute('data-cap-index'));
    tab.addEventListener('pointerenter', () => audio.playHoverTick());
    tab.addEventListener('click', () => selectCapability(Number.isFinite(tabIdx) ? tabIdx : 0));
  });

  // Keyboard arrows inside capability showcase
  const onCarouselKeydown = (e: KeyboardEvent): void => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      selectCapability(activeCapIndex + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      selectCapability(activeCapIndex - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      selectCapability(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      selectCapability(CAPABILITIES.length - 1);
    }
  };

  stageWrap?.addEventListener('keydown', onCarouselKeydown);
  document.getElementById('cap-selector-rail')?.addEventListener('keydown', onCarouselKeydown);

  // Touch / Drag Swipe across the Capability Showcase Stage
  if (stageWrap) {
    let swipeStartX = 0;
    let swipeStartY = 0;
    let swiping = false;

    stageWrap.addEventListener('dragstart', (e) => e.preventDefault());

    stageWrap.addEventListener('pointerdown', (e) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button, a')) return;
      swiping = true;
      swipeStartX = e.clientX;
      swipeStartY = e.clientY;
      try {
        stageWrap.setPointerCapture(e.pointerId);
      } catch {
        // Ignore pointer capture errors
      }
    });

    stageWrap.addEventListener('pointerup', (e) => {
      if (!swiping) return;
      swiping = false;
      try {
        stageWrap.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      const dx = e.clientX - swipeStartX;
      const dy = e.clientY - swipeStartY;
      if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        selectCapability(dx < 0 ? activeCapIndex + 1 : activeCapIndex - 1);
      }
    });

    stageWrap.addEventListener('pointercancel', () => {
      swiping = false;
    });
  }

  // Copy email button + accessible toast + chime
  const copyTextToClipboard = async (text: string): Promise<boolean> => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fallback below
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  };

  copyEmailBtn?.addEventListener('click', async () => {
    const ok = await copyTextToClipboard(FOUNDER_EMAIL);
    if (copyTimer) clearTimeout(copyTimer);
    if (toastTimer) clearTimeout(toastTimer);

    if (ok) {
      copyEmailBtn.textContent = 'COPIED ✓';
      copyEmailBtn.setAttribute('data-copied', 'true');
      audio.playCopyChime();
      if (toastEl) {
        toastEl.textContent = `Copied ${FOUNDER_EMAIL} to clipboard.`;
        toastEl.setAttribute('data-open', 'true');
      }
      copyTimer = window.setTimeout(() => {
        copyEmailBtn.textContent = 'Copy email';
        copyEmailBtn.removeAttribute('data-copied');
      }, 2800);
      toastTimer = window.setTimeout(() => {
        toastEl?.removeAttribute('data-open');
      }, 3200);
    } else if (toastEl) {
      toastEl.textContent = `Please copy ${FOUNDER_EMAIL} manually.`;
      toastEl.setAttribute('data-open', 'true');
      toastTimer = window.setTimeout(() => {
        toastEl?.removeAttribute('data-open');
      }, 3200);
    }
  });

  // Reduced motion listener
  const onMotionChange = (e: MediaQueryListEvent): void => {
    reducedMotion = e.matches;
    audio.setReducedMotion(reducedMotion);
    updateAudioUI();
    sceneHandle?.setReducedMotion(reducedMotion);
    if (reducedMotion) {
      destroyLenis();
      showStaticFallback();
      founderSection.querySelectorAll<HTMLElement>('.founder-sec').forEach((sec) => {
        gsap.set(sec, { clearProps: 'transform,filter,opacity' });
      });
    } else if (isOpen) {
      initLenis();
    }
    scheduleAutoAdvance(true);
  };
  if (typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', onMotionChange);
  }

  document.addEventListener('visibilitychange', () => {
    if (isOpen) {
      scheduleAutoAdvance(false);
    }
  });

  // Initial route check (supports direct navigation to #founder)
  if (resolveFounderRoute(window.location.hash)) {
    openFounder(window.location.hash);
  }

  window.addEventListener('pagehide', () => {
    clearAutoAdvanceTimer();
    destroyLenis();
    pullCord?.destroy();
    sceneHandle?.destroy();
    audio.dispose();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrapFounderExperience, { once: true });
} else {
  bootstrapFounderExperience();
}
