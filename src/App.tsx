import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  BARREL_DATASETS,
  BARREL_MONTHS,
  BARREL_Y_LABELS,
  BG_VIDEO_URL,
  BLOCK_07_PATH,
  EASE_CSS,
  LOLLIPOP_HEIGHTS,
  NEW_PICKING_MESSAGE,
  PLATE_1600,
  PLATE_2688,
  RAIL_ITEMS,
  SEAM_SEC,
  STORAGE_KEY,
  TODAY_AREA_PATH,
  TODAY_DOTS,
  TODAY_LINE_PATH,
  TONNES_AREA_PATH,
  TONNES_LINE_PATH,
  VARIETALS,
  XF_MS,
  createDefaultState,
  describeArc270,
} from './data';
import type {
  BarrelOrder,
  BarrelOrderStatus,
  BlockStatus,
  Crew,
  CrewStatus,
  MessageChannel,
  PersistedSystemState,
  RailId,
  VineyardBlock,
  WorkOrder,
} from './types';
import {
  BellIcon,
  CheckIcon,
  ChevronDownIcon,
  DownloadIcon,
  ExpandIcon,
  FilterSlidersIcon,
  GrapeLogoIcon,
  GrapeSmallIcon,
  InfoOutlineIcon,
  LayersIcon,
  RailIcon,
  ResetIcon,
  SearchIcon,
} from './components/Icons';
import {
  AnalyticsModal,
  BlocksPanel,
  CrewsPanel,
  HarvestPanel,
  MessagesPanel,
  OrdersPanel,
  WorkOrdersModal,
} from './components/SystemViews';

const GAUGE_TICKS = Array.from({ length: 34 }, (_, i) => {
  const angle = Math.PI + (i / 33) * Math.PI;
  const cx = 91;
  const cy = 82;
  const r1 = 60;
  const r2 = 76;
  const x1 = cx + r1 * Math.cos(angle);
  const y1 = cy + r1 * Math.sin(angle);
  const x2 = cx + r2 * Math.cos(angle);
  const y2 = cy + r2 * Math.sin(angle);
  const activeColor = `hsl(${(30 + (i / 34) * 8).toFixed(1)}, 78%, ${(
    52 +
    (i / 34) * 16
  ).toFixed(1)}%)`;
  return { i, x1, y1, x2, y2, activeColor };
});

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

function tweenNumber(
  from: number,
  to: number,
  duration: number,
  onUpdate: (val: number) => void,
  onDone?: () => void
): () => void {
  const start = performance.now();
  let raf = 0;
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / duration);
    const v = from + (to - from) * easeOutCubic(t);
    onUpdate(v);
    if (t < 1) {
      raf = requestAnimationFrame(step);
    } else if (onDone) {
      onDone();
    }
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}

function getU(): number {
  const isSmall = window.matchMedia(
    '(max-width: 820px), (max-aspect-ratio: 4/5)'
  ).matches;
  if (isSmall) {
    return Math.min(window.innerWidth, 520) / 430;
  }
  return Math.min(window.innerWidth / 1440, window.innerHeight / 900);
}

function loadInitialState(): PersistedSystemState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedSystemState>;
      if (parsed && Array.isArray(parsed.blocks) && Array.isArray(parsed.crews)) {
        const def = createDefaultState();
        return {
          ...def,
          ...parsed,
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return createDefaultState();
}

function formatTimeNow(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export default function App() {
  const [sys, setSys] = useState<PersistedSystemState>(() => loadInitialState());

  const [isSmallScreen, setIsSmallScreen] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(max-width: 820px), (max-aspect-ratio: 4/5)').matches
      : false
  );

  // Navigation & map state
  const [activeRail, setActiveRail] = useState<RailId>('overview');
  const [railExpanded, setRailExpanded] = useState(false);
  const [hoveredRail, setHoveredRail] = useState<RailId | null>(null);
  const [brixOn, setBrixOn] = useState(false);
  const [canopyOn, setCanopyOn] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [secondaryDetId, setSecondaryDetId] = useState<'b03' | 'b05' | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  // UI popovers & modals
  const [bellOpen, setBellOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [workOrdersOpen, setWorkOrdersOpen] = useState(false);
  const [selectedVarietal, setSelectedVarietal] = useState<string | null>(null);
  const [activeInfo, setActiveInfo] = useState<string | null>(null);
  const [barrelPeriod, setBarrelPeriod] = useState<'next' | 'last'>('next');
  const [barrelDropdownOpen, setBarrelDropdownOpen] = useState(false);
  const [barrelSortDesc, setBarrelSortDesc] = useState(false);

  // Animated display numbers for Overview charts
  const [displayTonnes, setDisplayTonnes] = useState(sys.tonnes);
  const [displayPickers, setDisplayPickers] = useState(sys.pickers);
  const [displayPickedToday, setDisplayPickedToday] = useState(sys.pickedToday);
  const [displayGradeA, setDisplayGradeA] = useState(sys.gradeA);
  const [displayWoProgress, setDisplayWoProgress] = useState(() => {
    const activeWo =
      sys.workOrders.find((w) => w.id === sys.activeWorkOrderId) ??
      sys.workOrders[0];
    return activeWo ? activeWo.step * 25 : 25;
  });
  const [displayHectares, setDisplayHectares] = useState(126);
  const [goPressed, setGoPressed] = useState(false);

  // Barrel chart hover state
  const [activeBarIdx, setActiveBarIdx] = useState(1); // Oct default
  const [tooltipPos, setTooltipPos] = useState<{
    left: number;
    bottom: number;
    ready: boolean;
  }>({ left: 0, bottom: 0, ready: false });
  const [tooltipVisible, setTooltipVisible] = useState(false);

  // Refs
  const mapRef = useRef<HTMLDivElement | null>(null);
  const plateRef = useRef<HTMLImageElement | null>(null);
  const bgARef = useRef<HTMLVideoElement | null>(null);
  const bgBRef = useRef<HTMLVideoElement | null>(null);
  const fieldLineRef = useRef<SVGPathElement | null>(null);
  const brandRef = useRef<HTMLDivElement | null>(null);
  const userRef = useRef<HTMLDivElement | null>(null);
  const railRef = useRef<HTMLElement | null>(null);
  const railActRef = useRef<HTMLDivElement | null>(null);
  const railHiRef = useRef<HTMLDivElement | null>(null);
  const railBtnRefs = useRef<Record<RailId, HTMLButtonElement | null>>({
    overview: null,
    blocks: null,
    harvest: null,
    crews: null,
    messages: null,
    orders: null,
  });
  const layerChipsRef = useRef<HTMLDivElement | null>(null);
  const mk03Ref = useRef<HTMLDivElement | null>(null);
  const mk05Ref = useRef<HTMLDivElement | null>(null);
  const mk07Ref = useRef<HTMLDivElement | null>(null);
  const detRef = useRef<HTMLDivElement | null>(null);
  const ovRef = useRef<HTMLElement | null>(null);
  const woRef = useRef<HTMLElement | null>(null);
  const msgsRef = useRef<HTMLElement | null>(null);
  const msgsListRef = useRef<HTMLDivElement | null>(null);
  const varRef = useRef<HTMLElement | null>(null);
  const boRef = useRef<HTMLElement | null>(null);
  const tonnesClipRef = useRef<SVGRectElement | null>(null);
  const todayClipRef = useRef<SVGRectElement | null>(null);
  const lolliRefs = useRef<(SVGGElement | null)[]>([]);
  const donutArcRefs = useRef<(SVGPathElement | null)[]>([]);
  const pickerSlotRef = useRef<HTMLSpanElement | null>(null);
  const woSegFillRefs = useRef<(HTMLDivElement | null)[]>([]);
  const barRefs = useRef<(HTMLDivElement | null)[]>([]);
  const barColRefs = useRef<(HTMLDivElement | null)[]>([]);
  const boPlotRef = useRef<HTMLDivElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);

  const timersRef = useRef<number[]>([]);
  const cleanupsRef = useRef<(() => void)[]>([]);
  const introDoneRef = useRef(false);
  const introStartedRef = useRef(false);
  const videoLoopStartedRef = useRef(false);
  const chainRunningRef = useRef(false);

  // Persist system state to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sys));
    } catch {
      // Ignore quota errors
    }
  }, [sys]);

  // Keep display metrics synced whenever user updates state via tabs (outside animated chain)
  useEffect(() => {
    if (!introDoneRef.current || chainRunningRef.current) return;
    setDisplayTonnes(sys.tonnes);
    setDisplayPickers(sys.pickers);
    setDisplayPickedToday(sys.pickedToday);
    setDisplayGradeA(sys.gradeA);
    const activeWo =
      sys.workOrders.find((w) => w.id === sys.activeWorkOrderId) ??
      sys.workOrders[0];
    if (activeWo) {
      setDisplayWoProgress(activeWo.step * 25);
    }
  }, [
    sys.tonnes,
    sys.pickers,
    sys.pickedToday,
    sys.gradeA,
    sys.workOrders,
    sys.activeWorkOrderId,
  ]);

  const activeWorkOrder = useMemo(
    () =>
      sys.workOrders.find((w) => w.id === sys.activeWorkOrderId) ??
      sys.workOrders[0],
    [sys.workOrders, sys.activeWorkOrderId]
  );

  const block03 = useMemo(
    () => sys.blocks.find((b) => b.id === 'b03') ?? sys.blocks[0],
    [sys.blocks]
  );
  const block05 = useMemo(
    () => sys.blocks.find((b) => b.id === 'b05') ?? sys.blocks[0],
    [sys.blocks]
  );
  const block07 = useMemo(
    () => sys.blocks.find((b) => b.id === 'b07') ?? sys.blocks[0],
    [sys.blocks]
  );

  const unreadAlertsCount = useMemo(
    () => sys.alerts.filter((a) => !a.read).length,
    [sys.alerts]
  );

  const barrelData = useMemo(() => {
    const baseValues =
      barrelPeriod === 'next' ? sys.barrelMonthlyNext : sys.barrelMonthlyLast;
    const dsMeta = BARREL_DATASETS[barrelPeriod];
    const paired = BARREL_MONTHS.map((month, idx) => ({
      month,
      value: baseValues[idx] ?? 2.0,
    }));
    if (barrelSortDesc) {
      return {
        subtitle: `${dsMeta.subtitle} (sorted)`,
        label: dsMeta.label,
        items: [...paired].sort((a, b) => b.value - a.value),
      };
    }
    return {
      subtitle: dsMeta.subtitle,
      label: dsMeta.label,
      items: paired,
    };
  }, [barrelPeriod, barrelSortDesc, sys.barrelMonthlyNext, sys.barrelMonthlyLast]);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  // Track responsive breakpoint
  useEffect(() => {
    const mq = window.matchMedia(
      '(max-width: 820px), (max-aspect-ratio: 4/5)'
    );
    const onChange = () => setIsSmallScreen(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Sync body layer classes
  useEffect(() => {
    if (activeRail === 'harvest') {
      document.body.classList.add('layer-harvest');
    } else {
      document.body.classList.remove('layer-harvest');
    }
    return () => {
      document.body.classList.remove('layer-harvest');
    };
  }, [activeRail]);

  useEffect(() => {
    if (canopyOn) {
      document.body.classList.add('layer-canopy');
    } else {
      document.body.classList.remove('layer-canopy');
    }
    return () => {
      document.body.classList.remove('layer-canopy');
    };
  }, [canopyOn]);

  // Update active rail pill transform
  const updateRailPill = useCallback(() => {
    const act = railActRef.current;
    const btn = railBtnRefs.current[activeRail];
    if (!act || !btn) return;
    if (isSmallScreen) {
      act.style.transform = `translateX(${btn.offsetLeft}px)`;
    } else {
      act.style.transform = `translateY(${btn.offsetTop}px)`;
    }
  }, [activeRail, isSmallScreen]);

  useLayoutEffect(() => {
    updateRailPill();
  }, [updateRailPill]);

  useEffect(() => {
    const onResize = () => updateRailPill();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [updateRailPill]);

  // Update hover rail pill transform
  useEffect(() => {
    const hi = railHiRef.current;
    if (!hi) return;
    if (!hoveredRail) {
      hi.style.opacity = '0';
      return;
    }
    const btn = railBtnRefs.current[hoveredRail];
    if (!btn) return;
    hi.style.opacity = '1';
    if (isSmallScreen) {
      hi.style.transform = `translateX(${btn.offsetLeft}px)`;
    } else {
      hi.style.transform = `translateY(${btn.offsetTop}px)`;
    }
  }, [hoveredRail, isSmallScreen]);

  // Position Barrel Orders tooltip
  const positionTooltip = useCallback((idx: number) => {
    const col = barColRefs.current[idx];
    const bar = barRefs.current[idx];
    const plot = boPlotRef.current;
    if (!col || !bar || !plot) return;
    const left = col.offsetLeft + col.offsetWidth / 2;
    const bottom = bar.offsetHeight;
    setTooltipPos({ left, bottom, ready: true });
  }, []);

  useLayoutEffect(() => {
    if (activeRail !== 'overview') return;
    positionTooltip(activeBarIdx);
  }, [activeBarIdx, barrelData, isSmallScreen, activeRail, positionTooltip]);

  useEffect(() => {
    if (activeRail !== 'overview') return;
    const plot = boPlotRef.current;
    const onResize = () => positionTooltip(activeBarIdx);
    window.addEventListener('resize', onResize);
    let ro: ResizeObserver | null = null;
    if (plot && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => positionTooltip(activeBarIdx));
      ro.observe(plot);
    }
    return () => {
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
    };
  }, [activeBarIdx, activeRail, positionTooltip]);

  // Sync Work Order segments & settled SVG clips when returning to Overview
  useLayoutEffect(() => {
    if (activeRail !== 'overview' || !introDoneRef.current) return;
    if (tonnesClipRef.current) {
      tonnesClipRef.current.setAttribute('width', sys.pickingStarted ? '182' : '150');
    }
    if (todayClipRef.current) {
      todayClipRef.current.setAttribute('width', sys.pickingStarted ? '190' : '160');
    }
    lolliRefs.current.forEach((el, i) => {
      if (!el) return;
      el.style.opacity = i === 10 && !sys.pickingStarted ? '0' : '1';
      el.style.transform = i === 10 && !sys.pickingStarted ? 'scaleY(0)' : 'scaleY(1)';
    });
    donutArcRefs.current.forEach((arc, i) => {
      if (!arc) return;
      arc.style.strokeDasharray = `${VARIETALS[i].dash} 100`;
    });
    woSegFillRefs.current.forEach((seg, i) => {
      if (!seg) return;
      seg.style.width = i < (activeWorkOrder?.step ?? 1) ? '100%' : '0%';
    });
    setTooltipVisible(true);
  }, [activeRail, activeWorkOrder, sys.pickingStarted]);

  // Dual-video seamless background loop
  const startBackgroundLoop = useCallback(() => {
    if (videoLoopStartedRef.current) return;
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (reduced) return;
    const vA = bgARef.current;
    const vB = bgBRef.current;
    if (!vA || !vB) return;
    videoLoopStartedRef.current = true;

    let active = vA;
    let standby = vB;
    let swapping = false;
    let rafId = 0;

    const tryStart = (video: HTMLVideoElement, onOk: () => void) => {
      try {
        video.currentTime = 0;
      } catch {
        // Ignore seek errors before metadata is ready
      }
      const p = video.play();
      if (p && typeof p.then === 'function') {
        p.then(onOk).catch(() => {
          // Keep still plate visible if autoplay blocked
        });
      } else {
        onOk();
      }
    };

    tryStart(active, () => {
      active.style.zIndex = '1';
      standby.style.zIndex = '0';
      active.classList.add('on');
    });

    const tick = () => {
      if (!videoLoopStartedRef.current) return;
      if (
        !swapping &&
        !active.paused &&
        active.readyState >= 2 &&
        active.currentTime >= SEAM_SEC
      ) {
        swapping = true;
        const oldPlayer = active;
        const nextPlayer = standby;
        tryStart(nextPlayer, () => {
          nextPlayer.style.zIndex = '1';
          oldPlayer.style.zIndex = '0';
          nextPlayer.classList.add('on');
          schedule(() => {
            oldPlayer.classList.remove('on');
            oldPlayer.pause();
            active = nextPlayer;
            standby = oldPlayer;
            swapping = false;
          }, XF_MS);
        });
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    cleanupsRef.current.push(() => {
      videoLoopStartedRef.current = false;
      cancelAnimationFrame(rafId);
      vA.pause();
      vB.pause();
    });
  }, [schedule]);

  // Opening animation (runs once on initial mount)
  useEffect(() => {
    const targetTonnesClip = sys.pickingStarted ? 182 : 150;
    const targetTodayClip = sys.pickingStarted ? 190 : 160;
    const targetGrade = sys.gradeA;
    const initialStep = activeWorkOrder?.step ?? 1;

    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const setRestState = () => {
      document.documentElement.classList.remove('intro');
      if (tonnesClipRef.current) {
        tonnesClipRef.current.setAttribute('width', String(targetTonnesClip));
      }
      if (todayClipRef.current) {
        todayClipRef.current.setAttribute('width', String(targetTodayClip));
      }
      lolliRefs.current.forEach((el, i) => {
        if (!el) return;
        const hide11 = i === 10 && !sys.pickingStarted;
        el.style.opacity = hide11 ? '0' : '1';
        el.style.transform = hide11 ? 'scaleY(0)' : 'scaleY(1)';
      });
      if (fieldLineRef.current) {
        fieldLineRef.current.style.strokeDasharray = '1 1';
        fieldLineRef.current.style.strokeDashoffset = '0';
        fieldLineRef.current.style.opacity = '0.9';
      }
      donutArcRefs.current.forEach((arc, i) => {
        if (!arc) return;
        arc.style.strokeDasharray = `${VARIETALS[i].dash} 100`;
        arc.style.strokeDashoffset = '0';
      });
      woSegFillRefs.current.forEach((seg, i) => {
        if (seg) seg.style.width = i < initialStep ? '100%' : '0%';
      });
      setDisplayGradeA(targetGrade);
      setDisplayHectares(126);
      setTooltipVisible(true);
      introDoneRef.current = true;
    };

    if (reduced) {
      setRestState();
      return;
    }

    if (tonnesClipRef.current) tonnesClipRef.current.setAttribute('width', '0');
    if (todayClipRef.current) todayClipRef.current.setAttribute('width', '0');
    if (fieldLineRef.current) {
      fieldLineRef.current.style.strokeDasharray = '1 1';
      fieldLineRef.current.style.strokeDashoffset = '1';
      fieldLineRef.current.style.opacity = '0';
    }
    lolliRefs.current.forEach((el) => {
      if (!el) return;
      el.style.opacity = '0';
      el.style.transform = 'scaleY(0)';
    });
    donutArcRefs.current.forEach((arc) => {
      if (!arc) return;
      arc.style.strokeDasharray = '0 100';
    });
    woSegFillRefs.current.forEach((seg, i) => {
      if (seg) seg.style.width = i < initialStep ? '100%' : '0%';
    });
    setDisplayGradeA(0);
    setDisplayHectares(0);
    setTooltipVisible(false);

    const runIntro = () => {
      if (introStartedRef.current) return;
      introStartedRef.current = true;

      const u = getU();
      const rise = (el: Element | null, delay: number, duration = 450) => {
        if (!el) return;
        el.animate(
          [
            {
              opacity: 0,
              transform: `translateY(${14 * u}px)`,
              filter: 'blur(6px)',
            },
            {
              opacity: 1,
              transform: 'translateY(0px)',
              filter: 'blur(0px)',
            },
          ],
          { delay, duration, easing: EASE_CSS, fill: 'backwards' }
        );
      };

      const fromRight = (
        el: Element | null,
        delay: number,
        duration: number,
        dist: number,
        blurPx: number
      ) => {
        if (!el) return;
        el.animate(
          [
            {
              opacity: 0,
              transform: `translateX(${dist * u}px)`,
              filter: `blur(${blurPx}px)`,
            },
            {
              opacity: 1,
              transform: 'translateX(0px)',
              filter: 'blur(0px)',
            },
          ],
          { delay, duration, easing: EASE_CSS, fill: 'backwards' }
        );
      };

      const popMarker = (el: Element | null, delay: number) => {
        if (!el) return;
        el.animate(
          [
            { opacity: 0, transform: `translateY(${8 * u}px)` },
            { opacity: 1, transform: 'translateY(0px)' },
          ],
          { delay, duration: 380, easing: EASE_CSS, fill: 'backwards' }
        );
      };

      if (plateRef.current) {
        plateRef.current.animate(
          [
            { opacity: 0, transform: 'scale(1.03)' },
            { opacity: 1, transform: 'scale(1)' },
          ],
          { delay: 0, duration: 700, easing: EASE_CSS, fill: 'backwards' }
        );
      }

      document.documentElement.classList.remove('intro');

      rise(brandRef.current, 120, 450);
      rise(userRef.current, 120, 450);
      rise(ovRef.current, 120, 450);
      fromRight(railRef.current, 150, 450, 14, 6);
      rise(woRef.current, 230, 450);
      rise(varRef.current, 250, 450);
      rise(msgsRef.current, 270, 450);
      rise(boRef.current, 290, 450);

      popMarker(mk03Ref.current, 350);
      popMarker(mk05Ref.current, 400);
      popMarker(mk07Ref.current, 650);
      fromRight(layerChipsRef.current, 650, 420, 10, 4);

      if (fieldLineRef.current) {
        fieldLineRef.current.animate(
          [
            { strokeDashoffset: 1, opacity: 0 },
            { strokeDashoffset: 0, opacity: 0.9 },
          ],
          { delay: 650, duration: 900, easing: EASE_CSS, fill: 'both' }
        );
      }

      schedule(() => {
        const stop = tweenNumber(0, targetTonnesClip, 800, (v) => {
          tonnesClipRef.current?.setAttribute('width', v.toFixed(1));
        });
        cleanupsRef.current.push(stop);
      }, 550);

      schedule(() => {
        const stop = tweenNumber(0, targetTodayClip, 800, (v) => {
          todayClipRef.current?.setAttribute('width', v.toFixed(1));
        });
        cleanupsRef.current.push(stop);
      }, 620);

      const lolliCount = sys.pickingStarted ? 11 : 10;
      for (let i = 0; i < lolliCount; i++) {
        const el = lolliRefs.current[i];
        if (!el) continue;
        el.style.opacity = '1';
        el.style.transform = 'scaleY(1)';
        el.animate(
          [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }],
          {
            delay: 550 + i * 40,
            duration: 600,
            easing: EASE_CSS,
            fill: 'backwards',
          }
        );
      }

      schedule(() => {
        const stop = tweenNumber(0, targetGrade, 800, (v) => {
          setDisplayGradeA(Math.round(v));
        });
        cleanupsRef.current.push(stop);
      }, 620);

      schedule(() => {
        const stop = tweenNumber(0, 1, 800, (p) => {
          VARIETALS.forEach((item, i) => {
            const arc = donutArcRefs.current[i];
            if (arc) {
              arc.style.strokeDasharray = `${(item.dash * p).toFixed(2)} 100`;
            }
          });
          setDisplayHectares(Math.round(126 * p));
        });
        cleanupsRef.current.push(stop);
      }, 700);

      barRefs.current.forEach((bar, i) => {
        if (!bar) return;
        bar.animate(
          [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }],
          {
            delay: 700 + i * 30,
            duration: 600,
            easing: EASE_CSS,
            fill: 'backwards',
          }
        );
      });

      schedule(() => {
        positionTooltip(1);
        setTooltipVisible(true);
        tooltipRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 280,
          easing: EASE_CSS,
          fill: 'backwards',
        });
      }, 1350);

      schedule(() => {
        introDoneRef.current = true;
      }, 1550);

      schedule(() => {
        startBackgroundLoop();
      }, 700);
    };

    const fontsReady = document.fonts?.ready ?? Promise.resolve();
    const plateEl = plateRef.current;
    const plateReady = new Promise<void>((resolve) => {
      if (!plateEl || (plateEl.complete && plateEl.naturalWidth > 0)) {
        resolve();
        return;
      }
      const onDone = () => resolve();
      plateEl.addEventListener('load', onDone, { once: true });
      plateEl.addEventListener('error', onDone, { once: true });
    });

    let cancelled = false;
    Promise.all([fontsReady, plateReady]).then(() => {
      if (!cancelled) runIntro();
    });

    const failsafeStart = schedule(() => {
      if (!introStartedRef.current) runIntro();
    }, 2500);

    const failsafeClear = schedule(() => {
      document.documentElement.classList.remove('intro');
      introDoneRef.current = true;
    }, 3000);

    return () => {
      cancelled = true;
      window.clearTimeout(failsafeStart);
      window.clearTimeout(failsafeClear);
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
      cleanupsRef.current.forEach((fn) => fn());
      cleanupsRef.current = [];
    };
    // Run intro strictly once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Outside click & Escape handling
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (detailOpen && !detRef.current?.contains(target) && !mk07Ref.current?.contains(target)) {
        setDetailOpen(false);
      }
      if (secondaryDetId && !target.closest?.('.mk-03') && !target.closest?.('.mk-05')) {
        setSecondaryDetId(null);
      }
      if (bellOpen && !target.closest?.('.bell-wrap')) {
        setBellOpen(false);
      }
      if (profileOpen && !target.closest?.('.profile-wrap')) {
        setProfileOpen(false);
      }
      if (barrelDropdownOpen && !target.closest?.('.bo-drop-wrap')) {
        setBarrelDropdownOpen(false);
      }
      if (activeInfo && !target.closest?.('.info-anchor')) {
        setActiveInfo(null);
      }
      if (searchFocused && !target.closest?.('.search-wrap')) {
        setSearchFocused(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDetailOpen(false);
        setSecondaryDetId(null);
        setBellOpen(false);
        setProfileOpen(false);
        setBarrelDropdownOpen(false);
        setActiveInfo(null);
        setAnalyticsOpen(false);
        setWorkOrdersOpen(false);
        setSearchFocused(false);
      }
    };

    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [
    detailOpen,
    secondaryDetId,
    bellOpen,
    profileOpen,
    barrelDropdownOpen,
    activeInfo,
    searchFocused,
  ]);

  // Rail click
  const handleRailClick = (id: RailId) => {
    setActiveRail(id);
    setSecondaryDetId(null);
    if (id === 'harvest') {
      setBrixOn(true);
    }
    if (id !== 'overview') {
      setDetailOpen(false);
    }
  };

  // Start picking live chain reaction (Block 07)
  const handleStartPicking = () => {
    if (sys.pickingStarted || chainRunningRef.current) return;
    chainRunningRef.current = true;
    setGoPressed(false);

    const applyFinalToState = () => {
      setSys((prev) => ({
        ...prev,
        pickingStarted: true,
        tonnes: 49.3,
        pickers: 15,
        pickedToday: 4310,
        gradeA: 91,
        blocks: prev.blocks.map((b) =>
          b.id === 'b07' ? { ...b, status: 'Picking' } : b
        ),
        crews: prev.crews.map((c) =>
          c.id === 'c3' ? { ...c, status: 'Picking', members: 6 } : c
        ),
        workOrders: prev.workOrders.map((w) =>
          w.id === 'WO-0837' ? { ...w, step: 3 } : w
        ),
        messages: prev.messages.some((m) => m.id === NEW_PICKING_MESSAGE.id)
          ? prev.messages
          : [NEW_PICKING_MESSAGE, ...prev.messages],
        alerts: [
          {
            id: `al-pick-${Date.now()}`,
            title: 'Crew 3 started picking Block 07',
            detail: 'Work order WO-0837 advanced to 75% progress.',
            time: 'now',
            read: false,
          },
          ...prev.alerts,
        ],
      }));
    };

    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (reduced) {
      setDisplayTonnes(49.3);
      tonnesClipRef.current?.setAttribute('width', '182');
      const l11 = lolliRefs.current[10];
      if (l11) {
        l11.style.opacity = '1';
        l11.style.transform = 'scaleY(1)';
      }
      setDisplayPickedToday(4310);
      todayClipRef.current?.setAttribute('width', '190');
      setDisplayGradeA(91);
      setDisplayPickers(15);
      woSegFillRefs.current.forEach((seg, i) => {
        if (seg && i < 3) seg.style.width = '100%';
      });
      setDisplayWoProgress(75);
      applyFinalToState();
      chainRunningRef.current = false;
      return;
    }

    // Immediate flag on button state
    setSys((prev) => ({
      ...prev,
      pickingStarted: true,
      blocks: prev.blocks.map((b) =>
        b.id === 'b07' ? { ...b, status: 'Picking' } : b
      ),
      crews: prev.crews.map((c) =>
        c.id === 'c3' ? { ...c, status: 'Picking' } : c
      ),
    }));

    // 300ms: Tonnes 48.6 -> 49.3, clip 150 -> 182, 11th lollipop grows
    schedule(() => {
      const stopT = tweenNumber(48.6, 49.3, 800, (v) => setDisplayTonnes(v));
      const stopC = tweenNumber(150, 182, 800, (v) => {
        tonnesClipRef.current?.setAttribute('width', v.toFixed(1));
      });
      cleanupsRef.current.push(stopT, stopC);

      const l11 = lolliRefs.current[10];
      if (l11) {
        l11.style.opacity = '1';
        l11.style.transform = 'scaleY(1)';
        l11.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], {
          duration: 700,
          easing: EASE_CSS,
          fill: 'backwards',
        });
      }
    }, 300);

    // 420ms: Picked today 3,920 -> 4,310, clip 160 -> 190
    schedule(() => {
      const stopP = tweenNumber(3920, 4310, 800, (v) =>
        setDisplayPickedToday(Math.round(v))
      );
      const stopC = tweenNumber(160, 190, 800, (v) => {
        todayClipRef.current?.setAttribute('width', v.toFixed(1));
      });
      cleanupsRef.current.push(stopP, stopC);
    }, 420);

    // 540ms: Grade A gauge 88 -> 91
    schedule(() => {
      const stopG = tweenNumber(88, 91, 800, (v) =>
        setDisplayGradeA(Math.round(v))
      );
      cleanupsRef.current.push(stopG);
    }, 540);

    // 1250ms: Pickers flips 14 -> 15
    schedule(() => {
      const slot = pickerSlotRef.current;
      if (!slot) {
        setDisplayPickers(15);
        return;
      }
      const outAnim = slot.animate(
        [
          { transform: 'translateY(0%)', opacity: 1 },
          { transform: 'translateY(-40%)', opacity: 0 },
        ],
        { duration: 160, easing: 'ease-in', fill: 'forwards' }
      );
      outAnim.onfinish = () => {
        setDisplayPickers(15);
        const inAnim = slot.animate(
          [
            { transform: 'translateY(40%)', opacity: 0 },
            { transform: 'translateY(0%)', opacity: 1 },
          ],
          { duration: 260, easing: EASE_CSS, fill: 'forwards' }
        );
        inAnim.onfinish = () => {
          outAnim.cancel();
          inAnim.cancel();
        };
      };
    }, 1250);

    // 1700ms: Work order segments 2 & 3 fill, Progress 25 -> 75%
    schedule(() => {
      const seg2 = woSegFillRefs.current[1];
      const seg3 = woSegFillRefs.current[2];
      if (seg2) {
        seg2.style.width = '100%';
        seg2.animate([{ width: '0%' }, { width: '100%' }], {
          duration: 260,
          easing: EASE_CSS,
          fill: 'backwards',
        });
      }
      if (seg3) {
        schedule(() => {
          seg3.style.width = '100%';
          seg3.animate([{ width: '0%' }, { width: '100%' }], {
            duration: 260,
            easing: EASE_CSS,
            fill: 'backwards',
          });
        }, 250);
      }
      const stopPr = tweenNumber(25, 75, 520, (v) =>
        setDisplayWoProgress(Math.round(v))
      );
      cleanupsRef.current.push(stopPr);
    }, 1700);

    // 2300ms: Prepend Crew 3 message & commit final persisted state
    schedule(() => {
      const listEl = msgsListRef.current;
      const rowsBefore = listEl
        ? Array.from(listEl.querySelectorAll('.msg-row'))
        : [];
      const lastRow = rowsBefore[rowsBefore.length - 1] as HTMLElement | undefined;

      if (lastRow) {
        lastRow.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 300,
          easing: EASE_CSS,
          fill: 'forwards',
        });
      }

      applyFinalToState();

      requestAnimationFrame(() => {
        const list = msgsListRef.current;
        if (!list) return;
        const firstRow = list.querySelector('.msg-row') as HTMLElement | null;
        const rowH = firstRow?.offsetHeight || 63;

        list.animate(
          [
            { transform: `translateY(${-rowH}px)` },
            { transform: 'translateY(0px)' },
          ],
          { duration: 450, easing: EASE_CSS, fill: 'backwards' }
        );

        if (firstRow) {
          firstRow.animate([{ opacity: 0 }, { opacity: 1 }], {
            delay: 80,
            duration: 380,
            easing: EASE_CSS,
            fill: 'backwards',
          });
        }
      });

      schedule(() => {
        chainRunningRef.current = false;
      }, 350);
    }, 2300);
  };

  /* ---------------- SYSTEM CRUD HANDLERS ---------------- */
  const handleUpdateBlockStatus = (blockId: string, status: BlockStatus) => {
    setSys((prev) => {
      const blk = prev.blocks.find((b) => b.id === blockId);
      const alertTitle = blk
        ? `${blk.code} marked ${status}`
        : 'Block status updated';
      return {
        ...prev,
        blocks: prev.blocks.map((b) =>
          b.id === blockId
            ? {
                ...b,
                status,
                pickedTonnes:
                  status === 'Harvested' ? b.tonnesEst : b.pickedTonnes,
              }
            : b
        ),
        pickingStarted: blockId === 'b07' && status === 'Picking' ? true : prev.pickingStarted,
        alerts: [
          {
            id: `al-${Date.now()}`,
            title: alertTitle,
            detail: blk ? `${blk.varietal} · ${blk.brix.toFixed(1)} Brix` : '',
            time: 'now',
            read: false,
          },
          ...prev.alerts.slice(0, 8),
        ],
      };
    });
  };

  const handleUpdateBlockBrix = (blockId: string, delta: number) => {
    setSys((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) => {
        if (b.id !== blockId) return b;
        const brix = Number(Math.max(12, Math.min(32, b.brix + delta)).toFixed(1));
        return { ...b, brix };
      }),
    }));
  };

  const handleAssignCrewToBlock = (blockId: string, crewId: string | null) => {
    setSys((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id === blockId ? { ...b, crewId } : b
      ),
      crews: prev.crews.map((c) => {
        if (crewId && c.id === crewId) return { ...c, assignedBlockId: blockId };
        if (c.assignedBlockId === blockId && c.id !== crewId)
          return { ...c, assignedBlockId: null };
        return c;
      }),
    }));
  };

  const handleAddBlock = (block: Omit<VineyardBlock, 'id'>) => {
    setSys((prev) => ({
      ...prev,
      blocks: [{ ...block, id: `b-${Date.now()}` }, ...prev.blocks],
      alerts: [
        {
          id: `al-${Date.now()}`,
          title: `Added ${block.code}`,
          detail: `${block.varietal} · ${block.areaHa} ha`,
          time: 'now',
          read: false,
        },
        ...prev.alerts.slice(0, 8),
      ],
    }));
  };

  const handleDeleteBlock = (blockId: string) => {
    setSys((prev) => ({
      ...prev,
      blocks: prev.blocks.filter((b) => b.id !== blockId),
      crews: prev.crews.map((c) =>
        c.assignedBlockId === blockId ? { ...c, assignedBlockId: null } : c
      ),
    }));
  };

  const handleLogBin = (blockId: string, kg: number, gradePct: number) => {
    setSys((prev) => {
      const blk = prev.blocks.find((b) => b.id === blockId) ?? prev.blocks[0];
      const crew = prev.crews.find((c) => c.id === blk.crewId) ?? prev.crews[0];
      const addTonnes = kg / 1000;
      const newGradeA = Math.round((prev.gradeA * 4 + gradePct) / 5);
      return {
        ...prev,
        tonnes: Number((prev.tonnes + addTonnes).toFixed(1)),
        pickedToday: prev.pickedToday + kg,
        gradeA: newGradeA,
        blocks: prev.blocks.map((b) =>
          b.id === blk.id
            ? {
                ...b,
                pickedTonnes: Number((b.pickedTonnes + addTonnes).toFixed(2)),
                status:
                  b.pickedTonnes + addTonnes >= b.tonnesEst
                    ? 'Harvested'
                    : 'Picking',
              }
            : b
        ),
        crews: prev.crews.map((c) =>
          c.id === crew.id ? { ...c, binsToday: c.binsToday + 1 } : c
        ),
        harvestLogs: [
          {
            id: `hl-${Date.now()}`,
            blockCode: blk.code,
            kg,
            gradeA: gradePct,
            crewName: crew.name,
            time: formatTimeNow(),
          },
          ...prev.harvestLogs.slice(0, 14),
        ],
        alerts: [
          {
            id: `al-${Date.now()}`,
            title: `Bin logged · +${kg} kg`,
            detail: `${blk.code} (${crew.name}) · Grade A ${gradePct}%`,
            time: 'now',
            read: false,
          },
          ...prev.alerts.slice(0, 8),
        ],
      };
    });
  };

  const handleUndoLog = (logId: string) => {
    setSys((prev) => {
      const log = prev.harvestLogs.find((l) => l.id === logId);
      if (!log) return prev;
      const subTonnes = log.kg / 1000;
      return {
        ...prev,
        tonnes: Number(Math.max(0, prev.tonnes - subTonnes).toFixed(1)),
        pickedToday: Math.max(0, prev.pickedToday - log.kg),
        blocks: prev.blocks.map((b) =>
          b.code === log.blockCode
            ? {
                ...b,
                pickedTonnes: Number(
                  Math.max(0, b.pickedTonnes - subTonnes).toFixed(2)
                ),
              }
            : b
        ),
        harvestLogs: prev.harvestLogs.filter((l) => l.id !== logId),
      };
    });
  };

  const handleUpdateCrewMembers = (crewId: string, delta: number) => {
    setSys((prev) => {
      const crews = prev.crews.map((c) =>
        c.id === crewId
          ? { ...c, members: Math.max(1, Math.min(12, c.members + delta)) }
          : c
      );
      const activeTotal = crews
        .filter((c) => c.status !== 'Off shift')
        .reduce((sum, c) => sum + c.members, 0);
      return { ...prev, crews, pickers: activeTotal };
    });
  };

  const handleUpdateCrewStatus = (crewId: string, status: CrewStatus) => {
    setSys((prev) => {
      const crews = prev.crews.map((c) =>
        c.id === crewId ? { ...c, status } : c
      );
      const activeTotal = crews
        .filter((c) => c.status !== 'Off shift')
        .reduce((sum, c) => sum + c.members, 0);
      return { ...prev, crews, pickers: activeTotal };
    });
  };

  const handleAssignBlockToCrew = (crewId: string, blockId: string | null) => {
    setSys((prev) => ({
      ...prev,
      crews: prev.crews.map((c) =>
        c.id === crewId ? { ...c, assignedBlockId: blockId } : c
      ),
      blocks: prev.blocks.map((b) => {
        if (blockId && b.id === blockId) return { ...b, crewId };
        if (b.crewId === crewId && b.id !== blockId) return { ...b, crewId: null };
        return b;
      }),
    }));
  };

  const handleAddCrew = (crew: Omit<Crew, 'id' | 'binsToday' | 'hoursToday'>) => {
    setSys((prev) => {
      const newCrew: Crew = {
        ...crew,
        id: `c-${Date.now()}`,
        binsToday: 0,
        hoursToday: 0,
      };
      const crews = [...prev.crews, newCrew];
      const activeTotal = crews
        .filter((c) => c.status !== 'Off shift')
        .reduce((sum, c) => sum + c.members, 0);
      return { ...prev, crews, pickers: activeTotal };
    });
  };

  const handleRemoveCrew = (crewId: string) => {
    setSys((prev) => {
      const crews = prev.crews.filter((c) => c.id !== crewId);
      const activeTotal = crews
        .filter((c) => c.status !== 'Off shift')
        .reduce((sum, c) => sum + c.members, 0);
      return {
        ...prev,
        crews,
        pickers: activeTotal,
        blocks: prev.blocks.map((b) =>
          b.crewId === crewId ? { ...b, crewId: null } : b
        ),
      };
    });
  };

  const handleSendMessage = (text: string, channel: MessageChannel) => {
    setSys((prev) => ({
      ...prev,
      messages: [
        {
          id: `msg-${Date.now()}`,
          initials: 'SA',
          name: 'Sameer',
          text,
          time: 'now',
          channel,
          unread: false,
        },
        ...prev.messages,
      ],
    }));
  };

  const handleMarkMessageRead = (id: string) => {
    setSys((prev) => ({
      ...prev,
      messages: prev.messages.map((m) =>
        m.id === id ? { ...m, unread: false } : m
      ),
    }));
  };

  const handleMarkAllMessagesRead = () => {
    setSys((prev) => ({
      ...prev,
      messages: prev.messages.map((m) => ({ ...m, unread: false })),
    }));
  };

  const handleDeleteMessage = (id: string) => {
    setSys((prev) => ({
      ...prev,
      messages: prev.messages.filter((m) => m.id !== id),
    }));
  };

  const handleAdvanceOrder = (orderId: string) => {
    const nextMap: Record<BarrelOrderStatus, BarrelOrderStatus> = {
      Pending: 'Confirmed',
      Confirmed: 'In Transit',
      'In Transit': 'Delivered',
      Delivered: 'Delivered',
    };
    setSys((prev) => ({
      ...prev,
      barrelOrders: prev.barrelOrders.map((o) =>
        o.id === orderId ? { ...o, status: nextMap[o.status] } : o
      ),
    }));
  };

  const handleAddBarrelOrder = (order: Omit<BarrelOrder, 'id' | 'status'>) => {
    setSys((prev) => {
      const id = `PO-${446 + prev.barrelOrders.length}`;
      const mIdx = BARREL_MONTHS.indexOf(order.month);
      const nextMonthly = [...prev.barrelMonthlyNext];
      if (mIdx >= 0) {
        nextMonthly[mIdx] = Number(
          Math.min(4.0, nextMonthly[mIdx] + order.cases).toFixed(1)
        );
      }
      return {
        ...prev,
        barrelOrders: [{ ...order, id, status: 'Pending' }, ...prev.barrelOrders],
        barrelMonthlyNext: nextMonthly,
        alerts: [
          {
            id: `al-${Date.now()}`,
            title: `Barrel order ${id} placed`,
            detail: `${order.cases.toFixed(1)}k cases for ${order.month} · ${order.supplier}`,
            time: 'now',
            read: false,
          },
          ...prev.alerts.slice(0, 8),
        ],
      };
    });
  };

  const handleCancelOrder = (orderId: string) => {
    setSys((prev) => {
      const ord = prev.barrelOrders.find((o) => o.id === orderId);
      if (!ord) return prev;
      const mIdx = BARREL_MONTHS.indexOf(ord.month);
      const nextMonthly = [...prev.barrelMonthlyNext];
      if (mIdx >= 0) {
        nextMonthly[mIdx] = Number(
          Math.max(0.2, nextMonthly[mIdx] - ord.cases).toFixed(1)
        );
      }
      return {
        ...prev,
        barrelOrders: prev.barrelOrders.filter((o) => o.id !== orderId),
        barrelMonthlyNext: nextMonthly,
      };
    });
  };

  const handleSetWorkOrderStep = (id: string, step: number) => {
    setSys((prev) => ({
      ...prev,
      workOrders: prev.workOrders.map((w) =>
        w.id === id ? { ...w, step: Math.max(1, Math.min(4, step)) } : w
      ),
    }));
  };

  const handleCreateWorkOrder = (wo: Omit<WorkOrder, 'id' | 'step'>) => {
    const id = `WO-0${840 + sys.workOrders.length}`;
    setSys((prev) => ({
      ...prev,
      activeWorkOrderId: id,
      workOrders: [{ ...wo, id, step: 1 }, ...prev.workOrders],
    }));
  };

  const handleExportCsv = () => {
    const rows = [
      ['Block', 'Name', 'Varietal', 'Area (ha)', 'Brix', 'Grade A %', 'Picked (t)', 'Estimate (t)', 'Status'],
      ...sys.blocks.map((b) => [
        b.code,
        b.name,
        b.varietal,
        String(b.areaHa),
        b.brix.toFixed(1),
        String(b.gradeA),
        b.pickedTonnes.toFixed(2),
        b.tonnesEst.toFixed(1),
        b.status,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sameer-vineyard-harvest.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleResetDemo = () => {
    const fresh = createDefaultState();
    setSys(fresh);
    setDisplayTonnes(fresh.tonnes);
    setDisplayPickers(fresh.pickers);
    setDisplayPickedToday(fresh.pickedToday);
    setDisplayGradeA(fresh.gradeA);
    setDisplayWoProgress(25);
    setProfileOpen(false);
    setDetailOpen(false);
    setSecondaryDetId(null);
    setActiveRail('overview');
    setBrixOn(false);
    setCanopyOn(false);
    setSelectedVarietal(null);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  // Search quick-results across the entire system
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const quickResults = useMemo(() => {
    if (!normalizedQuery) return [];
    const results: { id: string; label: string; type: string; onPick: () => void }[] = [];

    sys.blocks.forEach((b) => {
      if (`${b.code} ${b.name} ${b.varietal} ${b.status}`.toLowerCase().includes(normalizedQuery)) {
        results.push({
          id: `res-b-${b.id}`,
          label: `${b.code} · ${b.varietal} (${b.brix.toFixed(1)} Brix)`,
          type: 'Block',
          onPick: () => {
            if (b.id === 'b07') {
              setActiveRail('overview');
              setDetailOpen(true);
            } else if (b.id === 'b03' || b.id === 'b05') {
              setActiveRail('overview');
              setSecondaryDetId(b.id);
            } else {
              setActiveRail('blocks');
            }
            setSearchFocused(false);
          },
        });
      }
    });

    sys.crews.forEach((c) => {
      if (`${c.name} ${c.lead} ${c.status}`.toLowerCase().includes(normalizedQuery)) {
        results.push({
          id: `res-c-${c.id}`,
          label: `${c.name} · ${c.lead} (${c.members} pickers)`,
          type: 'Crew',
          onPick: () => {
            setActiveRail('crews');
            setSearchFocused(false);
          },
        });
      }
    });

    sys.messages.forEach((m) => {
      if (`${m.name} ${m.text}`.toLowerCase().includes(normalizedQuery)) {
        results.push({
          id: `res-m-${m.id}`,
          label: `${m.name}: ${m.text}`,
          type: 'Message',
          onPick: () => {
            setActiveRail('messages');
            setSearchFocused(false);
          },
        });
      }
    });

    sys.barrelOrders.forEach((o) => {
      if (`${o.id} ${o.supplier} ${o.oak} ${o.month}`.toLowerCase().includes(normalizedQuery)) {
        results.push({
          id: `res-o-${o.id}`,
          label: `${o.id} · ${o.supplier} (${o.month})`,
          type: 'Order',
          onPick: () => {
            setActiveRail('orders');
            setSearchFocused(false);
          },
        });
      }
    });

    return results.slice(0, 6);
  }, [normalizedQuery, sys]);

  const markerMatch = (text: string) => {
    if (!normalizedQuery) return 'none';
    return text.toLowerCase().includes(normalizedQuery) ? 'match' : 'dim';
  };

  const b03Match = markerMatch(`${block03.code} ${block03.status} ${block03.varietal} carter`);
  const b05Match = markerMatch(`${block05.code} ${block05.status} ${block05.varietal} crew 2 ruby`);
  const b07Match = markerMatch(`${block07.code} ${block07.status} ${block07.varietal} crew 3 theo`);

  const detailCardEl = (
    <div
      id="det"
      ref={detRef}
      className={detailOpen ? 'open' : ''}
      role="dialog"
      aria-label="Block 07 details"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="det-photo">
        <span className="det-badge">
          <span className="det-badge-dot" aria-hidden="true" />
          {block07.status === 'Picking'
            ? 'Picking now'
            : block07.status === 'Harvested'
              ? 'Harvested'
              : 'Ready to pick'}
        </span>
      </div>
      <div className="det-body">
        <div className="det-title">
          {block07.code} · {block07.varietal}
        </div>
        <div className="det-sub">
          {block07.areaHa} ha · {block07.vines.toLocaleString()} vines · Planted{' '}
          {block07.planted}
        </div>
        <div className="det-brix-row">
          <span className="det-brix tnum">{block07.brix.toFixed(1)} Brix</span>
          <span className="det-target">↑ at pick target</span>
        </div>
        <div className="det-stats">
          <span>Grade A {block07.gradeA}%</span>
          <span>Rain {block07.rainMm} mm</span>
          <span>{block07.tonnesEst} t to pick</span>
        </div>
        <button
          type="button"
          className={`go${goPressed ? ' pressed' : ''}${sys.pickingStarted ? ' done' : ''}`}
          disabled={sys.pickingStarted}
          onPointerDown={() => {
            if (!sys.pickingStarted) setGoPressed(true);
          }}
          onPointerUp={() => setGoPressed(false)}
          onPointerLeave={() => setGoPressed(false)}
          onClick={handleStartPicking}
        >
          <span className="go-lbl go-lbl-a">
            <GrapeSmallIcon />
            Start picking
          </span>
          <span className="go-lbl go-lbl-b">
            <CheckIcon />
            Crew 3 picking now
          </span>
        </button>
      </div>
    </div>
  );

  const renderSecondaryDetail = (blk: VineyardBlock, isOpen: boolean) => (
    <div
      className={`det-compact${isOpen ? ' open' : ''}`}
      onClick={(e) => e.stopPropagation()}
      role="dialog"
      aria-label={`${blk.code} details`}
    >
      <div className="det-title">
        {blk.code} · {blk.varietal}
      </div>
      <div className="det-sub">
        {blk.name} · {blk.areaHa} ha · Canopy {blk.canopyPct}%
      </div>
      <div className="det-brix-row" style={{ marginBottom: 8 }}>
        <span className="det-brix tnum">{blk.brix.toFixed(1)} Brix</span>
        <span className="det-target">
          Target {blk.targetBrix.toFixed(1)}
        </span>
      </div>
      <div className="sys-row-btns" style={{ justifyContent: 'space-between' }}>
        <span className="sys-brix-ctrl">
          <button
            type="button"
            className="sys-mini-btn"
            onClick={() => handleUpdateBlockBrix(blk.id, -0.1)}
          >
            −
          </button>
          <button
            type="button"
            className="sys-mini-btn"
            onClick={() => handleUpdateBlockBrix(blk.id, 0.1)}
          >
            +
          </button>
        </span>
        {blk.status !== 'Picking' && blk.status !== 'Harvested' ? (
          <button
            type="button"
            className="sys-btn-amber-sm"
            onClick={() => handleUpdateBlockStatus(blk.id, 'Picking')}
          >
            Start picking
          </button>
        ) : (
          <button
            type="button"
            className="sys-btn-ghost"
            onClick={() => {
              setSecondaryDetId(null);
              setActiveRail('blocks');
            }}
          >
            Manage
          </button>
        )}
      </div>
    </div>
  );

  const activeBarrel = barrelData.items[activeBarIdx] ?? barrelData.items[1];
  const monthlyTotal = sys.barrelMonthlyNext.reduce((a, b) => a + b, 0);

  return (
    <div className="app">
      {/* Map Layer */}
      <div className="map" ref={mapRef}>
        <div className="world">
          <img
            ref={plateRef}
            className="plate"
            src={PLATE_2688}
            srcSet={`${PLATE_1600} 1600w, ${PLATE_2688} 2688w`}
            sizes="100vw"
            alt="Aerial view of autumn vineyard rows"
            referrerPolicy="no-referrer"
          />

          <video
            ref={bgARef}
            id="bgA"
            className="bgv"
            src={BG_VIDEO_URL}
            muted
            playsInline
            preload="auto"
            aria-hidden="true"
          />
          <video
            ref={bgBRef}
            id="bgB"
            className="bgv"
            src={BG_VIDEO_URL}
            muted
            playsInline
            preload="auto"
            aria-hidden="true"
          />

          {/* Block 07 Field Outline + Canopy Layer SVG */}
          <svg
            className="field-svg"
            viewBox="0 0 2575 1456"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <filter id="ripeBlur" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="40" />
              </filter>
            </defs>
            <ellipse
              className="canopy-wash"
              cx="1180"
              cy="420"
              rx="420"
              ry="190"
              filter="url(#ripeBlur)"
            />
            <ellipse
              className="canopy-wash"
              cx="1980"
              cy="520"
              rx="380"
              ry="180"
              filter="url(#ripeBlur)"
            />
            <ellipse
              className="ripe-glow"
              cx="640"
              cy="330"
              rx="260"
              ry="120"
              filter="url(#ripeBlur)"
            />
            <ellipse
              className="ripe-glow"
              cx="1900"
              cy="1130"
              rx="280"
              ry="110"
              filter="url(#ripeBlur)"
            />
            <path className="field-fill" d={BLOCK_07_PATH} />
            <path
              ref={fieldLineRef}
              className="field-line"
              d={BLOCK_07_PATH}
              pathLength={1}
            />
          </svg>

          <div className="vignette" aria-hidden="true" />

          {/* Map markers pinned in world % */}
          <div className="markers">
            <div
              ref={mk03Ref}
              className={`mk mk-03 rv${b03Match === 'match' ? ' highlighted' : ''}${b03Match === 'dim' ? ' dimmed' : ''}`}
            >
              <button
                type="button"
                className="mk-pill"
                onClick={() => {
                  setDetailOpen(false);
                  setSecondaryDetId((p) => (p === 'b03' ? null : 'b03'));
                }}
              >
                <span className="mk-pdot" aria-hidden="true" />
                <span>
                  {block03.code}{' '}
                  <span className="mk-status">
                    ·{' '}
                    {brixOn
                      ? `${block03.brix.toFixed(1)} Bx`
                      : canopyOn
                        ? `${block03.canopyPct}%`
                        : block03.status}
                  </span>
                </span>
              </button>
              <span className="mk-stem" aria-hidden="true" />
              <span className="mk-dot" aria-hidden="true" />
              {renderSecondaryDetail(block03, secondaryDetId === 'b03')}
            </div>

            <div
              ref={mk05Ref}
              className={`mk mk-05 rv${b05Match === 'match' ? ' highlighted' : ''}${b05Match === 'dim' ? ' dimmed' : ''}`}
            >
              <button
                type="button"
                className="mk-pill"
                onClick={() => {
                  setDetailOpen(false);
                  setSecondaryDetId((p) => (p === 'b05' ? null : 'b05'));
                }}
              >
                <span className="mk-pdot" aria-hidden="true" />
                <span>
                  {block05.code}{' '}
                  <span className="mk-status">
                    ·{' '}
                    {brixOn
                      ? `${block05.brix.toFixed(1)} Bx`
                      : canopyOn
                        ? `${block05.canopyPct}%`
                        : block05.status}
                  </span>
                </span>
              </button>
              <span className="mk-stem" aria-hidden="true" />
              <span className="mk-dot" aria-hidden="true" />
              {renderSecondaryDetail(block05, secondaryDetId === 'b05')}
            </div>

            <div
              ref={mk07Ref}
              id="b07"
              className={`mk mk-07 ready rv${b07Match === 'match' ? ' highlighted' : ''}${b07Match === 'dim' ? ' dimmed' : ''}`}
            >
              <button
                type="button"
                className="mk-pill"
                aria-expanded={detailOpen}
                aria-controls="det"
                onClick={() => {
                  setSecondaryDetId(null);
                  setDetailOpen((prev) => !prev);
                }}
              >
                <span className="mk-pdot" aria-hidden="true" />
                <span>
                  {block07.code}{' '}
                  <span className="mk-status">
                    ·{' '}
                    {brixOn
                      ? `${block07.brix.toFixed(1)} Bx`
                      : canopyOn
                        ? `${block07.canopyPct}%`
                        : block07.status}
                  </span>
                </span>
              </button>
              <span className="mk-stem" aria-hidden="true" />
              <span className="mk-dot" aria-hidden="true" />
              {!isSmallScreen ? detailCardEl : null}
            </div>
          </div>
        </div>

        {/* Re-parented detail card inside .map on small screens */}
        {isSmallScreen ? detailCardEl : null}

        {/* Top bar: Brand group */}
        <div className="brand-group rv" ref={brandRef}>
          <button
            type="button"
            className="logo"
            onClick={() => setActiveRail('overview')}
            aria-label="Sameer overview"
          >
            <div className="logo-mark">
              <GrapeLogoIcon />
            </div>
            <span className="wordmark">Sameer</span>
          </button>

          <div className="search-wrap">
            <label className="search-pill">
              <SearchIcon />
              <input
                type="search"
                placeholder="Search blocks, varietals, crews..."
                aria-label="Search blocks, varietals, crews"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchFocused(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && quickResults[0]) {
                    quickResults[0].onPick();
                  }
                }}
              />
            </label>
            {searchFocused && quickResults.length > 0 ? (
              <div className="search-results" role="listbox">
                {quickResults.map((res) => (
                  <button
                    key={res.id}
                    type="button"
                    className="search-res-item"
                    onClick={res.onPick}
                  >
                    <span>{res.label}</span>
                    <span className="search-res-type">{res.type}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        {/* Top bar: User group */}
        <div className="user-group rv" ref={userRef}>
          <div className="bell-wrap" style={{ position: 'relative' }}>
            <button
              type="button"
              className="bell-btn"
              aria-label="Notifications"
              aria-expanded={bellOpen}
              onClick={() => {
                setProfileOpen(false);
                setBellOpen((p) => !p);
              }}
            >
              <BellIcon />
              {unreadAlertsCount > 0 ? (
                <span className="bell-dot" aria-hidden="true" />
              ) : null}
            </button>
            {bellOpen ? (
              <div className="mini-pop bell-pop" role="region" aria-label="Alerts">
                <div className="bell-pop-head">
                  <span>Activity &amp; Alerts</span>
                  {unreadAlertsCount > 0 ? (
                    <button
                      type="button"
                      className="bell-pop-link"
                      onClick={() =>
                        setSys((prev) => ({
                          ...prev,
                          alerts: prev.alerts.map((a) => ({ ...a, read: true })),
                        }))
                      }
                    >
                      Mark all read
                    </button>
                  ) : null}
                </div>
                {sys.alerts.slice(0, 4).map((a) => (
                  <div
                    key={a.id}
                    className={`bell-pop-item${a.read ? '' : ' unread'}`}
                  >
                    <div className="bell-pop-title">
                      <span>{a.title}</span>
                      <span className="sys-muted" style={{ fontSize: 11 }}>
                        {a.time}
                      </span>
                    </div>
                    <div className="bell-pop-detail">{a.detail}</div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <div className="profile-wrap" style={{ position: 'relative' }}>
            <button
              type="button"
              className="profile-pill"
              aria-expanded={profileOpen}
              onClick={() => {
                setBellOpen(false);
                setProfileOpen((p) => !p);
              }}
            >
              <span className="avatar profile-avatar" aria-hidden="true">
                SA
              </span>
              <span className="profile-meta">
                <span className="profile-name">Sameer</span>
                <span className="profile-role">Vineyard manager</span>
              </span>
            </button>
            {profileOpen ? (
              <div className="mini-pop profile-pop" role="menu">
                <button
                  type="button"
                  className="profile-pop-btn"
                  onClick={() => {
                    setProfileOpen(false);
                    setAnalyticsOpen(true);
                  }}
                >
                  <ExpandIcon />
                  <span>Season analytics</span>
                </button>
                <button
                  type="button"
                  className="profile-pop-btn"
                  onClick={() => {
                    setProfileOpen(false);
                    setWorkOrdersOpen(true);
                  }}
                >
                  <InfoOutlineIcon />
                  <span>Manage work orders</span>
                </button>
                <button
                  type="button"
                  className="profile-pop-btn"
                  onClick={() => {
                    setProfileOpen(false);
                    handleExportCsv();
                  }}
                >
                  <DownloadIcon />
                  <span>Export CSV report</span>
                </button>
                <div className="profile-pop-sep" />
                <button
                  type="button"
                  className="profile-pop-btn"
                  onClick={handleResetDemo}
                >
                  <ResetIcon />
                  <span>Reset demo data</span>
                </button>
              </div>
            ) : null}
          </div>
        </div>

        {/* Right icon rail (bottom dock on mobile) */}
        <nav
          ref={railRef}
          className={`rail rv${railExpanded ? ' expanded' : ''}`}
          aria-label="Primary navigation"
          onMouseEnter={() => {
            if (!isSmallScreen) setRailExpanded(true);
          }}
          onMouseLeave={() => {
            setRailExpanded(false);
            setHoveredRail(null);
          }}
        >
          <div className="rail-inner">
            <div className="rail-hi" ref={railHiRef} aria-hidden="true" />
            <div className="rail-act" ref={railActRef} aria-hidden="true" />
            {RAIL_ITEMS.map((item) => {
              const isActive = activeRail === item.id;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    railBtnRefs.current[item.id] = el;
                  }}
                  type="button"
                  className={`rail-btn${isActive ? ' active' : ''}`}
                  aria-label={item.label}
                  aria-current={isActive ? 'page' : undefined}
                  onMouseEnter={() => setHoveredRail(item.id)}
                  onFocus={() => setHoveredRail(item.id)}
                  onBlur={() => setHoveredRail(null)}
                  onClick={() => handleRailClick(item.id)}
                >
                  <RailIcon id={item.id} />
                  {item.hasBadge ? (
                    <span className="rail-badge" aria-hidden="true" />
                  ) : null}
                  <span className="rail-label">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Layer chips */}
        <div className="layer-chips rv" ref={layerChipsRef}>
          <button
            type="button"
            className={`lchip${brixOn ? ' on' : ''}`}
            aria-pressed={brixOn}
            onClick={() => setBrixOn((p) => !p)}
          >
            <LayersIcon />
            Brix
          </button>
          <button
            type="button"
            className={`lchip${canopyOn ? ' on' : ''}`}
            aria-pressed={canopyOn}
            onClick={() => setCanopyOn((p) => !p)}
          >
            <LayersIcon />
            Canopy
          </button>
          {brixOn ? (
            <div className="layer-legend" aria-label="Brix scale">
              <div className="layer-legend-bar brix" />
              <div className="layer-legend-meta tnum">
                <span>20 Bx</span>
                <span>24+ Bx</span>
              </div>
            </div>
          ) : null}
          {canopyOn ? (
            <div className="layer-legend" aria-label="Canopy vigour scale">
              <div className="layer-legend-bar canopy" />
              <div className="layer-legend-meta tnum">
                <span>75%</span>
                <span>95%</span>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Active rail views (Blocks, Harvest, Crews, Messages, Orders) */}
      {activeRail === 'blocks' ? (
        <BlocksPanel
          blocks={sys.blocks}
          crews={sys.crews}
          searchQuery={searchQuery}
          onClose={() => setActiveRail('overview')}
          onUpdateStatus={handleUpdateBlockStatus}
          onUpdateBrix={handleUpdateBlockBrix}
          onAssignCrew={handleAssignCrewToBlock}
          onAddBlock={handleAddBlock}
          onDeleteBlock={handleDeleteBlock}
          onFocusMapBlock={(id) => {
            setActiveRail('overview');
            if (id === 'b07') {
              setDetailOpen(true);
            } else if (id === 'b03' || id === 'b05') {
              setSecondaryDetId(id);
            }
          }}
        />
      ) : null}

      {activeRail === 'harvest' ? (
        <HarvestPanel
          blocks={sys.blocks}
          crews={sys.crews}
          tonnes={sys.tonnes}
          pickedToday={sys.pickedToday}
          pickers={sys.pickers}
          gradeA={sys.gradeA}
          logs={sys.harvestLogs}
          onClose={() => setActiveRail('overview')}
          onLogBin={handleLogBin}
          onUndoLog={handleUndoLog}
        />
      ) : null}

      {activeRail === 'crews' ? (
        <CrewsPanel
          crews={sys.crews}
          blocks={sys.blocks}
          onClose={() => setActiveRail('overview')}
          onUpdateMembers={handleUpdateCrewMembers}
          onUpdateStatus={handleUpdateCrewStatus}
          onAssignBlock={handleAssignBlockToCrew}
          onAddCrew={handleAddCrew}
          onRemoveCrew={handleRemoveCrew}
        />
      ) : null}

      {activeRail === 'messages' ? (
        <MessagesPanel
          messages={sys.messages}
          onClose={() => setActiveRail('overview')}
          onSendMessage={handleSendMessage}
          onMarkRead={handleMarkMessageRead}
          onMarkAllRead={handleMarkAllMessagesRead}
          onDeleteMessage={handleDeleteMessage}
        />
      ) : null}

      {activeRail === 'orders' ? (
        <OrdersPanel
          orders={sys.barrelOrders}
          monthlyTotal={monthlyTotal}
          onClose={() => setActiveRail('overview')}
          onAdvanceStatus={handleAdvanceOrder}
          onCancelOrder={handleCancelOrder}
          onAddOrder={handleAddBarrelOrder}
        />
      ) : null}

      {/* ================= OVERVIEW CARDS ================= */}
      {activeRail === 'overview' ? (
        <>
          {/* Harvest Overview card */}
          <section
            id="ov"
            ref={ovRef}
            className="card rv"
            aria-label="Harvest Overview"
          >
            <div className="ov-head">
              <h2 className="ttl">Harvest Overview</h2>
              <button
                type="button"
                className="ibtn"
                aria-label="Expand harvest overview"
                onClick={() => setAnalyticsOpen(true)}
              >
                <ExpandIcon />
              </button>
            </div>

            <div className="ov-grid">
              {/* Tile 1: Tonnes picked */}
              <div
                className="tile tile-click"
                onClick={(e) => {
                  if (!(e.target as HTMLElement).closest('.info-anchor')) {
                    setActiveRail('harvest');
                  }
                }}
              >
                <div className="tile-lbl">
                  <span>Tonnes picked</span>
                  <span className="info-anchor" style={{ position: 'relative' }}>
                    <button
                      type="button"
                      className="info"
                      aria-label="Tonnes picked info"
                      onClick={() =>
                        setActiveInfo((p) => (p === 'tonnes' ? null : 'tonnes'))
                      }
                    >
                      i
                    </button>
                    {activeInfo === 'tonnes' ? (
                      <div className="mini-pop tile-pop">
                        Season harvested weight across active blocks.
                      </div>
                    ) : null}
                  </span>
                </div>
                <div className="tile-val-row">
                  <div className="tile-num">
                    {displayTonnes.toFixed(1)}
                    <small>t</small>
                  </div>
                  <span className="chip">On track</span>
                </div>
                <div className="spark-tonnes" aria-hidden="true">
                  <svg viewBox="0 0 182 58" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="tonnesGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#e8a54e" stopOpacity="0.9" />
                        <stop
                          offset="100%"
                          stopColor="#8a5a24"
                          stopOpacity="0.35"
                        />
                      </linearGradient>
                      <clipPath id="tonnesClip">
                        <rect
                          ref={tonnesClipRef}
                          x="0"
                          y="0"
                          width={sys.pickingStarted ? 182 : 150}
                          height="58"
                        />
                      </clipPath>
                    </defs>
                    <g clipPath="url(#tonnesClip)">
                      <path d={TONNES_AREA_PATH} fill="url(#tonnesGrad)" />
                      <path
                        d={TONNES_LINE_PATH}
                        fill="none"
                        stroke="#f6c47a"
                        strokeWidth="1.6"
                      />
                    </g>
                  </svg>
                </div>
              </div>

              {/* Tile 2: Pickers out */}
              <div
                className="tile tile-click"
                onClick={(e) => {
                  if (!(e.target as HTMLElement).closest('.info-anchor')) {
                    setActiveRail('crews');
                  }
                }}
              >
                <div className="tile-lbl">
                  <span>Pickers out</span>
                  <span className="info-anchor" style={{ position: 'relative' }}>
                    <button
                      type="button"
                      className="info"
                      aria-label="Pickers out info"
                      onClick={() =>
                        setActiveInfo((p) => (p === 'pickers' ? null : 'pickers'))
                      }
                    >
                      i
                    </button>
                    {activeInfo === 'pickers' ? (
                      <div className="mini-pop tile-pop">
                        Active crew vs. daily cap of 20.
                      </div>
                    ) : null}
                  </span>
                </div>
                <div className="tile-val-row">
                  <div className="tile-num">
                    <span className="flip-slot">
                      <span className="flip-digit" ref={pickerSlotRef}>
                        {displayPickers}
                      </span>
                    </span>
                  </div>
                  <span className="chip">Active</span>
                </div>
                <div className="max-line" aria-hidden="true">
                  <span className="max-chip">Max 20</span>
                </div>
                <div className="lollipops" aria-hidden="true">
                  <svg viewBox="0 0 182 46" preserveAspectRatio="none">
                    {LOLLIPOP_HEIGHTS.map((h, i) => {
                      const x = 6 + i * 17;
                      const yTop = 46 - h * 40;
                      return (
                        <g
                          key={i}
                          ref={(el) => {
                            lolliRefs.current[i] = el;
                          }}
                          className="lolli-stick"
                          style={{
                            opacity: i === 10 && !sys.pickingStarted ? 0 : 1,
                          }}
                        >
                          <line
                            x1={x}
                            y1={46}
                            x2={x}
                            y2={yTop}
                            stroke="rgba(246,234,216,.55)"
                            strokeWidth="1.4"
                          />
                          <circle cx={x} cy={yTop} r="3.2" fill="#f6c47a" />
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>

              {/* Tile 3: Picked today */}
              <div
                className="tile tile-click"
                onClick={(e) => {
                  if (!(e.target as HTMLElement).closest('.info-anchor')) {
                    setActiveRail('harvest');
                  }
                }}
              >
                <div className="tile-lbl">
                  <span>Picked today</span>
                  <span className="info-anchor" style={{ position: 'relative' }}>
                    <button
                      type="button"
                      className="info"
                      aria-label="Picked today info"
                      onClick={() =>
                        setActiveInfo((p) => (p === 'today' ? null : 'today'))
                      }
                    >
                      i
                    </button>
                    {activeInfo === 'today' ? (
                      <div className="mini-pop tile-pop">
                        Bin weigh-ins since first light.
                      </div>
                    ) : null}
                  </span>
                </div>
                <div className="tile-val-row">
                  <div className="tile-num">
                    {displayPickedToday.toLocaleString('en-US')}
                    <small>kg</small>
                  </div>
                  <span className="chip">Rising</span>
                </div>
                <div className="spark-today" aria-hidden="true">
                  <svg viewBox="0 0 182 44" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="todayGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop
                          offset="0%"
                          stopColor="#e8a54e"
                          stopOpacity="0.75"
                        />
                        <stop
                          offset="100%"
                          stopColor="#8a5a24"
                          stopOpacity="0.2"
                        />
                      </linearGradient>
                      <clipPath id="todayClip">
                        <rect
                          ref={todayClipRef}
                          x="0"
                          y="0"
                          width={sys.pickingStarted ? 190 : 160}
                          height="44"
                        />
                      </clipPath>
                    </defs>
                    <g clipPath="url(#todayClip)">
                      <path d={TODAY_AREA_PATH} fill="url(#todayGrad)" />
                      <path
                        d={TODAY_LINE_PATH}
                        fill="none"
                        stroke="#f6c47a"
                        strokeWidth="1.4"
                        strokeDasharray="3 3"
                      />
                      {TODAY_DOTS.map((pt, i) => (
                        <circle
                          key={i}
                          cx={pt.x}
                          cy={pt.y}
                          r={pt.r}
                          fill="#f6c47a"
                        />
                      ))}
                    </g>
                  </svg>
                </div>
              </div>

              {/* Tile 4: Grade A fruit */}
              <div
                className="tile tile-click"
                onClick={(e) => {
                  if (!(e.target as HTMLElement).closest('.info-anchor')) {
                    setAnalyticsOpen(true);
                  }
                }}
              >
                <div className="tile-lbl">
                  <span>Grade A fruit</span>
                  <span className="info-anchor" style={{ position: 'relative' }}>
                    <button
                      type="button"
                      className="info"
                      aria-label="Grade A fruit info"
                      onClick={() =>
                        setActiveInfo((p) => (p === 'grade' ? null : 'grade'))
                      }
                    >
                      i
                    </button>
                    {activeInfo === 'grade' ? (
                      <div className="mini-pop tile-pop">
                        Clusters meeting reserve threshold.
                      </div>
                    ) : null}
                  </span>
                </div>
                <div className="gauge-wrap" aria-hidden="true">
                  <svg viewBox="0 0 182 86" preserveAspectRatio="xMidYMax meet">
                    {GAUGE_TICKS.map((tk) => {
                      const isOn = tk.i < (displayGradeA / 100) * 34;
                      return (
                        <line
                          key={tk.i}
                          x1={tk.x1}
                          y1={tk.y1}
                          x2={tk.x2}
                          y2={tk.y2}
                          stroke={
                            isOn ? tk.activeColor : 'rgba(246,234,216,.16)'
                          }
                          strokeWidth="4.2"
                          strokeLinecap="round"
                        />
                      );
                    })}
                  </svg>
                  <div className="gauge-val">{displayGradeA}%</div>
                </div>
              </div>
            </div>
          </section>

          {/* Work Order card */}
          <section
            id="wo"
            ref={woRef}
            className="card rv"
            aria-label={`Work order ${activeWorkOrder.id}`}
          >
            <div className="wo-top">
              <button
                type="button"
                className="wo-head-btn"
                onClick={() => setWorkOrdersOpen(true)}
              >
                <div className="wo-id">Work order {activeWorkOrder.id}</div>
                <div className="wo-title">
                  {activeWorkOrder.blockCode} · {activeWorkOrder.task} ·{' '}
                  {activeWorkOrder.crewName}
                </div>
              </button>
              <div className="wo-lead-wrap">
                <button
                  type="button"
                  className="ibtn ibtn-sm"
                  aria-label="Manage work orders"
                  onClick={() => setWorkOrdersOpen(true)}
                >
                  <InfoOutlineIcon />
                </button>
                <div className="wo-lead">
                  <span className="avatar wo-avatar" aria-hidden="true">
                    {activeWorkOrder.leadInitials}
                  </span>
                  <span className="wo-lead-meta">
                    <span className="wo-lead-role">Field lead</span>
                    <span className="wo-lead-name">
                      {activeWorkOrder.leadName}
                    </span>
                  </span>
                </div>
              </div>
            </div>

            <div className="wo-prog-row">
              <span className="tnum">Progress {displayWoProgress}%</span>
              <span className="tnum">{activeWorkOrder.step} of 4</span>
            </div>

            <div className="wo-segs">
              {[1, 2, 3, 4].map((stepNum, idx) => (
                <button
                  key={stepNum}
                  type="button"
                  className="wo-seg-btn"
                  aria-label={`Set work order to step ${stepNum} of 4`}
                  onClick={() => handleSetWorkOrderStep(activeWorkOrder.id, stepNum)}
                >
                  <div
                    className="wo-seg-fill"
                    ref={(el) => {
                      woSegFillRefs.current[idx] = el;
                    }}
                    style={{
                      width: stepNum <= activeWorkOrder.step ? '100%' : '0%',
                    }}
                  />
                </button>
              ))}
            </div>
          </section>

          {/* Recent Messages card */}
          <section
            id="msgs"
            ref={msgsRef}
            className="card rv"
            aria-label="Recent Messages"
          >
            <div className="msgs-head">
              <h2 className="ttl">Recent Messages</h2>
              <button
                type="button"
                className="msgs-viewall"
                onClick={() => setActiveRail('messages')}
              >
                View all
              </button>
            </div>
            <div className="msgs-viewport">
              <div className="msgs-list" ref={msgsListRef}>
                {sys.messages.slice(0, 3).map((m) => (
                  <div key={m.id} className="msg-row">
                    <span className="avatar msg-avatar" aria-hidden="true">
                      {m.initials}
                    </span>
                    <div className="msg-body">
                      <div className="msg-name">{m.name}</div>
                      <div className="msg-text">{m.text}</div>
                    </div>
                    <span className="msg-time">{m.time}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Varietals card */}
          <section
            id="var"
            ref={varRef}
            className="card rv"
            aria-label="Varietals"
          >
            <h2 className="ttl">Varietals</h2>
            <div className="sub">
              {selectedVarietal
                ? `${selectedVarietal} · ${sys.blocks
                    .filter((b) => b.varietal === selectedVarietal)
                    .map((b) => b.code)
                    .join(', ')}`
                : 'Planted area by varietal'}
            </div>
            <div className="var-body">
              <div className="donut-wrap">
                <svg viewBox="0 0 184 184" aria-hidden="true">
                  {VARIETALS.map((v, i) => {
                    const d = describeArc270(92, 92, v.radius);
                    const dimmed =
                      selectedVarietal && selectedVarietal !== v.name;
                    return (
                      <g
                        key={v.name}
                        style={{
                          opacity: dimmed ? 0.3 : 1,
                          transition: 'opacity 0.2s',
                          cursor: 'pointer',
                        }}
                        onClick={() =>
                          setSelectedVarietal((p) =>
                            p === v.name ? null : v.name
                          )
                        }
                      >
                        <path
                          d={d}
                          fill="none"
                          stroke="rgba(246,234,216,.09)"
                          strokeWidth="13"
                          strokeLinecap="round"
                          pathLength={100}
                        />
                        <path
                          ref={(el) => {
                            donutArcRefs.current[i] = el;
                          }}
                          d={d}
                          fill="none"
                          stroke={v.arcColor}
                          strokeWidth="13"
                          strokeLinecap="round"
                          pathLength={100}
                          strokeDasharray={`${v.dash} 100`}
                        />
                      </g>
                    );
                  })}
                </svg>
                <div className="donut-center">
                  <div className="donut-num">
                    {selectedVarietal
                      ? `${
                          VARIETALS.find((v) => v.name === selectedVarietal)
                            ?.pct ?? 0
                        }%`
                      : displayHectares}
                  </div>
                  <div className="donut-unit">
                    {selectedVarietal ?? 'hectares'}
                  </div>
                </div>
              </div>
              <div className="var-legend">
                {VARIETALS.map((v) => {
                  const isSel = selectedVarietal === v.name;
                  const dimmed = Boolean(selectedVarietal && !isSel);
                  return (
                    <button
                      key={v.name}
                      type="button"
                      className={`var-item-btn${isSel ? ' selected' : ''}${dimmed ? ' dimmed' : ''}`}
                      onClick={() =>
                        setSelectedVarietal((p) => (p === v.name ? null : v.name))
                      }
                    >
                      <div className="var-item-top">
                        <span
                          className="var-dot"
                          style={{ background: v.dotColor }}
                          aria-hidden="true"
                        />
                        <span>{v.name}</span>
                      </div>
                      <div className="var-pct">{v.pct}%</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Barrel Orders card */}
          <section
            id="bo"
            ref={boRef}
            className="card rv"
            aria-label="Barrel Orders"
          >
            <div className="bo-head">
              <div>
                <h2 className="ttl">Barrel Orders</h2>
                <div className="sub">{barrelData.subtitle}</div>
              </div>
              <div className="bo-actions">
                <div className="bo-drop-wrap" style={{ position: 'relative' }}>
                  <button
                    type="button"
                    className="bo-select"
                    aria-expanded={barrelDropdownOpen}
                    onClick={() => setBarrelDropdownOpen((p) => !p)}
                  >
                    <span>{barrelData.label}</span>
                    <ChevronDownIcon />
                  </button>
                  {barrelDropdownOpen ? (
                    <div className="mini-pop" style={{ minWidth: 140, padding: 6 }}>
                      <button
                        type="button"
                        className={`mini-pop-opt${barrelPeriod === 'next' ? ' active' : ''}`}
                        onClick={() => {
                          setBarrelPeriod('next');
                          setBarrelDropdownOpen(false);
                          setActiveBarIdx(1);
                        }}
                      >
                        Next 12 mo
                      </button>
                      <button
                        type="button"
                        className={`mini-pop-opt${barrelPeriod === 'last' ? ' active' : ''}`}
                        onClick={() => {
                          setBarrelPeriod('last');
                          setBarrelDropdownOpen(false);
                          setActiveBarIdx(1);
                        }}
                      >
                        Last 12 mo
                      </button>
                    </div>
                  ) : null}
                </div>

                <button
                  type="button"
                  className="ibtn bo-filter-btn"
                  aria-label="Sort barrel orders"
                  aria-pressed={barrelSortDesc}
                  onClick={() => setBarrelSortDesc((p) => !p)}
                  style={
                    barrelSortDesc
                      ? {
                          borderColor: 'rgba(242,178,92,.6)',
                          color: 'var(--accent)',
                        }
                      : undefined
                  }
                >
                  <FilterSlidersIcon />
                </button>

                <button
                  type="button"
                  className="ibtn bo-info-btn"
                  aria-label="Open barrel orders manager"
                  onClick={() => setActiveRail('orders')}
                >
                  <InfoOutlineIcon />
                </button>
              </div>
            </div>

            <div className="bo-chart">
              <div className="bo-yaxis" aria-hidden="true">
                {BARREL_Y_LABELS.map((lbl) => (
                  <span key={lbl}>{lbl}</span>
                ))}
              </div>

              <div
                className="bo-plot"
                ref={boPlotRef}
                onMouseLeave={() => {
                  const octIdx = barrelData.items.findIndex(
                    (item) => item.month === 'Oct'
                  );
                  setActiveBarIdx(octIdx >= 0 ? octIdx : 1);
                }}
              >
                <div
                  ref={tooltipRef}
                  className="bo-tooltip"
                  style={{
                    left: tooltipPos.ready ? `${tooltipPos.left}px` : undefined,
                    bottom: tooltipPos.ready ? `${tooltipPos.bottom}px` : undefined,
                    opacity: tooltipVisible && tooltipPos.ready ? 1 : 0,
                  }}
                >
                  {activeBarrel.month} · {activeBarrel.value.toFixed(1)}k cases
                </div>

                {barrelData.items.map((item, i) => {
                  const isOn = i === activeBarIdx;
                  const pctHeight = (item.value / 4) * 100;
                  return (
                    <div
                      key={item.month}
                      ref={(el) => {
                        barColRefs.current[i] = el;
                      }}
                      className={`bo-bar-col${isOn ? ' on' : ''}`}
                      role="button"
                      tabIndex={0}
                      aria-label={`${item.month}: ${item.value.toFixed(1)}k cases`}
                      onMouseEnter={() => setActiveBarIdx(i)}
                      onFocus={() => setActiveBarIdx(i)}
                      onClick={() => setActiveBarIdx(i)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActiveBarIdx(i);
                        }
                      }}
                    >
                      <div
                        ref={(el) => {
                          barRefs.current[i] = el;
                        }}
                        className="bo-bar"
                        style={{ height: `${pctHeight}%` }}
                      >
                        <span className="bo-bar-dot" aria-hidden="true" />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="bo-xaxis" aria-hidden="true">
                {barrelData.items.map((item) => (
                  <span key={item.month} className="bo-xlabel">
                    {item.month}
                  </span>
                ))}
              </div>
            </div>
          </section>
        </>
      ) : null}

      {/* Modals */}
      {analyticsOpen ? (
        <AnalyticsModal
          blocks={sys.blocks}
          tonnes={sys.tonnes}
          pickedToday={sys.pickedToday}
          pickers={sys.pickers}
          gradeA={sys.gradeA}
          onExportCsv={handleExportCsv}
          onClose={() => setAnalyticsOpen(false)}
        />
      ) : null}

      {workOrdersOpen ? (
        <WorkOrdersModal
          workOrders={sys.workOrders}
          activeId={sys.activeWorkOrderId}
          blocks={sys.blocks}
          crews={sys.crews}
          onSelect={(id) => {
            setSys((prev) => ({ ...prev, activeWorkOrderId: id }));
          }}
          onSetStep={handleSetWorkOrderStep}
          onCreate={handleCreateWorkOrder}
          onClose={() => setWorkOrdersOpen(false)}
        />
      ) : null}
    </div>
  );
}
