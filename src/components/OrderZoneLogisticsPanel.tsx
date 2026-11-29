import React, { useMemo, useState } from 'react';
import {
  Bike,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  ExternalLink,
  Layers,
  MapPin,
  Navigation,
  Package,
  Printer,
  Route,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { Order, Rider } from '../types';
import { PAKISTAN_CITIES, formatPkr } from '../data/pakistanData';
import {
  DeliveryZoneGroup,
  groupOrdersByDeliveryZone,
  isActiveLogisticsOrder,
} from '../utils/deliveryZones';
import { ZoneDensityMapOverlay } from './ZoneDensityMapOverlay';

interface OrderZoneLogisticsPanelProps {
  orders: Order[];
  riders: Rider[];
  cityFilter: string;
  onCityFilterChange: (city: string) => void;
  onAssignRiderToOrder: (orderId: string, rider: Rider) => Promise<void>;
  onPrintOrderSlip?: (order: Order) => void;
  embedded?: boolean;
}

const STATUS_BADGE_STYLES: Record<string, string> = {
  placed: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  confirmed: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  preparing: 'bg-violet-500/15 text-violet-300 border-violet-500/35',
  picked_up: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35',
  on_the_way: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/35',
  delivered: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  cancelled: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
  rejected: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
};

export function OrderZoneLogisticsPanel({
  orders,
  riders,
  cityFilter,
  onCityFilterChange,
  onAssignRiderToOrder,
  onPrintOrderSlip,
  embedded = false,
}: OrderZoneLogisticsPanelProps) {
  const hasAnyActiveOrders = useMemo(
    () => orders.some(isActiveLogisticsOrder),
    [orders]
  );

  const [activeOnly, setActiveOnly] = useState<boolean>(hasAnyActiveOrders);
  const [zoneSearch, setZoneSearch] = useState<string>('');
  const [selectedRiderByZone, setSelectedRiderByZone] = useState<Record<string, string>>({});
  const [assigningZoneKey, setAssigningZoneKey] = useState<string | null>(null);
  const [assignedFeedbackByZone, setAssignedFeedbackByZone] = useState<Record<string, string>>({});
  const [collapsedZones, setCollapsedZones] = useState<Record<string, boolean>>({});
  const [selectedZoneKey, setSelectedZoneKey] = useState<string | null>(null);

  const cityScopedOrders = useMemo(() => {
    if (cityFilter === 'ALL') return orders;
    return orders.filter((o) => o.city.toLowerCase() === cityFilter.toLowerCase());
  }, [orders, cityFilter]);

  const allZoneGroups = useMemo(
    () => groupOrdersByDeliveryZone(cityScopedOrders, riders, { activeOnly }),
    [cityScopedOrders, riders, activeOnly]
  );

  const visibleZoneGroups = useMemo(() => {
    const q = zoneSearch.trim().toLowerCase();
    return allZoneGroups.filter((group) => {
      if (selectedZoneKey && group.zoneKey !== selectedZoneKey) return false;
      if (!q) return true;
      return (
        group.zoneName.toLowerCase().includes(q) ||
        group.city.toLowerCase().includes(q) ||
        group.orders.some(
          (o) =>
            o.orderCode.toLowerCase().includes(q) ||
            o.customerName.toLowerCase().includes(q) ||
            o.restaurantName.toLowerCase().includes(q) ||
            o.deliveryAddress.toLowerCase().includes(q) ||
            (o.riderName || '').toLowerCase().includes(q)
        )
      );
    });
  }, [allZoneGroups, zoneSearch, selectedZoneKey]);

  const summary = useMemo(() => {
    const totalZones = visibleZoneGroups.length;
    const totalOrders = visibleZoneGroups.reduce((s, z) => s + z.orders.length, 0);
    const totalUnassigned = visibleZoneGroups.reduce((s, z) => s + z.unassignedCount, 0);
    const totalKmSaved = Number(
      visibleZoneGroups.reduce((s, z) => s + z.kmSaved, 0).toFixed(1)
    );
    const totalOptimizedKm = Number(
      visibleZoneGroups.reduce((s, z) => s + z.optimizedRouteKm, 0).toFixed(1)
    );
    return {
      totalZones,
      totalOrders,
      totalUnassigned,
      totalKmSaved,
      totalOptimizedKm,
    };
  }, [visibleZoneGroups]);

  const toggleZoneCollapse = (zoneKey: string) => {
    setCollapsedZones((prev) => ({ ...prev, [zoneKey]: !prev[zoneKey] }));
  };

  const handleBatchAssignZone = async (zone: DeliveryZoneGroup) => {
    const chosenId =
      selectedRiderByZone[zone.zoneKey] || zone.recommendedRiders[0]?.id || riders[0]?.id;
    const rider = riders.find((r) => r.id === chosenId);
    if (!rider) return;

    const targetOrders =
      zone.unassignedOrders.length > 0
        ? zone.unassignedOrders
        : zone.orders.filter(isActiveLogisticsOrder);

    if (targetOrders.length === 0) return;

    setAssigningZoneKey(zone.zoneKey);
    try {
      for (const order of targetOrders) {
        await onAssignRiderToOrder(order.id, rider);
      }
      setAssignedFeedbackByZone((prev) => ({
        ...prev,
        [zone.zoneKey]: `Dispatched ${targetOrders.length} ${
          targetOrders.length === 1 ? 'order' : 'orders'
        } in ${zone.zoneName} to ${rider.name}`,
      }));
      window.setTimeout(() => {
        setAssignedFeedbackByZone((prev) => {
          const next = { ...prev };
          delete next[zone.zoneKey];
          return next;
        });
      }, 4000);
    } finally {
      setAssigningZoneKey(null);
    }
  };

  const zoneSourceLabel = (source: DeliveryZoneGroup['zoneSource']) => {
    if (source === 'landmark') return 'Neighborhood Match';
    if (source === 'address') return 'Address Area';
    return 'GPS Sector';
  };

  return (
    <div className="space-y-5">
      {/* Header Banner (shown in standalone section mode) */}
      {!embedded && (
        <div className="bg-[#0E0E14] border border-amber-500/30 rounded-2xl p-5 sm:p-6 shadow-xl flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-yellow-400 inline-flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5" />
              Automated Logistics &amp; Route Optimizer
            </p>
            <h2 className="text-lg sm:text-xl font-display font-extrabold text-white">
              Neighborhood &amp; Delivery Zone Grouping
            </h2>
            <p className="text-xs font-medium text-zinc-400 leading-relaxed">
              Orders are automatically clustered by local neighborhood, road, or GPS sector and
              sequenced into shortest nearest-neighbor drop-off routes so one rider can complete
              multiple nearby deliveries with less fuel and faster ETAs.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3.5 py-2">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>Auto-sequenced via Nearest-Neighbor TSP</span>
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 bg-[#0E0E14] border border-zinc-800 rounded-2xl space-y-1 shadow-lg">
          <div className="flex items-center justify-between text-xs font-bold text-zinc-400">
            <span>Delivery Zones</span>
            <Layers className="w-4 h-4 text-yellow-400" />
          </div>
          <p className="text-2xl font-extrabold font-mono-tabular text-white">
            {summary.totalZones}
          </p>
          <p className="text-[11px] font-semibold text-zinc-500">
            {activeOnly ? 'Active neighborhoods' : 'All clustered areas'}
          </p>
        </div>

        <div className="p-4 bg-[#0E0E14] border border-zinc-800 rounded-2xl space-y-1 shadow-lg">
          <div className="flex items-center justify-between text-xs font-bold text-zinc-400">
            <span>Grouped Orders</span>
            <Package className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-extrabold font-mono-tabular text-white">
            {summary.totalOrders}
          </p>
          <p className="text-[11px] font-semibold text-zinc-500">
            {summary.totalOptimizedKm.toFixed(1)} km total batched routes
          </p>
        </div>

        <div
          className={`p-4 bg-[#0E0E14] border rounded-2xl space-y-1 shadow-lg ${
            summary.totalUnassigned > 0 ? 'border-amber-500/45' : 'border-zinc-800'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold text-zinc-400">
            <span>Unassigned Stops</span>
            <Bike
              className={`w-4 h-4 ${
                summary.totalUnassigned > 0 ? 'text-yellow-400' : 'text-emerald-400'
              }`}
            />
          </div>
          <p
            className={`text-2xl font-extrabold font-mono-tabular ${
              summary.totalUnassigned > 0 ? 'text-yellow-400' : 'text-emerald-400'
            }`}
          >
            {summary.totalUnassigned}
          </p>
          <p className="text-[11px] font-semibold text-zinc-500">
            {summary.totalUnassigned > 0
              ? 'Ready for 1-click zone dispatch'
              : 'All active stops have riders'}
          </p>
        </div>

        <div className="p-4 bg-[#0E0E14] border border-emerald-500/35 rounded-2xl space-y-1 shadow-lg">
          <div className="flex items-center justify-between text-xs font-bold text-zinc-400">
            <span>Est. Route Savings</span>
            <Route className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-extrabold font-mono-tabular text-emerald-400">
            {summary.totalKmSaved.toFixed(1)} km
          </p>
          <p className="text-[11px] font-semibold text-zinc-500">
            Saved vs. separate single trips
          </p>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="bg-[#0E0E14] border border-zinc-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveOnly(true)}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors ${
              activeOnly
                ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 shadow-sm'
                : 'bg-zinc-900 border border-zinc-700 text-zinc-300 hover:border-amber-400'
            }`}
          >
            Active Deliveries Only
          </button>
          <button
            type="button"
            onClick={() => setActiveOnly(false)}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-colors ${
              !activeOnly
                ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 shadow-sm'
                : 'bg-zinc-900 border border-zinc-700 text-zinc-300 hover:border-amber-400'
            }`}
          >
            All Orders ({cityScopedOrders.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-yellow-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={zoneSearch}
              onChange={(e) => setZoneSearch(e.target.value)}
              placeholder="Search zone, road, order, customer..."
              className="pl-8 pr-3 py-2 text-xs font-semibold rounded-xl border border-zinc-700 bg-zinc-900 text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400 w-56"
            />
          </div>

          <select
            value={cityFilter}
            onChange={(e) => {
              setSelectedZoneKey(null);
              onCityFilterChange(e.target.value);
            }}
            className="px-3.5 py-2 text-xs font-bold rounded-xl border border-zinc-700 bg-zinc-900 text-white focus:outline-none focus:border-amber-400"
          >
            <option value="ALL">All Cities</option>
            {PAKISTAN_CITIES.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Interactive Color-Coded Neighborhood Zone Density Map Overlay */}
      <ZoneDensityMapOverlay
        orders={cityScopedOrders}
        riders={riders}
        cityFilter={cityFilter}
        zoneGroups={allZoneGroups}
        selectedZoneKey={selectedZoneKey}
        onSelectZoneKey={setSelectedZoneKey}
        onAssignRiderToOrder={onAssignRiderToOrder}
        activeOnly={activeOnly}
        onActiveOnlyChange={setActiveOnly}
        compactHeader={embedded}
      />

      {selectedZoneKey && (
        <div className="px-4 py-2.5 rounded-xl bg-amber-500/12 border border-amber-400/40 flex flex-wrap items-center justify-between gap-2 text-xs no-print">
          <span className="font-bold text-yellow-200">
            Focused on zone:{' '}
            <strong className="text-white">
              {allZoneGroups.find((z) => z.zoneKey === selectedZoneKey)?.zoneName || 'Selected Zone'}
            </strong>
          </span>
          <button
            type="button"
            onClick={() => setSelectedZoneKey(null)}
            className="px-3 py-1 rounded-lg bg-zinc-900 border border-amber-400/40 text-yellow-300 font-extrabold hover:bg-amber-500/15"
          >
            Show All {allZoneGroups.length} Zones
          </button>
        </div>
      )}

      {/* Zone Cards */}
      {visibleZoneGroups.length === 0 ? (
        <div className="bg-[#0E0E14] border border-zinc-800 rounded-2xl p-10 text-center space-y-3">
          <MapPin className="w-8 h-8 text-amber-400 mx-auto opacity-80" />
          <p className="text-sm font-extrabold text-white">
            No {activeOnly ? 'active ' : ''}orders found for the selected zone filter.
          </p>
          {activeOnly && cityScopedOrders.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveOnly(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-900 border border-amber-500/40 text-yellow-300 text-xs font-extrabold hover:bg-amber-500/15"
            >
              Show All {cityScopedOrders.length} Orders by Zone
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {visibleZoneGroups.map((zone) => {
            const isCollapsed = Boolean(collapsedZones[zone.zoneKey]);
            const chosenRiderId =
              selectedRiderByZone[zone.zoneKey] ||
              zone.recommendedRiders[0]?.id ||
              riders[0]?.id ||
              '';
            const batchTargetCount =
              zone.unassignedCount > 0 ? zone.unassignedCount : zone.activeCount;
            const feedbackMsg = assignedFeedbackByZone[zone.zoneKey];

            return (
              <div
                key={zone.zoneKey}
                className={`bg-[#0E0E14] border rounded-2xl overflow-hidden shadow-xl transition-colors ${
                  zone.unassignedCount > 0 ? 'border-amber-500/45' : 'border-zinc-800'
                }`}
              >
                {/* Zone Card Header */}
                <div className="p-4 sm:p-5 border-b border-zinc-800/90 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-2 text-base font-extrabold text-white">
                          <span
                            className="w-3 h-3 rounded-full shrink-0 ring-2 ring-zinc-950"
                            style={{ backgroundColor: zone.zoneColor }}
                          />
                          <MapPin className="w-4 h-4 text-yellow-400 shrink-0" />
                          {zone.zoneName}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-700 text-[11px] font-bold text-zinc-300">
                          {zone.city}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-zinc-900/80 border border-zinc-800 text-[10px] font-bold text-zinc-400">
                          {zoneSourceLabel(zone.zoneSource)}
                        </span>
                        {zone.unassignedCount > 0 && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/45 text-[11px] font-extrabold text-yellow-300">
                            {zone.unassignedCount} Unassigned
                          </span>
                        )}
                      </div>

                      {/* Route Metrics Line */}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-zinc-400">
                        <span className="inline-flex items-center gap-1 text-zinc-200 font-bold">
                          <Package className="w-3.5 h-3.5 text-amber-400" />
                          {zone.orders.length} {zone.orders.length === 1 ? 'stop' : 'stops'}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono-tabular text-yellow-300 font-bold">
                          <Route className="w-3.5 h-3.5" />
                          {zone.optimizedRouteKm.toFixed(1)} km route
                        </span>
                        {zone.kmSaved > 0 && (
                          <span className="inline-flex items-center gap-1 font-mono-tabular text-emerald-400 font-bold">
                            -{zone.kmSaved.toFixed(1)} km saved
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 font-mono-tabular">
                          <Clock className="w-3.5 h-3.5 text-sky-400" />~{zone.estimatedRouteMin} min
                        </span>
                        <span className="font-mono-tabular text-zinc-300">
                          Total: {formatPkr(zone.totalValuePkr)}
                          {zone.codValuePkr > 0 ? ` (COD ${formatPkr(zone.codValuePkr)})` : ''}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleZoneCollapse(zone.zoneKey)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-bold text-zinc-300 hover:border-amber-400 hover:text-yellow-300 no-print"
                    >
                      {isCollapsed ? (
                        <>
                          Expand Stops
                          <ChevronDown className="w-3.5 h-3.5" />
                        </>
                      ) : (
                        <>
                          Hide Stops
                          <ChevronUp className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>

                  {/* Batch Dispatch & Route Navigation Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1 no-print">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={chosenRiderId}
                        onChange={(e) =>
                          setSelectedRiderByZone((prev) => ({
                            ...prev,
                            [zone.zoneKey]: e.target.value,
                          }))
                        }
                        className="px-3 py-2 text-xs font-bold rounded-xl border border-zinc-700 bg-zinc-900 text-white max-w-[240px] focus:outline-none focus:border-amber-400"
                      >
                        {zone.recommendedRiders.length === 0 && (
                          <option value="">No riders registered</option>
                        )}
                        {zone.recommendedRiders.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name} · {r.city} ({r.status === 'available' ? 'Available' : r.status})
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        disabled={
                          batchTargetCount === 0 ||
                          !chosenRiderId ||
                          assigningZoneKey === zone.zoneKey
                        }
                        onClick={() => handleBatchAssignZone(zone)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-xs font-extrabold hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed transition-all shadow-sm"
                      >
                        <Users className="w-3.5 h-3.5 stroke-[2.5]" />
                        {assigningZoneKey === zone.zoneKey
                          ? 'Dispatching Zone...'
                          : zone.unassignedCount > 0
                            ? `Batch Assign ${zone.unassignedCount} Unassigned`
                            : batchTargetCount > 0
                              ? `Assign All ${batchTargetCount} Active in Zone`
                              : 'All Orders Delivered'}
                      </button>
                    </div>

                    <a
                      href={zone.googleMapsRouteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 border border-emerald-500/40 text-emerald-300 text-xs font-extrabold hover:bg-emerald-500/15 transition-colors"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      Open Multi-Stop Google Maps Route
                      <ExternalLink className="w-3 h-3 opacity-80" />
                    </a>
                  </div>

                  {feedbackMsg && (
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/35 rounded-xl px-3 py-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{feedbackMsg}</span>
                    </div>
                  )}
                </div>

                {/* Sequenced Stop List */}
                {!isCollapsed && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-zinc-900/70 border-b border-zinc-800 text-[10px] uppercase tracking-wider text-zinc-400">
                          <th className="py-2.5 px-4 font-extrabold">Route Stop</th>
                          <th className="py-2.5 px-4 font-extrabold">Order &amp; Store</th>
                          <th className="py-2.5 px-4 font-extrabold">Customer &amp; Drop Address</th>
                          <th className="py-2.5 px-4 font-extrabold text-right">Leg / Cumul.</th>
                          <th className="py-2.5 px-4 font-extrabold">Assigned Rider</th>
                          <th className="py-2.5 px-4 font-extrabold text-right">Bill</th>
                          <th className="py-2.5 px-4 font-extrabold">Status</th>
                          {onPrintOrderSlip && (
                            <th className="py-2.5 px-4 font-extrabold text-right no-print">Slip</th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-800/70">
                        {zone.orderedStops.map((stop) => {
                          const ord = stop.order;
                          const badgeClass =
                            STATUS_BADGE_STYLES[ord.status] ||
                            'bg-zinc-800 text-zinc-300 border-zinc-700';

                          return (
                            <tr
                              key={ord.id}
                              className="hover:bg-zinc-900/40 transition-colors align-middle"
                            >
                              <td className="py-3 px-4 whitespace-nowrap">
                                <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-400/40 text-yellow-300 font-mono-tabular font-extrabold text-xs">
                                  #{stop.stopIndex}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-mono-tabular font-extrabold text-yellow-400">
                                  {ord.orderCode}
                                </div>
                                <div className="text-[11px] font-bold text-white">
                                  {ord.restaurantName}
                                </div>
                              </td>
                              <td className="py-3 px-4 max-w-[260px]">
                                <div className="font-bold text-zinc-200">{ord.customerName}</div>
                                <div className="text-[11px] text-zinc-400 truncate" title={ord.deliveryAddress}>
                                  {ord.deliveryAddress}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap font-mono-tabular">
                                <div className="font-extrabold text-emerald-300">
                                  +{stop.legDistanceKm.toFixed(1)} km
                                </div>
                                <div className="text-[10px] text-zinc-500">
                                  {stop.cumulativeDistanceKm.toFixed(1)} km total
                                </div>
                              </td>
                              <td className="py-3 px-4">
                                <select
                                  value={ord.riderId || ''}
                                  onChange={(e) => {
                                    const chosen = riders.find((r) => r.id === e.target.value);
                                    if (chosen) {
                                      void onAssignRiderToOrder(ord.id, chosen);
                                    }
                                  }}
                                  className="px-2.5 py-1.5 text-xs font-bold rounded-lg border border-zinc-700 bg-zinc-900 text-white max-w-[175px] focus:outline-none focus:border-amber-400"
                                >
                                  <option value="">Unassigned</option>
                                  {riders.map((r) => (
                                    <option key={r.id} value={r.id}>
                                      {r.name} ({r.city})
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="py-3 px-4 text-right whitespace-nowrap font-mono-tabular">
                                <div className="font-extrabold text-white">
                                  {formatPkr(ord.totalPkr)}
                                </div>
                                <div className="text-[10px] text-zinc-500">{ord.paymentMethod}</div>
                              </td>
                              <td className="py-3 px-4 whitespace-nowrap">
                                <span
                                  className={`inline-flex px-2 py-0.5 rounded-md border text-[10px] font-extrabold uppercase tracking-wider ${badgeClass}`}
                                >
                                  {ord.status.replace(/_/g, ' ')}
                                </span>
                              </td>
                              {onPrintOrderSlip && (
                                <td className="py-3 px-4 text-right whitespace-nowrap no-print">
                                  <button
                                    type="button"
                                    onClick={() => onPrintOrderSlip(ord)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-[11px] font-bold text-zinc-200 hover:border-amber-400 hover:text-yellow-300"
                                  >
                                    <Printer className="w-3 h-3" />
                                    Slip
                                  </button>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
