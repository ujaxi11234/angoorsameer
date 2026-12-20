export type RailId =
  | 'overview'
  | 'blocks'
  | 'harvest'
  | 'crews'
  | 'messages'
  | 'orders';

export type BlockStatus = 'Ready' | 'Ripening' | 'Picking' | 'Harvested';

export interface VineyardBlock {
  id: string;
  code: string;
  name: string;
  varietal: 'Pinot noir' | 'Chardonnay' | 'Riesling';
  areaHa: number;
  vines: number;
  planted: number;
  brix: number;
  targetBrix: number;
  gradeA: number;
  rainMm: number;
  tonnesEst: number;
  pickedTonnes: number;
  canopyPct: number;
  status: BlockStatus;
  crewId: string | null;
  onMap?: boolean;
}

export type CrewStatus = 'Picking' | 'Moving' | 'Standby' | 'Off shift';

export interface Crew {
  id: string;
  name: string;
  initials: string;
  lead: string;
  members: number;
  assignedBlockId: string | null;
  status: CrewStatus;
  binsToday: number;
  hoursToday: number;
}

export interface WorkOrder {
  id: string;
  blockCode: string;
  task: string;
  crewName: string;
  leadName: string;
  leadInitials: string;
  step: number; // 1..4
  notes: string;
}

export type MessageChannel = 'Crews' | 'Lab / Brix' | 'Alerts';

export interface MessageItem {
  id: string;
  initials: string;
  name: string;
  text: string;
  time: string;
  channel: MessageChannel;
  unread?: boolean;
}

export type BarrelOrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'In Transit'
  | 'Delivered';

export interface BarrelOrder {
  id: string;
  supplier: string;
  oak: string;
  toast: 'Light' | 'Medium' | 'Medium+';
  month: string;
  cases: number;
  status: BarrelOrderStatus;
}

export interface HarvestLog {
  id: string;
  blockCode: string;
  kg: number;
  gradeA: number;
  crewName: string;
  time: string;
}

export interface AlertItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  read: boolean;
}

export interface PersistedSystemState {
  tonnes: number;
  pickers: number;
  pickedToday: number;
  gradeA: number;
  pickingStarted: boolean;
  blocks: VineyardBlock[];
  crews: Crew[];
  workOrders: WorkOrder[];
  activeWorkOrderId: string;
  messages: MessageItem[];
  barrelOrders: BarrelOrder[];
  barrelMonthlyNext: number[];
  barrelMonthlyLast: number[];
  harvestLogs: HarvestLog[];
  alerts: AlertItem[];
}
