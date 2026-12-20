import { useState } from 'react';
import { BARREL_MONTHS } from '../data';
import type {
  BarrelOrder,
  BarrelOrderStatus,
  BlockStatus,
  Crew,
  CrewStatus,
  HarvestLog,
  MessageChannel,
  MessageItem,
  VineyardBlock,
  WorkOrder,
} from '../types';
import { CloseIcon, DownloadIcon, PlusIcon, SendIcon } from './Icons';

const STATUS_BADGE_CLASS: Record<BlockStatus, string> = {
  Ready: 'sys-badge sys-badge-amber',
  Picking: 'sys-badge sys-badge-warm',
  Ripening: 'sys-badge sys-badge-muted',
  Harvested: 'sys-badge sys-badge-sage',
};

const CREW_STATUS_CLASS: Record<CrewStatus, string> = {
  Picking: 'sys-badge sys-badge-amber',
  Moving: 'sys-badge sys-badge-warm',
  Standby: 'sys-badge sys-badge-muted',
  'Off shift': 'sys-badge sys-badge-dim',
};

const ORDER_STATUS_CLASS: Record<BarrelOrderStatus, string> = {
  Pending: 'sys-badge sys-badge-muted',
  Confirmed: 'sys-badge sys-badge-warm',
  'In Transit': 'sys-badge sys-badge-amber',
  Delivered: 'sys-badge sys-badge-sage',
};

/* ---------------- 1. BLOCKS PANEL ---------------- */
interface BlocksPanelProps {
  blocks: VineyardBlock[];
  crews: Crew[];
  searchQuery: string;
  onClose: () => void;
  onUpdateStatus: (blockId: string, status: BlockStatus) => void;
  onUpdateBrix: (blockId: string, delta: number) => void;
  onAssignCrew: (blockId: string, crewId: string | null) => void;
  onAddBlock: (block: Omit<VineyardBlock, 'id'>) => void;
  onDeleteBlock: (blockId: string) => void;
  onFocusMapBlock: (blockId: string) => void;
}

export function BlocksPanel({
  blocks,
  crews,
  searchQuery,
  onClose,
  onUpdateStatus,
  onUpdateBrix,
  onAssignCrew,
  onAddBlock,
  onDeleteBlock,
  onFocusMapBlock,
}: BlocksPanelProps) {
  const [filter, setFilter] = useState<'All' | BlockStatus>('All');
  const [sortBy, setSortBy] = useState<'default' | 'brix' | 'area' | 'status'>('default');
  const [adding, setAdding] = useState(false);
  const [newCode, setNewCode] = useState('Block 12');
  const [newName, setNewName] = useState('West Ridge');
  const [newVarietal, setNewVarietal] =
    useState<VineyardBlock['varietal']>('Pinot noir');
  const [newArea, setNewArea] = useState('4.5');
  const [newBrix, setNewBrix] = useState('22.8');

  const q = searchQuery.trim().toLowerCase();
  const visible = blocks
    .filter((b) => {
      if (filter !== 'All' && b.status !== filter) return false;
      if (!q) return true;
      return `${b.code} ${b.name} ${b.varietal} ${b.status}`
        .toLowerCase()
        .includes(q);
    })
    .sort((a, b) => {
      if (sortBy === 'brix') return b.brix - a.brix;
      if (sortBy === 'area') return b.areaHa - a.areaHa;
      if (sortBy === 'status') return a.status.localeCompare(b.status);
      return 0;
    });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const areaHa = Math.max(0.5, parseFloat(newArea) || 4.0);
    const brix = Math.max(12, Math.min(32, parseFloat(newBrix) || 22.5));
    onAddBlock({
      code: newCode.trim() || 'Block 12',
      name: newName.trim() || 'New Parcel',
      varietal: newVarietal,
      areaHa,
      vines: Math.round(areaHa * 2200),
      planted: 2020,
      brix,
      targetBrix: newVarietal === 'Riesling' ? 21.5 : 24.0,
      gradeA: 87,
      rainMm: 0,
      tonnesEst: Number((areaHa * 0.55).toFixed(1)),
      pickedTonnes: 0,
      canopyPct: 86,
      status: brix >= 23.8 ? 'Ready' : 'Ripening',
      crewId: null,
    });
    setAdding(false);
    setNewCode(`Block ${blocks.length + 13}`);
    setNewName('');
  };

  return (
    <section className="sys-panel card" aria-label="Vineyard Blocks">
      <div className="sys-head">
        <div>
          <h2 className="ttl">Vineyard Blocks</h2>
          <div className="sub">
            {blocks.length} parcels ·{' '}
            {blocks.reduce((s, b) => s + b.areaHa, 0).toFixed(1)} ha mapped
          </div>
        </div>
        <div className="sys-head-actions">
          <button
            type="button"
            className="sys-btn-amber"
            onClick={() => setAdding((p) => !p)}
          >
            <PlusIcon />
            <span>Add block</span>
          </button>
          <button
            type="button"
            className="ibtn ibtn-sm"
            aria-label="Back to overview"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>
      </div>

      <div className="sys-sort-bar">
        <div className="sys-tabs">
          {(['All', 'Ready', 'Picking', 'Ripening', 'Harvested'] as const).map(
            (tab) => (
              <button
                key={tab}
                type="button"
                className={`sys-tab${filter === tab ? ' active' : ''}`}
                onClick={() => setFilter(tab)}
              >
                {tab}
              </button>
            )
          )}
        </div>
        <select
          className="sys-select"
          aria-label="Sort blocks"
          value={sortBy}
          onChange={(e) =>
            setSortBy(e.target.value as 'default' | 'brix' | 'area' | 'status')
          }
        >
          <option value="default">Sort: Default</option>
          <option value="brix">Sort: Highest Brix</option>
          <option value="area">Sort: Largest area</option>
          <option value="status">Sort: Status</option>
        </select>
      </div>

      {adding ? (
        <form className="sys-form" onSubmit={handleSubmit}>
          <input
            className="sys-input"
            value={newCode}
            onChange={(e) => setNewCode(e.target.value)}
            placeholder="Block code"
            required
          />
          <input
            className="sys-input"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Parcel name"
          />
          <select
            className="sys-input"
            value={newVarietal}
            onChange={(e) =>
              setNewVarietal(e.target.value as VineyardBlock['varietal'])
            }
          >
            <option value="Pinot noir">Pinot noir</option>
            <option value="Chardonnay">Chardonnay</option>
            <option value="Riesling">Riesling</option>
          </select>
          <input
            className="sys-input"
            type="number"
            step="0.1"
            min="0.5"
            value={newArea}
            onChange={(e) => setNewArea(e.target.value)}
            placeholder="ha"
          />
          <input
            className="sys-input"
            type="number"
            step="0.1"
            min="12"
            max="32"
            value={newBrix}
            onChange={(e) => setNewBrix(e.target.value)}
            placeholder="Brix"
          />
          <button type="submit" className="sys-btn-amber">
            Save block
          </button>
        </form>
      ) : null}

      <div className="sys-scroll">
        <div className="sys-grid-2">
          {visible.map((b) => (
            <article key={b.id} className="sys-tile">
              <div className="sys-tile-top">
                <div>
                  <div className="sys-tile-title">
                    {b.code} · {b.name}
                  </div>
                  <div className="sys-tile-sub">
                    {b.varietal} · {b.areaHa} ha · {b.vines.toLocaleString()}{' '}
                    vines
                  </div>
                </div>
                <span className={STATUS_BADGE_CLASS[b.status]}>{b.status}</span>
              </div>

              <div className="sys-metrics-row">
                <div className="sys-metric">
                  <span className="sys-metric-lbl">Brix</span>
                  <span className="sys-brix-ctrl">
                    <button
                      type="button"
                      className="sys-mini-btn"
                      aria-label={`Decrease Brix for ${b.code}`}
                      onClick={() => onUpdateBrix(b.id, -0.1)}
                    >
                      −
                    </button>
                    <strong className="tnum">{b.brix.toFixed(1)}</strong>
                    <button
                      type="button"
                      className="sys-mini-btn"
                      aria-label={`Increase Brix for ${b.code}`}
                      onClick={() => onUpdateBrix(b.id, 0.1)}
                    >
                      +
                    </button>
                  </span>
                </div>
                <div className="sys-metric">
                  <span className="sys-metric-lbl">Grade A</span>
                  <strong className="tnum">{b.gradeA}%</strong>
                </div>
                <div className="sys-metric">
                  <span className="sys-metric-lbl">Canopy</span>
                  <strong className="tnum">{b.canopyPct}%</strong>
                </div>
                <div className="sys-metric">
                  <span className="sys-metric-lbl">Yield</span>
                  <strong className="tnum">
                    {b.pickedTonnes.toFixed(1)}/{b.tonnesEst}t
                  </strong>
                </div>
              </div>

              <div className="sys-tile-actions">
                <select
                  className="sys-select"
                  aria-label={`Assign crew to ${b.code}`}
                  value={b.crewId ?? ''}
                  onChange={(e) =>
                    onAssignCrew(b.id, e.target.value || null)
                  }
                >
                  <option value="">No crew</option>
                  {crews.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.lead})
                    </option>
                  ))}
                </select>

                <div className="sys-row-btns">
                  {b.onMap ? (
                    <button
                      type="button"
                      className="sys-btn-ghost"
                      onClick={() => onFocusMapBlock(b.id)}
                    >
                      Locate
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="sys-btn-ghost"
                      onClick={() => onDeleteBlock(b.id)}
                    >
                      Remove
                    </button>
                  )}
                  {b.status === 'Ready' || b.status === 'Ripening' ? (
                    <button
                      type="button"
                      className="sys-btn-amber-sm"
                      onClick={() => onUpdateStatus(b.id, 'Picking')}
                    >
                      Start pick
                    </button>
                  ) : b.status === 'Picking' ? (
                    <button
                      type="button"
                      className="sys-btn-amber-sm"
                      onClick={() => onUpdateStatus(b.id, 'Harvested')}
                    >
                      Complete
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="sys-btn-ghost"
                      onClick={() => onUpdateStatus(b.id, 'Ready')}
                    >
                      Reopen
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
        {visible.length === 0 ? (
          <div className="sys-empty">No vineyard blocks match your filter.</div>
        ) : null}
      </div>
    </section>
  );
}

/* ---------------- 2. HARVEST PANEL ---------------- */
interface HarvestPanelProps {
  blocks: VineyardBlock[];
  crews: Crew[];
  tonnes: number;
  pickedToday: number;
  pickers: number;
  gradeA: number;
  logs: HarvestLog[];
  onClose: () => void;
  onLogBin: (blockId: string, kg: number, gradePct: number) => void;
  onUndoLog: (logId: string) => void;
}

export function HarvestPanel({
  blocks,
  crews,
  tonnes,
  pickedToday,
  pickers,
  gradeA,
  logs,
  onClose,
  onLogBin,
  onUndoLog,
}: HarvestPanelProps) {
  const [selectedBlockId, setSelectedBlockId] = useState(
    blocks.find((b) => b.status === 'Picking')?.id ?? blocks[0]?.id ?? 'b07'
  );
  const [kgInput, setKgInput] = useState('250');
  const [gradeInput, setGradeInput] = useState('90');

  const activeRuns = blocks.filter(
    (b) => b.status === 'Picking' || b.status === 'Ready'
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const kg = Math.max(20, Math.min(5000, parseInt(kgInput, 10) || 250));
    const g = Math.max(60, Math.min(100, parseInt(gradeInput, 10) || 89));
    onLogBin(selectedBlockId, kg, g);
  };

  return (
    <section
      className="sys-panel sys-panel-narrow card"
      aria-label="Harvest Operations"
    >
      <div className="sys-head">
        <div>
          <h2 className="ttl">Harvest Operations</h2>
          <div className="sub">Live field glow active · Block 07 highlighted</div>
        </div>
        <button
          type="button"
          className="ibtn ibtn-sm"
          aria-label="Back to overview"
          onClick={onClose}
        >
          <CloseIcon />
        </button>
      </div>

      <div className="sys-kpi-strip">
        <div className="sys-kpi">
          <span>Season total</span>
          <strong className="tnum">{tonnes.toFixed(1)} t</strong>
        </div>
        <div className="sys-kpi">
          <span>Picked today</span>
          <strong className="tnum">{pickedToday.toLocaleString()} kg</strong>
        </div>
        <div className="sys-kpi">
          <span>Active pickers</span>
          <strong className="tnum">{pickers}</strong>
        </div>
        <div className="sys-kpi">
          <span>Grade A</span>
          <strong className="tnum">{gradeA}%</strong>
        </div>
      </div>

      <form className="sys-form sys-form-compact" onSubmit={handleSubmit}>
        <select
          className="sys-input"
          aria-label="Select block for weigh-in"
          value={selectedBlockId}
          onChange={(e) => setSelectedBlockId(e.target.value)}
        >
          {blocks.map((b) => (
            <option key={b.id} value={b.id}>
              {b.code} · {b.varietal}
            </option>
          ))}
        </select>
        <input
          className="sys-input"
          type="number"
          min="20"
          max="5000"
          value={kgInput}
          onChange={(e) => setKgInput(e.target.value)}
          placeholder="kg"
          aria-label="Bin weight in kilograms"
        />
        <input
          className="sys-input"
          type="number"
          min="60"
          max="100"
          value={gradeInput}
          onChange={(e) => setGradeInput(e.target.value)}
          placeholder="Grade %"
          aria-label="Grade A percentage"
        />
        <button type="submit" className="sys-btn-amber">
          Log bin
        </button>
      </form>

      <div className="sys-scroll">
        <div className="sys-sec-label">Active harvest runs</div>
        <div className="sys-stack">
          {activeRuns.map((b) => {
            const pct = Math.min(
              100,
              Math.round((b.pickedTonnes / Math.max(0.1, b.tonnesEst)) * 100)
            );
            const crew = crews.find((c) => c.id === b.crewId);
            return (
              <div key={b.id} className="sys-tile sys-tile-slim">
                <div className="sys-tile-top">
                  <div>
                    <div className="sys-tile-title">
                      {b.code} · {b.varietal}
                    </div>
                    <div className="sys-tile-sub">
                      {crew ? `${crew.name} (${crew.lead})` : 'Unassigned'} ·{' '}
                      {b.brix.toFixed(1)} Brix
                    </div>
                  </div>
                  <button
                    type="button"
                    className="sys-btn-amber-sm"
                    onClick={() => onLogBin(b.id, 250, b.gradeA)}
                  >
                    +250 kg
                  </button>
                </div>
                <div className="sys-prog-bar">
                  <div
                    className="sys-prog-fill"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="sys-prog-meta tnum">
                  <span>
                    {b.pickedTonnes.toFixed(2)} / {b.tonnesEst} t
                  </span>
                  <span>{pct}%</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="sys-sec-label" style={{ marginTop: 14 }}>
          Recent weigh-ins
        </div>
        <div className="sys-stack">
          {logs.slice(0, 6).map((l) => (
            <div key={l.id} className="sys-log-row">
              <span className="sys-log-block">{l.blockCode}</span>
              <span className="sys-log-crew">{l.crewName}</span>
              <span className="sys-log-kg tnum">+{l.kg} kg</span>
              <span className="sys-log-time tnum">{l.time}</span>
              <button
                type="button"
                className="sys-link-btn sys-link-muted"
                onClick={() => onUndoLog(l.id)}
              >
                Undo
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- 3. CREWS PANEL ---------------- */
interface CrewsPanelProps {
  crews: Crew[];
  blocks: VineyardBlock[];
  onClose: () => void;
  onUpdateMembers: (crewId: string, delta: number) => void;
  onUpdateStatus: (crewId: string, status: CrewStatus) => void;
  onAssignBlock: (crewId: string, blockId: string | null) => void;
  onAddCrew: (crew: Omit<Crew, 'id' | 'binsToday' | 'hoursToday'>) => void;
  onRemoveCrew: (crewId: string) => void;
}

export function CrewsPanel({
  crews,
  blocks,
  onClose,
  onUpdateMembers,
  onUpdateStatus,
  onAssignBlock,
  onAddCrew,
  onRemoveCrew,
}: CrewsPanelProps) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState(`Crew ${crews.length + 1}`);
  const [lead, setLead] = useState('');
  const [members, setMembers] = useState('4');
  const [blockId, setBlockId] = useState('b09');

  const activePickers = crews
    .filter((c) => c.status !== 'Off shift')
    .reduce((sum, c) => sum + c.members, 0);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const leadTrim = lead.trim() || 'Alex P.';
    const parts = leadTrim.split(/\s+/);
    const initials = parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');
    onAddCrew({
      name: name.trim() || `Crew ${crews.length + 1}`,
      lead: leadTrim,
      initials: initials || 'CR',
      members: Math.max(1, Math.min(12, parseInt(members, 10) || 4)),
      assignedBlockId: blockId || null,
      status: 'Standby',
    });
    setAdding(false);
    setLead('');
    setName(`Crew ${crews.length + 2}`);
  };

  return (
    <section className="sys-panel card" aria-label="Crews and Shift Dispatch">
      <div className="sys-head">
        <div>
          <h2 className="ttl">Crews &amp; Shift Dispatch</h2>
          <div className="sub tnum">
            {crews.length} crews · {activePickers} active pickers on shift
          </div>
        </div>
        <div className="sys-head-actions">
          <button
            type="button"
            className="sys-btn-amber"
            onClick={() => setAdding((p) => !p)}
          >
            <PlusIcon />
            <span>Add crew</span>
          </button>
          <button
            type="button"
            className="ibtn ibtn-sm"
            aria-label="Back to overview"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>
      </div>

      {adding ? (
        <form className="sys-form" onSubmit={handleAdd}>
          <input
            className="sys-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Crew name"
            required
          />
          <input
            className="sys-input"
            value={lead}
            onChange={(e) => setLead(e.target.value)}
            placeholder="Lead name (e.g. Omar R.)"
            required
          />
          <input
            className="sys-input"
            type="number"
            min="1"
            max="12"
            value={members}
            onChange={(e) => setMembers(e.target.value)}
            placeholder="Members"
          />
          <select
            className="sys-input"
            value={blockId}
            onChange={(e) => setBlockId(e.target.value)}
          >
            <option value="">Unassigned</option>
            {blocks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code}
              </option>
            ))}
          </select>
          <button type="submit" className="sys-btn-amber">
            Create crew
          </button>
        </form>
      ) : null}

      <div className="sys-scroll">
        <div className="sys-grid-2">
          {crews.map((c) => (
            <article key={c.id} className="sys-tile">
              <div className="sys-tile-top">
                <div className="sys-crew-id">
                  <span className="avatar msg-avatar" aria-hidden="true">
                    {c.initials}
                  </span>
                  <div>
                    <div className="sys-tile-title">{c.name}</div>
                    <div className="sys-tile-sub">Lead: {c.lead}</div>
                  </div>
                </div>
                <span className={CREW_STATUS_CLASS[c.status]}>{c.status}</span>
              </div>

              <div className="sys-metrics-row">
                <div className="sys-metric">
                  <span className="sys-metric-lbl">Pickers</span>
                  <span className="sys-brix-ctrl">
                    <button
                      type="button"
                      className="sys-mini-btn"
                      aria-label={`Remove picker from ${c.name}`}
                      onClick={() => onUpdateMembers(c.id, -1)}
                    >
                      −
                    </button>
                    <strong className="tnum">{c.members}</strong>
                    <button
                      type="button"
                      className="sys-mini-btn"
                      aria-label={`Add picker to ${c.name}`}
                      onClick={() => onUpdateMembers(c.id, 1)}
                    >
                      +
                    </button>
                  </span>
                </div>
                <div className="sys-metric">
                  <span className="sys-metric-lbl">Bins today</span>
                  <strong className="tnum">{c.binsToday}</strong>
                </div>
                <div className="sys-metric">
                  <span className="sys-metric-lbl">Hours</span>
                  <strong className="tnum">{c.hoursToday.toFixed(1)}h</strong>
                </div>
              </div>

              <div className="sys-tile-actions">
                <select
                  className="sys-select"
                  aria-label={`Block for ${c.name}`}
                  value={c.assignedBlockId ?? ''}
                  onChange={(e) =>
                    onAssignBlock(c.id, e.target.value || null)
                  }
                >
                  <option value="">Unassigned</option>
                  {blocks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.code} · {b.varietal}
                    </option>
                  ))}
                </select>
                <div className="sys-row-btns">
                  <select
                    className="sys-select"
                    aria-label={`Status for ${c.name}`}
                    value={c.status}
                    onChange={(e) =>
                      onUpdateStatus(c.id, e.target.value as CrewStatus)
                    }
                  >
                    <option value="Picking">Picking</option>
                    <option value="Moving">Moving</option>
                    <option value="Standby">Standby</option>
                    <option value="Off shift">Off shift</option>
                  </select>
                  {crews.length > 1 ? (
                    <button
                      type="button"
                      className="sys-link-btn sys-link-muted"
                      onClick={() => onRemoveCrew(c.id)}
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- 4. MESSAGES PANEL ---------------- */
interface MessagesPanelProps {
  messages: MessageItem[];
  onClose: () => void;
  onSendMessage: (text: string, channel: MessageChannel) => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onDeleteMessage: (id: string) => void;
}

export function MessagesPanel({
  messages,
  onClose,
  onSendMessage,
  onMarkRead,
  onMarkAllRead,
  onDeleteMessage,
}: MessagesPanelProps) {
  const [channelFilter, setChannelFilter] = useState<'All' | MessageChannel>(
    'All'
  );
  const [draft, setDraft] = useState('');
  const [sendChannel, setSendChannel] = useState<MessageChannel>('Crews');

  const filtered = messages.filter(
    (m) => channelFilter === 'All' || m.channel === channelFilter
  );

  const unreadCount = messages.filter((m) => m.unread).length;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendMessage(trimmed, sendChannel);
    setDraft('');
  };

  return (
    <section
      className="sys-panel sys-panel-narrow card"
      aria-label="Field Messages"
    >
      <div className="sys-head">
        <div>
          <h2 className="ttl">Field Messages</h2>
          <div className="sub">
            {unreadCount} unread · Synced with Sameer &amp; crews
          </div>
        </div>
        <div className="sys-head-actions">
          {unreadCount > 0 ? (
            <button
              type="button"
              className="sys-btn-ghost"
              onClick={onMarkAllRead}
            >
              Mark all read
            </button>
          ) : null}
          <button
            type="button"
            className="ibtn ibtn-sm"
            aria-label="Back to overview"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>
      </div>

      <div className="sys-tabs">
        {(['All', 'Crews', 'Lab / Brix', 'Alerts'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            className={`sys-tab${channelFilter === tab ? ' active' : ''}`}
            onClick={() => setChannelFilter(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="sys-scroll sys-msg-scroll">
        {filtered.map((m) => (
          <div
            key={m.id}
            className={`sys-msg-item${m.unread ? ' unread' : ''}`}
            onClick={() => onMarkRead(m.id)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onMarkRead(m.id);
            }}
          >
            <span className="avatar msg-avatar" aria-hidden="true">
              {m.initials}
            </span>
            <div className="sys-msg-content">
              <div className="sys-msg-top">
                <span className="msg-name">{m.name}</span>
                <span className="sys-msg-ch">{m.channel}</span>
                <span className="sys-msg-time">{m.time}</span>
              </div>
              <div className="sys-msg-body">{m.text}</div>
              <div className="sys-msg-actions">
                <button
                  type="button"
                  className="sys-link-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSendChannel(m.channel);
                    setDraft(`@${m.name} `);
                  }}
                >
                  Reply
                </button>
                <button
                  type="button"
                  className="sys-link-btn sys-link-muted"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteMessage(m.id);
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        ))}
        {filtered.length === 0 ? (
          <div className="sys-empty">No messages in this channel yet.</div>
        ) : null}
      </div>

      <form className="sys-composer" onSubmit={handleSend}>
        <select
          className="sys-select sys-comp-ch"
          aria-label="Message channel"
          value={sendChannel}
          onChange={(e) => setSendChannel(e.target.value as MessageChannel)}
        >
          <option value="Crews">Crews</option>
          <option value="Lab / Brix">Lab / Brix</option>
          <option value="Alerts">Alerts</option>
        </select>
        <input
          className="sys-input sys-comp-input"
          placeholder="Send update as Sameer..."
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit" className="sys-btn-amber" aria-label="Send message">
          <SendIcon />
          <span>Send</span>
        </button>
      </form>
    </section>
  );
}

/* ---------------- 5. ORDERS PANEL ---------------- */
interface OrdersPanelProps {
  orders: BarrelOrder[];
  monthlyTotal: number;
  initialMonth?: string;
  onClose: () => void;
  onAdvanceStatus: (orderId: string) => void;
  onCancelOrder: (orderId: string) => void;
  onAddOrder: (order: Omit<BarrelOrder, 'id' | 'status'>) => void;
}

export function OrdersPanel({
  orders,
  monthlyTotal,
  initialMonth = 'All',
  onClose,
  onAdvanceStatus,
  onCancelOrder,
  onAddOrder,
}: OrdersPanelProps) {
  const [monthFilter, setMonthFilter] = useState<string>(initialMonth);
  const [adding, setAdding] = useState(false);
  const [supplier, setSupplier] = useState('Tonnellerie Radoux');
  const [oak, setOak] = useState('French Allier');
  const [toast, setToast] = useState<BarrelOrder['toast']>('Medium');
  const [month, setMonth] = useState('Oct');
  const [cases, setCases] = useState('0.4');

  const uniqueMonths = ['All', ...Array.from(new Set(orders.map((o) => o.month)))];
  const visibleOrders = orders.filter(
    (o) => monthFilter === 'All' || o.month === monthFilter
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAddOrder({
      supplier: supplier.trim() || 'Tonnellerie Radoux',
      oak: oak.trim() || 'French Oak',
      toast,
      month,
      cases: Math.max(0.1, Math.min(2.5, parseFloat(cases) || 0.4)),
    });
    setAdding(false);
    setMonthFilter('All');
  };

  return (
    <section
      className="sys-panel card"
      aria-label="Barrel Orders and Cooperage"
    >
      <div className="sys-head">
        <div>
          <h2 className="ttl">Barrel Orders &amp; Cooperage</h2>
          <div className="sub tnum">
            {orders.length} purchase orders · {monthlyTotal.toFixed(1)}k cases
            scheduled next 12 mo
          </div>
        </div>
        <div className="sys-head-actions">
          <button
            type="button"
            className="sys-btn-amber"
            onClick={() => setAdding((p) => !p)}
          >
            <PlusIcon />
            <span>New order</span>
          </button>
          <button
            type="button"
            className="ibtn ibtn-sm"
            aria-label="Back to overview"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>
      </div>

      <div className="sys-tabs">
        {uniqueMonths.map((m) => (
          <button
            key={m}
            type="button"
            className={`sys-tab${monthFilter === m ? ' active' : ''}`}
            onClick={() => setMonthFilter(m)}
          >
            {m}
          </button>
        ))}
      </div>

      {adding ? (
        <form className="sys-form" onSubmit={handleSubmit}>
          <input
            className="sys-input"
            value={supplier}
            onChange={(e) => setSupplier(e.target.value)}
            placeholder="Supplier"
            required
          />
          <input
            className="sys-input"
            value={oak}
            onChange={(e) => setOak(e.target.value)}
            placeholder="Oak origin"
          />
          <select
            className="sys-input"
            value={toast}
            onChange={(e) => setToast(e.target.value as BarrelOrder['toast'])}
          >
            <option value="Light">Light toast</option>
            <option value="Medium">Medium toast</option>
            <option value="Medium+">Medium+ toast</option>
          </select>
          <select
            className="sys-input"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          >
            {BARREL_MONTHS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <input
            className="sys-input"
            type="number"
            step="0.1"
            min="0.1"
            max="2.5"
            value={cases}
            onChange={(e) => setCases(e.target.value)}
            placeholder="k cases"
          />
          <button type="submit" className="sys-btn-amber">
            Place order
          </button>
        </form>
      ) : null}

      <div className="sys-scroll">
        <div className="sys-table">
          <div className="sys-tr sys-th">
            <span>PO</span>
            <span>Supplier</span>
            <span>Oak &amp; Toast</span>
            <span>Month</span>
            <span>Volume</span>
            <span>Status</span>
            <span>Action</span>
          </div>
          {visibleOrders.map((o) => (
            <div key={o.id} className="sys-tr">
              <span className="tnum" style={{ fontWeight: 500 }}>
                {o.id}
              </span>
              <span>{o.supplier}</span>
              <span className="sys-muted">
                {o.oak} · {o.toast}
              </span>
              <span>{o.month}</span>
              <span className="tnum">{o.cases.toFixed(1)}k</span>
              <span>
                <span className={ORDER_STATUS_CLASS[o.status]}>{o.status}</span>
              </span>
              <span className="sys-row-btns">
                {o.status !== 'Delivered' ? (
                  <button
                    type="button"
                    className="sys-btn-ghost"
                    onClick={() => onAdvanceStatus(o.id)}
                  >
                    Advance
                  </button>
                ) : (
                  <span className="sys-muted" style={{ fontSize: 12 }}>
                    Done
                  </span>
                )}
                {o.status === 'Pending' ? (
                  <button
                    type="button"
                    className="sys-link-btn sys-link-muted"
                    onClick={() => onCancelOrder(o.id)}
                  >
                    Cancel
                  </button>
                ) : null}
              </span>
            </div>
          ))}
        </div>
        {visibleOrders.length === 0 ? (
          <div className="sys-empty">No orders found for {monthFilter}.</div>
        ) : null}
      </div>
    </section>
  );
}

/* ---------------- 6. EXPANDED HARVEST MODAL ---------------- */
interface AnalyticsModalProps {
  blocks: VineyardBlock[];
  tonnes: number;
  pickedToday: number;
  pickers: number;
  gradeA: number;
  onExportCsv: () => void;
  onClose: () => void;
}

export function AnalyticsModal({
  blocks,
  tonnes,
  pickedToday,
  pickers,
  gradeA,
  onExportCsv,
  onClose,
}: AnalyticsModalProps) {
  return (
    <div className="sys-backdrop" onClick={onClose}>
      <div
        className="sys-modal card"
        role="dialog"
        aria-label="Season Harvest Breakdown"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sys-head">
          <div>
            <h2 className="ttl">Season Harvest Analytics</h2>
            <div className="sub">Sameer Estate · Yield &amp; fruit quality</div>
          </div>
          <div className="sys-head-actions">
            <button
              type="button"
              className="sys-btn-amber"
              onClick={onExportCsv}
            >
              <DownloadIcon />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              className="ibtn ibtn-sm"
              aria-label="Close modal"
              onClick={onClose}
            >
              <CloseIcon />
            </button>
          </div>
        </div>

        <div className="sys-kpi-strip">
          <div className="sys-kpi">
            <span>Tonnes picked</span>
            <strong className="tnum">{tonnes.toFixed(1)} t</strong>
          </div>
          <div className="sys-kpi">
            <span>Picked today</span>
            <strong className="tnum">{pickedToday.toLocaleString()} kg</strong>
          </div>
          <div className="sys-kpi">
            <span>Pickers out</span>
            <strong className="tnum">{pickers}</strong>
          </div>
          <div className="sys-kpi">
            <span>Grade A fruit</span>
            <strong className="tnum">{gradeA}%</strong>
          </div>
        </div>

        <div className="sys-scroll">
          <div className="sys-stack">
            {blocks.map((b) => {
              const pct = Math.min(
                100,
                Math.round((b.pickedTonnes / Math.max(0.1, b.tonnesEst)) * 100)
              );
              return (
                <div key={b.id} className="sys-tile sys-tile-slim">
                  <div className="sys-tile-top">
                    <span className="sys-tile-title">
                      {b.code} · {b.name}{' '}
                      <span className="sys-muted">({b.varietal})</span>
                    </span>
                    <span className={STATUS_BADGE_CLASS[b.status]}>
                      {b.status}
                    </span>
                  </div>
                  <div className="sys-prog-bar">
                    <div
                      className="sys-prog-fill"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="sys-prog-meta tnum">
                    <span>
                      {b.brix.toFixed(1)} Brix · Grade A {b.gradeA}%
                    </span>
                    <span>
                      {b.pickedTonnes.toFixed(1)} / {b.tonnesEst} t ({pct}%)
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 7. WORK ORDERS MODAL ---------------- */
interface WorkOrdersModalProps {
  workOrders: WorkOrder[];
  activeId: string;
  blocks: VineyardBlock[];
  crews: Crew[];
  onSelect: (id: string) => void;
  onSetStep: (id: string, step: number) => void;
  onCreate: (wo: Omit<WorkOrder, 'id' | 'step'>) => void;
  onClose: () => void;
}

export function WorkOrdersModal({
  workOrders,
  activeId,
  blocks,
  crews,
  onSelect,
  onSetStep,
  onCreate,
  onClose,
}: WorkOrdersModalProps) {
  const [adding, setAdding] = useState(false);
  const [blockCode, setBlockCode] = useState(blocks[0]?.code ?? 'Block 07');
  const [task, setTask] = useState('Picking');
  const [crewId, setCrewId] = useState(crews[0]?.id ?? 'c3');
  const [notes, setNotes] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const crew = crews.find((c) => c.id === crewId) ?? crews[0];
    onCreate({
      blockCode,
      task: task.trim() || 'Inspection',
      crewName: crew?.name ?? 'Crew 3',
      leadName: crew?.lead ?? 'Theo B.',
      leadInitials: crew?.initials ?? 'TB',
      notes: notes.trim() || 'Assigned via Sameer operations panel.',
    });
    setAdding(false);
    setNotes('');
  };

  return (
    <div className="sys-backdrop" onClick={onClose}>
      <div
        className="sys-modal card"
        role="dialog"
        aria-label="Work Orders"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sys-head">
          <div>
            <h2 className="ttl">Work Orders</h2>
            <div className="sub">Select a featured order or update steps</div>
          </div>
          <div className="sys-head-actions">
            <button
              type="button"
              className="sys-btn-amber"
              onClick={() => setAdding((p) => !p)}
            >
              <PlusIcon />
              <span>New order</span>
            </button>
            <button
              type="button"
              className="ibtn ibtn-sm"
              aria-label="Close modal"
              onClick={onClose}
            >
              <CloseIcon />
            </button>
          </div>
        </div>

        {adding ? (
          <form className="sys-form" onSubmit={handleSubmit}>
            <select
              className="sys-input"
              value={blockCode}
              onChange={(e) => setBlockCode(e.target.value)}
            >
              {blocks.map((b) => (
                <option key={b.id} value={b.code}>
                  {b.code}
                </option>
              ))}
            </select>
            <input
              className="sys-input"
              value={task}
              onChange={(e) => setTask(e.target.value)}
              placeholder="Task (e.g. Picking)"
            />
            <select
              className="sys-input"
              value={crewId}
              onChange={(e) => setCrewId(e.target.value)}
            >
              {crews.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.lead})
                </option>
              ))}
            </select>
            <input
              className="sys-input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes"
            />
            <button type="submit" className="sys-btn-amber">
              Create
            </button>
          </form>
        ) : null}

        <div className="sys-scroll">
          <div className="sys-stack">
            {workOrders.map((wo) => {
              const isSelected = wo.id === activeId;
              return (
                <div
                  key={wo.id}
                  className={`sys-tile sys-tile-slim${isSelected ? ' selected' : ''}`}
                >
                  <div className="sys-tile-top">
                    <div>
                      <div className="sys-tile-title">
                        {wo.id} · {wo.blockCode} · {wo.task}
                      </div>
                      <div className="sys-tile-sub">
                        {wo.crewName} · Lead {wo.leadName} · {wo.notes}
                      </div>
                    </div>
                    <button
                      type="button"
                      className={
                        isSelected ? 'sys-btn-amber-sm' : 'sys-btn-ghost'
                      }
                      onClick={() => onSelect(wo.id)}
                    >
                      {isSelected ? 'Featured' : 'Feature'}
                    </button>
                  </div>
                  <div className="sys-step-row">
                    {[1, 2, 3, 4].map((stepNum) => (
                      <button
                        key={stepNum}
                        type="button"
                        className={`sys-step-btn${wo.step >= stepNum ? ' filled' : ''}`}
                        onClick={() => onSetStep(wo.id, stepNum)}
                      >
                        Step {stepNum}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
