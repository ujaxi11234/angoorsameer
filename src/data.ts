import type {
  AlertItem,
  BarrelOrder,
  Crew,
  HarvestLog,
  MessageItem,
  PersistedSystemState,
  RailId,
  VineyardBlock,
  WorkOrder,
} from './types';

export type { MessageItem, RailId };

export const PLATE_2688 =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261215_193030_acc336de-971a-4416-9e71-7f43ff8464d0.png&w=2688&q=85';

export const PLATE_1600 =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261215_193030_acc336de-971a-4416-9e71-7f43ff8464d0.png&w=1600&q=85';

export const BG_VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261215_200123_60fe23dd-2f33-4ebb-acfe-a6087ac7ea52.mp4';

export const GRAPE_PHOTO_URL =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261215_193032_0061a8e8-709f-4cb7-adb5-e2c39e86c9cd.png&w=640&q=85';

export const EASE_CSS = 'cubic-bezier(0.22, 1, 0.36, 1)';
export const SEAM_SEC = 4.9;
export const XF_MS = 240;

export const STORAGE_KEY = 'sameer_vineyard_ops_v1';

export const FIELD_POINTS: [number, number][] = [
  [1180, 765],
  [1270, 685],
  [1420, 635],
  [1570, 605],
  [1720, 580],
  [1870, 542],
  [1970, 525],
  [2070, 540],
  [2140, 575],
  [2145, 610],
  [2100, 660],
  [2020, 720],
  [1920, 765],
  [1820, 795],
  [1720, 820],
  [1620, 855],
  [1540, 895],
  [1490, 910],
  [1420, 890],
  [1320, 840],
  [1230, 800],
];

/** Closed Catmull-Rom spline converted to cubic Bezier SVG path with tension 1/6. */
export function buildClosedCatmullRomPath(pts: [number, number][]): string {
  const n = pts.length;
  if (n < 3) return '';
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
    const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
    const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
    const cp2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2[0]} ${p2[1]}`;
  }
  return `${d} Z`;
}

export const BLOCK_07_PATH = buildClosedCatmullRomPath(FIELD_POINTS);

export const TONNES_LINE_PATH =
  'M0 50 C10 47 16 44 24 44 C32 44 36 40 44 37 C52 34 56 38 64 35 C72 32 76 27 86 25 C96 23 100 27 108 24 C116 21 122 16 132 13 C142 10 150 14 160 8 L182 2';
export const TONNES_AREA_PATH = `${TONNES_LINE_PATH} L182 58 L0 58 Z`;

export const LOLLIPOP_HEIGHTS = [
  0.25, 0.34, 0.42, 0.5, 0.56, 0.63, 0.7, 0.78, 0.86, 0.95, 1,
];

export const TODAY_LINE_PATH =
  'M0 40 L22 36 L44 33 L66 30 L88 27 L110 24 L132 20 L154 15 L176 8';
export const TODAY_AREA_PATH = `${TODAY_LINE_PATH} L176 44 L0 44 Z`;
export const TODAY_DOTS: { x: number; y: number; r: number }[] = [
  { x: 0, y: 40, r: 2.6 },
  { x: 44, y: 33, r: 2.6 },
  { x: 88, y: 27, r: 2.6 },
  { x: 132, y: 20, r: 2.6 },
  { x: 154, y: 15, r: 2.6 },
  { x: 176, y: 8, r: 2.8 },
];

export const INITIAL_MESSAGES: MessageItem[] = [
  {
    id: 'm1',
    initials: 'TB',
    name: 'Theo B.',
    text: 'Block 07 ready for picking at first light.',
    time: '16m ago',
    channel: 'Alerts',
    unread: true,
  },
  {
    id: 'm2',
    initials: 'RM',
    name: 'Ruby M.',
    text: 'Crew 2 finishing Block 05, moving next.',
    time: '42m ago',
    channel: 'Crews',
    unread: false,
  },
  {
    id: 'm3',
    initials: 'CJ',
    name: 'Carter J.',
    text: 'Brix at 24.1 on Block 03. Looking good.',
    time: '1h ago',
    channel: 'Lab / Brix',
    unread: false,
  },
  {
    id: 'm4',
    initials: 'SK',
    name: 'Sameer K.',
    text: 'Macro bins staged beside the north ridge track.',
    time: '2h ago',
    channel: 'Crews',
    unread: false,
  },
  {
    id: 'm5',
    initials: 'NH',
    name: 'Nadia H.',
    text: 'Cooperage confirmed 12 French oak lots for October.',
    time: '3h ago',
    channel: 'Alerts',
    unread: false,
  },
];

export const NEW_PICKING_MESSAGE: MessageItem = {
  id: 'm-crew3',
  initials: 'C3',
  name: 'Crew 3',
  text: 'Picking started on Block 07.',
  time: 'now',
  channel: 'Crews',
  unread: true,
};

export const INITIAL_BLOCKS: VineyardBlock[] = [
  {
    id: 'b07',
    code: 'Block 07',
    name: 'Golden Ridge',
    varietal: 'Pinot noir',
    areaHa: 6.2,
    vines: 14200,
    planted: 2009,
    brix: 24.1,
    targetBrix: 24.0,
    gradeA: 88,
    rainMm: 0,
    tonnesEst: 3.1,
    pickedTonnes: 0,
    canopyPct: 92,
    status: 'Ready',
    crewId: 'c3',
    onMap: true,
  },
  {
    id: 'b03',
    code: 'Block 03',
    name: 'North Terrace',
    varietal: 'Pinot noir',
    areaHa: 5.4,
    vines: 11800,
    planted: 2012,
    brix: 23.6,
    targetBrix: 24.0,
    gradeA: 86,
    rainMm: 0,
    tonnesEst: 2.8,
    pickedTonnes: 0,
    canopyPct: 87,
    status: 'Ripening',
    crewId: 'c1',
    onMap: true,
  },
  {
    id: 'b05',
    code: 'Block 05',
    name: 'Upper Hollow',
    varietal: 'Chardonnay',
    areaHa: 4.8,
    vines: 10400,
    planted: 2014,
    brix: 22.9,
    targetBrix: 23.2,
    gradeA: 89,
    rainMm: 0,
    tonnesEst: 2.5,
    pickedTonnes: 1.1,
    canopyPct: 84,
    status: 'Ripening',
    crewId: 'c2',
    onMap: true,
  },
  {
    id: 'b01',
    code: 'Block 01',
    name: 'Gatehouse Slope',
    varietal: 'Chardonnay',
    areaHa: 5.1,
    vines: 11200,
    planted: 2008,
    brix: 23.4,
    targetBrix: 23.0,
    gradeA: 91,
    rainMm: 0,
    tonnesEst: 3.0,
    pickedTonnes: 3.0,
    canopyPct: 79,
    status: 'Harvested',
    crewId: null,
  },
  {
    id: 'b09',
    code: 'Block 09',
    name: 'Cedar Creek',
    varietal: 'Riesling',
    areaHa: 4.2,
    vines: 9600,
    planted: 2016,
    brix: 20.8,
    targetBrix: 21.5,
    gradeA: 85,
    rainMm: 1,
    tonnesEst: 2.4,
    pickedTonnes: 0,
    canopyPct: 90,
    status: 'Ripening',
    crewId: null,
  },
  {
    id: 'b11',
    code: 'Block 11',
    name: 'South Knoll',
    varietal: 'Pinot noir',
    areaHa: 3.9,
    vines: 8900,
    planted: 2011,
    brix: 24.3,
    targetBrix: 24.0,
    gradeA: 90,
    rainMm: 0,
    tonnesEst: 2.2,
    pickedTonnes: 0.7,
    canopyPct: 88,
    status: 'Picking',
    crewId: 'c4',
  },
];

export const INITIAL_CREWS: Crew[] = [
  {
    id: 'c3',
    name: 'Crew 3',
    initials: 'TB',
    lead: 'Theo B.',
    members: 5,
    assignedBlockId: 'b07',
    status: 'Standby',
    binsToday: 4,
    hoursToday: 2.5,
  },
  {
    id: 'c2',
    name: 'Crew 2',
    initials: 'RM',
    lead: 'Ruby M.',
    members: 5,
    assignedBlockId: 'b05',
    status: 'Picking',
    binsToday: 11,
    hoursToday: 4.5,
  },
  {
    id: 'c1',
    name: 'Crew 1',
    initials: 'CJ',
    lead: 'Carter J.',
    members: 4,
    assignedBlockId: 'b03',
    status: 'Moving',
    binsToday: 8,
    hoursToday: 3.8,
  },
  {
    id: 'c4',
    name: 'Crew 4',
    initials: 'NH',
    lead: 'Nadia H.',
    members: 5,
    assignedBlockId: 'b11',
    status: 'Picking',
    binsToday: 9,
    hoursToday: 4.0,
  },
];

export const INITIAL_WORK_ORDERS: WorkOrder[] = [
  {
    id: 'WO-0837',
    blockCode: 'Block 07',
    task: 'Picking',
    crewName: 'Crew 3',
    leadName: 'Theo B.',
    leadInitials: 'TB',
    step: 1,
    notes: 'Hand-harvest north slope into 18 kg macro bins before midday heat.',
  },
  {
    id: 'WO-0838',
    blockCode: 'Block 05',
    task: 'Bin pickup',
    crewName: 'Crew 2',
    leadName: 'Ruby M.',
    leadInitials: 'RM',
    step: 3,
    notes: 'Shuttle full Chardonnay bins to cold press room pad B.',
  },
  {
    id: 'WO-0839',
    blockCode: 'Block 03',
    task: 'Brix sampling',
    crewName: 'Crew 1',
    leadName: 'Carter J.',
    leadInitials: 'CJ',
    step: 2,
    notes: 'Collect 60-berry composite from east and west terraces for lab.',
  },
];

export const INITIAL_BARREL_ORDERS: BarrelOrder[] = [
  {
    id: 'PO-441',
    supplier: 'Tonnellerie Mercier',
    oak: 'French Allier',
    toast: 'Medium',
    month: 'Oct',
    cases: 3.1,
    status: 'In Transit',
  },
  {
    id: 'PO-442',
    supplier: 'Seguin Moreau',
    oak: 'French Tronçais',
    toast: 'Medium+',
    month: 'Nov',
    cases: 2.7,
    status: 'Confirmed',
  },
  {
    id: 'PO-443',
    supplier: 'François Frères',
    oak: 'Burgundy Tight Grain',
    toast: 'Light',
    month: 'Dec',
    cases: 2.4,
    status: 'Confirmed',
  },
  {
    id: 'PO-444',
    supplier: 'Taransaud',
    oak: 'Neutral French Oak',
    toast: 'Medium',
    month: 'Jan',
    cases: 2.1,
    status: 'Pending',
  },
  {
    id: 'PO-445',
    supplier: 'Demptos',
    oak: 'American Missouri',
    toast: 'Medium+',
    month: 'Sep',
    cases: 1.9,
    status: 'Delivered',
  },
];

export const INITIAL_HARVEST_LOGS: HarvestLog[] = [
  {
    id: 'hl1',
    blockCode: 'Block 05',
    kg: 1120,
    gradeA: 89,
    crewName: 'Crew 2',
    time: '08:40',
  },
  {
    id: 'hl2',
    blockCode: 'Block 11',
    kg: 760,
    gradeA: 90,
    crewName: 'Crew 4',
    time: '08:05',
  },
  {
    id: 'hl3',
    blockCode: 'Block 01',
    kg: 2040,
    gradeA: 87,
    crewName: 'Crew 1',
    time: '06:55',
  },
];

export const INITIAL_ALERTS: AlertItem[] = [
  {
    id: 'al1',
    title: 'Block 07 ready to pick',
    detail: '24.1 Brix target reached on Pinot noir north slope.',
    time: '16m ago',
    read: false,
  },
  {
    id: 'al2',
    title: 'Crew 2 transfer scheduled',
    detail: 'Finishing Block 05 Chardonnay before noon.',
    time: '42m ago',
    read: false,
  },
  {
    id: 'al3',
    title: 'PO-441 dispatched',
    detail: 'Tonnellerie Mercier shipment arriving early October.',
    time: '3h ago',
    read: true,
  },
];

export interface VarietalItem {
  name: string;
  pct: number;
  dotColor: string;
  arcColor: string;
  radius: number;
  dash: number;
}

export const VARIETALS: VarietalItem[] = [
  {
    name: 'Pinot noir',
    pct: 46,
    dotColor: '#f2b25c',
    arcColor: '#f2b25c',
    radius: 78,
    dash: 92,
  },
  {
    name: 'Chardonnay',
    pct: 34,
    dotColor: '#e9a043',
    arcColor: '#c98a3a',
    radius: 60,
    dash: 68,
  },
  {
    name: 'Riesling',
    pct: 20,
    dotColor: '#f6ead8',
    arcColor: '#f6ead8',
    radius: 42,
    dash: 40,
  },
];

export const BARREL_MONTHS = [
  'Sep',
  'Oct',
  'Nov',
  'Dec',
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
];

export const BARREL_Y_LABELS = [
  '4.0k',
  '3.5k',
  '3.0k',
  '2.5k',
  '2.0k',
  '1.5k',
  '1.0k',
  '0.5k',
  '0',
];

export const BARREL_DATASETS = {
  next: {
    label: 'Next 12 mo',
    subtitle: 'Cases ordered per month, next 12',
    values: [1.9, 3.1, 2.7, 2.4, 2.1, 2.3, 2.6, 2.9, 3.0, 2.9, 2.6, 2.3],
  },
  last: {
    label: 'Last 12 mo',
    subtitle: 'Cases ordered per month, prior 12',
    values: [1.7, 2.8, 2.5, 2.1, 1.8, 2.0, 2.2, 2.4, 2.6, 2.7, 2.3, 2.0],
  },
} as const;

export const RAIL_ITEMS: { id: RailId; label: string; hasBadge?: boolean }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'blocks', label: 'Blocks' },
  { id: 'harvest', label: 'Harvest', hasBadge: true },
  { id: 'crews', label: 'Crews' },
  { id: 'messages', label: 'Messages' },
  { id: 'orders', label: 'Orders' },
];

export function describeArc270(cx: number, cy: number, r: number): string {
  const rad = Math.PI / 180;
  const start = 135 * rad;
  const end = 405 * rad;
  const x1 = cx + r * Math.cos(start);
  const y1 = cy + r * Math.sin(start);
  const x2 = cx + r * Math.cos(end);
  const y2 = cy + r * Math.sin(end);
  return `M${x1.toFixed(2)} ${y1.toFixed(2)} A${r} ${r} 0 1 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export function createDefaultState(): PersistedSystemState {
  return {
    tonnes: 48.6,
    pickers: 14,
    pickedToday: 3920,
    gradeA: 88,
    pickingStarted: false,
    blocks: INITIAL_BLOCKS.map((b) => ({ ...b })),
    crews: INITIAL_CREWS.map((c) => ({ ...c })),
    workOrders: INITIAL_WORK_ORDERS.map((w) => ({ ...w })),
    activeWorkOrderId: 'WO-0837',
    messages: INITIAL_MESSAGES.map((m) => ({ ...m })),
    barrelOrders: INITIAL_BARREL_ORDERS.map((o) => ({ ...o })),
    barrelMonthlyNext: [...BARREL_DATASETS.next.values],
    barrelMonthlyLast: [...BARREL_DATASETS.last.values],
    harvestLogs: INITIAL_HARVEST_LOGS.map((h) => ({ ...h })),
    alerts: INITIAL_ALERTS.map((a) => ({ ...a })),
  };
}
