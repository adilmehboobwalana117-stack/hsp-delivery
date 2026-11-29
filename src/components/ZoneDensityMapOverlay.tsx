import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  Circle,
  Map as GoogleMap,
  Polyline,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  Bike,
  Compass,
  Crosshair,
  Eye,
  EyeOff,
  Layers,
  MapPin,
  Navigation,
  Route,
  Store,
  X,
} from 'lucide-react';
import { LatLng, Order, Rider } from '../types';
import { PAKISTAN_CITIES, formatPkr } from '../data/pakistanData';
import {
  DeliveryZoneGroup,
  ZoneStop,
  groupOrdersByDeliveryZone,
  isActiveLogisticsOrder,
} from '../utils/deliveryZones';

const USAGE_ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

interface ZoneDensityMapOverlayProps {
  orders: Order[];
  riders: Rider[];
  cityFilter: string;
  zoneGroups?: DeliveryZoneGroup[];
  selectedZoneKey?: string | null;
  onSelectZoneKey?: (zoneKey: string | null) => void;
  onAssignRiderToOrder: (orderId: string, rider: Rider) => Promise<void>;
  activeOnly?: boolean;
  onActiveOnlyChange?: (val: boolean) => void;
  compactHeader?: boolean;
}

function isValidLatLng(lat?: number, lng?: number): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) > 0.001 &&
    Math.abs(lng) > 0.001
  );
}

interface ViewportControllerProps {
  points: LatLng[];
  fallbackCenter: LatLng;
  fitNonce: number;
}

function ZoneMapViewportController({
  points,
  fallbackCenter,
  fitNonce,
}: ViewportControllerProps) {
  const map = useMap();
  const lastKeyRef = useRef<string>('');

  useEffect(() => {
    if (!map) return;

    const signature = `${fitNonce}:${points.length}:${fallbackCenter.lat.toFixed(3)},${fallbackCenter.lng.toFixed(3)}:${points
      .slice(0, 6)
      .map((p) => `${p.lat.toFixed(3)},${p.lng.toFixed(3)}`)
      .join('|')}`;

    if (signature === lastKeyRef.current) return;
    lastKeyRef.current = signature;

    if (points.length === 0) {
      map.panTo(fallbackCenter);
      map.setZoom(13);
      return;
    }

    if (points.length === 1) {
      map.panTo(points[0]);
      map.setZoom(14);
      return;
    }

    type GoogleMapsGlobal = {
      LatLngBounds?: new () => { extend: (pt: LatLng) => void };
      event?: {
        addListenerOnce: (instance: unknown, eventName: string, cb: () => void) => unknown;
        removeListener: (listener: unknown) => void;
      };
    };
    const gMaps = (window as unknown as { google?: { maps?: GoogleMapsGlobal } }).google?.maps;

    if (gMaps?.LatLngBounds) {
      const bounds = new gMaps.LatLngBounds();
      points.forEach((pt) => bounds.extend(pt));
      map.fitBounds(bounds as never, 56);
      if (gMaps.event) {
        const eventApi = gMaps.event;
        const listener = eventApi.addListenerOnce(map, 'idle', () => {
          const currentZoom = map.getZoom();
          if (typeof currentZoom === 'number' && currentZoom > 15) {
            map.setZoom(15);
          }
        });
        return () => {
          eventApi.removeListener(listener);
        };
      }
    }
  }, [map, points, fallbackCenter, fitNonce]);

  return null;
}

export function ZoneDensityMapOverlay({
  orders,
  riders,
  cityFilter,
  zoneGroups: externalZoneGroups,
  selectedZoneKey: controlledSelectedZoneKey,
  onSelectZoneKey,
  onAssignRiderToOrder,
  activeOnly: controlledActiveOnly,
  onActiveOnlyChange,
  compactHeader = false,
}: ZoneDensityMapOverlayProps) {
  const hasAnyActive = useMemo(() => orders.some(isActiveLogisticsOrder), [orders]);
  const [internalActiveOnly, setInternalActiveOnly] = useState<boolean>(hasAnyActive);
  const [internalSelectedZoneKey, setInternalSelectedZoneKey] = useState<string | null>(null);
  const [showDensityCircles, setShowDensityCircles] = useState<boolean>(true);
  const [showRouteLines, setShowRouteLines] = useState<boolean>(true);
  const [showZoneLabels, setShowZoneLabels] = useState<boolean>(true);
  const [fitNonce, setFitNonce] = useState<number>(0);
  const [inspectedPin, setInspectedPin] = useState<{
    stop: ZoneStop;
    zone: DeliveryZoneGroup;
  } | null>(null);

  const activeOnly =
    controlledActiveOnly !== undefined ? controlledActiveOnly : internalActiveOnly;
  const setActiveOnly = (next: boolean) => {
    if (onActiveOnlyChange) onActiveOnlyChange(next);
    else setInternalActiveOnly(next);
  };

  const selectedZoneKey =
    controlledSelectedZoneKey !== undefined
      ? controlledSelectedZoneKey
      : internalSelectedZoneKey;
  const setSelectedZoneKey = (next: string | null) => {
    if (onSelectZoneKey) onSelectZoneKey(next);
    else setInternalSelectedZoneKey(next);
    setFitNonce((n) => n + 1);
  };

  const cityConfig = useMemo(() => {
    if (cityFilter !== 'ALL') {
      return (
        PAKISTAN_CITIES.find((c) => c.name.toLowerCase() === cityFilter.toLowerCase()) ||
        PAKISTAN_CITIES[0]
      );
    }
    return PAKISTAN_CITIES[0];
  }, [cityFilter]);

  const computedZoneGroups = useMemo(() => {
    if (externalZoneGroups) return externalZoneGroups;
    const scoped =
      cityFilter === 'ALL'
        ? orders
        : orders.filter((o) => o.city.toLowerCase() === cityFilter.toLowerCase());
    return groupOrdersByDeliveryZone(scoped, riders, { activeOnly });
  }, [externalZoneGroups, orders, riders, cityFilter, activeOnly]);

  const displayedZones = useMemo(() => {
    if (!selectedZoneKey) return computedZoneGroups;
    const match = computedZoneGroups.filter((z) => z.zoneKey === selectedZoneKey);
    return match.length > 0 ? match : computedZoneGroups;
  }, [computedZoneGroups, selectedZoneKey]);

  const maxOrdersInZone = useMemo(
    () => Math.max(1, ...computedZoneGroups.map((z) => z.orders.length)),
    [computedZoneGroups]
  );

  const totalDisplayedOrders = useMemo(
    () => displayedZones.reduce((sum, z) => sum + z.orders.length, 0),
    [displayedZones]
  );

  const totalDisplayedUnassigned = useMemo(
    () => displayedZones.reduce((sum, z) => sum + z.unassignedCount, 0),
    [displayedZones]
  );

  // Resolve coordinates for every stop with tiny deterministic jitter if two orders share exact lat/lng
  const zoneVisualData = useMemo(() => {
    const coordUsage: Record<string, number> = {};

    return displayedZones.map((zone) => {
      const cityFallback =
        PAKISTAN_CITIES.find((c) => c.name.toLowerCase() === zone.city.toLowerCase())?.center ||
        cityConfig.center;

      const stopsWithCoords = zone.orderedStops.map((stop) => {
        const baseLat = isValidLatLng(stop.order.deliveryLat, stop.order.deliveryLng)
          ? stop.order.deliveryLat
          : cityFallback.lat;
        const baseLng = isValidLatLng(stop.order.deliveryLat, stop.order.deliveryLng)
          ? stop.order.deliveryLng
          : cityFallback.lng;

        const key = `${baseLat.toFixed(4)},${baseLng.toFixed(4)}`;
        const count = coordUsage[key] || 0;
        coordUsage[key] = count + 1;

        // Small spiral offset (~40m) only when multiple orders share the exact same pin
        const angle = count * 1.4;
        const offset = count === 0 ? 0 : 0.00042 * Math.ceil(count / 2);
        const position: LatLng = {
          lat: baseLat + Math.cos(angle) * offset,
          lng: baseLng + Math.sin(angle) * offset,
        };

        return {
          stop,
          position,
        };
      });

      const densityRatio = zone.orders.length / maxOrdersInZone;
      const fillOpacity =
        selectedZoneKey === zone.zoneKey
          ? 0.36
          : Number((0.15 + densityRatio * 0.2).toFixed(2));

      return {
        zone,
        stopsWithCoords,
        routePath: stopsWithCoords.map((s) => s.position),
        fillOpacity,
      };
    });
  }, [displayedZones, maxOrdersInZone, selectedZoneKey, cityConfig.center]);

  const viewportPoints = useMemo(() => {
    const pts: LatLng[] = [];
    zoneVisualData.forEach((item) => {
      item.stopsWithCoords.forEach((s) => pts.push(s.position));
    });
    return pts;
  }, [zoneVisualData]);

  const liveInspectedOrder = useMemo(() => {
    if (!inspectedPin) return null;
    const latest = orders.find((o) => o.id === inspectedPin.stop.order.id);
    if (!latest) return null;
    return {
      ...inspectedPin,
      order: latest,
    };
  }, [inspectedPin, orders]);

  return (
    <div className="bg-[#0E0E14] border border-amber-500/30 rounded-2xl overflow-hidden shadow-xl">
      {/* Header & Overlay Toggles */}
      <div className="p-4 sm:p-5 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-yellow-400 inline-flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5" />
            Live Dispatch Density Overlay
          </p>
          <h3 className={`${compactHeader ? 'text-sm sm:text-base' : 'text-base sm:text-lg'} font-display font-extrabold text-white`}>
            Neighborhood Zone Order Density Map
            <span className="ml-2 text-xs font-mono-tabular font-bold text-zinc-400">
              ({totalDisplayedOrders} {totalDisplayedOrders === 1 ? 'order' : 'orders'} ·{' '}
              {displayedZones.length} {displayedZones.length === 1 ? 'zone' : 'zones'})
            </span>
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 no-print">
          {!externalZoneGroups && (
            <div className="inline-flex items-center rounded-xl bg-zinc-900 border border-zinc-700 p-0.5 mr-1">
              <button
                type="button"
                onClick={() => setActiveOnly(true)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-colors ${
                  activeOnly
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                Active
              </button>
              <button
                type="button"
                onClick={() => setActiveOnly(false)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-colors ${
                  !activeOnly
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                All
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowDensityCircles((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
              showDensityCircles
                ? 'bg-amber-500/15 border-amber-400/50 text-yellow-300'
                : 'bg-zinc-900 border-zinc-700 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Layers className="w-3 h-3" />
            Density Zones
          </button>

          <button
            type="button"
            onClick={() => setShowRouteLines((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
              showRouteLines
                ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                : 'bg-zinc-900 border-zinc-700 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Route className="w-3 h-3" />
            Route Paths
          </button>

          <button
            type="button"
            onClick={() => setShowZoneLabels((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
              showZoneLabels
                ? 'bg-sky-500/15 border-sky-400/50 text-sky-300'
                : 'bg-zinc-900 border-zinc-700 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {showZoneLabels ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            Zone Labels
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedZoneKey(null);
              setInspectedPin(null);
              setFitNonce((n) => n + 1);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-zinc-900 border border-zinc-700 text-zinc-200 hover:border-amber-400 hover:text-yellow-300 transition-colors"
            title="Reset map zoom to show all delivery zones"
          >
            <Crosshair className="w-3 h-3" />
            Fit All
          </button>
        </div>
      </div>

      {/* Main Split: Interactive Google Map + Neighborhood Zone Density Legend */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Map Canvas */}
        <div className="lg:col-span-8 relative h-[380px] sm:h-[430px] w-full bg-zinc-950 border-b lg:border-b-0 lg:border-r border-zinc-800">
          <GoogleMap
            id="ops-zone-density-map"
            mapId="DEMO_MAP_ID"
            defaultCenter={cityConfig.center}
            defaultZoom={13}
            gestureHandling="greedy"
            disableDefaultUI
            zoomControl
            internalUsageAttributionIds={USAGE_ATTRIBUTION_IDS}
            style={{ width: '100%', height: '100%' }}
            onClick={() => setInspectedPin(null)}
          >
            <ZoneMapViewportController
              points={viewportPoints}
              fallbackCenter={cityConfig.center}
              fitNonce={fitNonce}
            />

            {/* Color-Coded Neighborhood Density Circles */}
            {showDensityCircles &&
              zoneVisualData.map(({ zone, fillOpacity }) => (
                <Circle
                  key={`circle-${zone.zoneKey}`}
                  center={{ lat: zone.centroidLat, lng: zone.centroidLng }}
                  radius={zone.radiusMeters}
                  strokeColor={zone.zoneColor}
                  strokeOpacity={selectedZoneKey === zone.zoneKey ? 0.95 : 0.72}
                  strokeWeight={selectedZoneKey === zone.zoneKey ? 3 : 2}
                  fillColor={zone.zoneColor}
                  fillOpacity={fillOpacity}
                  clickable
                  onClick={() =>
                    setSelectedZoneKey(
                      selectedZoneKey === zone.zoneKey ? null : zone.zoneKey
                    )
                  }
                />
              ))}

            {/* Color-Coded Nearest-Neighbor Sequenced Route Lines per Zone */}
            {showRouteLines &&
              zoneVisualData.map(({ zone, routePath }) =>
                routePath.length >= 2 ? (
                  <Polyline
                    key={`route-${zone.zoneKey}`}
                    path={routePath}
                    strokeColor={zone.zoneColor}
                    strokeOpacity={0.9}
                    strokeWeight={3.5}
                    geodesic
                  />
                ) : null
              )}

            {/* Neighborhood Zone Centroid Density Labels */}
            {showZoneLabels &&
              zoneVisualData.map(({ zone }) => (
                <AdvancedMarker
                  key={`zone-label-${zone.zoneKey}`}
                  position={{ lat: zone.centroidLat, lng: zone.centroidLng }}
                  title={`${zone.zoneName} (${zone.orders.length} orders)`}
                  onClick={() =>
                    setSelectedZoneKey(
                      selectedZoneKey === zone.zoneKey ? null : zone.zoneKey
                    )
                  }
                  zIndex={10}
                >
                  <div
                    className="px-2 py-1 rounded-lg bg-zinc-950/92 backdrop-blur-sm shadow-lg border text-[10px] font-extrabold text-white flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-transform hover:scale-105"
                    style={{ borderColor: zone.zoneColor }}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: zone.zoneColor }}
                    />
                    <span>{zone.zoneName}</span>
                    <span
                      className="px-1.5 py-0.2 rounded font-mono-tabular text-[10px] font-black text-zinc-950"
                      style={{ backgroundColor: zone.zoneColor }}
                    >
                      {zone.orders.length}
                    </span>
                  </div>
                </AdvancedMarker>
              ))}

            {/* Individual Active Order Pins Color-Coded by Neighborhood Zone */}
            {zoneVisualData.map(({ zone, stopsWithCoords }) =>
              stopsWithCoords.map(({ stop, position }) => {
                const isUnassigned =
                  isActiveLogisticsOrder(stop.order) && !stop.order.riderId;
                const isInspected = liveInspectedOrder?.order.id === stop.order.id;

                return (
                  <AdvancedMarker
                    key={`stop-${stop.order.id}`}
                    position={position}
                    title={`${stop.order.orderCode} · ${zone.zoneName} · Stop #${stop.stopIndex}`}
                    onClick={() => setInspectedPin({ stop, zone })}
                    zIndex={isInspected ? 50 : isUnassigned ? 35 : 25}
                  >
                    <div className="relative flex flex-col items-center cursor-pointer group">
                      {isUnassigned && (
                        <span
                          className="absolute -inset-1 rounded-full animate-ping opacity-45"
                          style={{ backgroundColor: zone.zoneColor }}
                        />
                      )}
                      <div
                        className={`relative w-7 h-7 rounded-full border-2 flex items-center justify-center font-mono-tabular text-[11px] font-black shadow-lg transition-transform ${
                          isInspected
                            ? 'scale-125 border-white text-zinc-950'
                            : 'border-zinc-950 text-zinc-950 group-hover:scale-110'
                        }`}
                        style={{ backgroundColor: zone.zoneColor }}
                      >
                        {stop.stopIndex}
                      </div>
                      {isUnassigned && (
                        <span className="mt-0.5 px-1 rounded bg-zinc-950/90 border border-amber-400/60 text-[8px] font-extrabold text-yellow-300 uppercase tracking-tight">
                          Need Rider
                        </span>
                      )}
                    </div>
                  </AdvancedMarker>
                );
              })
            )}
          </GoogleMap>

          {/* Top-Left Live Status Overlay Chip */}
          <div className="absolute top-3 left-3 z-10 pointer-events-none flex flex-wrap items-center gap-1.5">
            <div className="px-2.5 py-1.5 rounded-xl bg-zinc-950/90 backdrop-blur-md border border-zinc-700/90 text-[11px] font-bold text-zinc-200 shadow-lg flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-yellow-300 font-extrabold">
                <MapPin className="w-3.5 h-3.5" />
                {selectedZoneKey
                  ? displayedZones[0]?.zoneName || 'Focused Zone'
                  : cityFilter === 'ALL'
                    ? 'All Cities'
                    : cityFilter}
              </span>
              <span className="text-zinc-600">|</span>
              <span className="font-mono-tabular">
                {totalDisplayedUnassigned > 0 ? (
                  <span className="text-amber-300 font-extrabold">
                    {totalDisplayedUnassigned} unassigned
                  </span>
                ) : (
                  <span className="text-emerald-400 font-extrabold">All assigned</span>
                )}
              </span>
            </div>
          </div>

          {/* Empty Overlay Notice if 0 Orders Match */}
          {totalDisplayedOrders === 0 && (
            <div className="absolute inset-0 z-10 bg-zinc-950/65 backdrop-blur-[2px] flex items-center justify-center p-4">
              <div className="max-w-xs text-center bg-[#0E0E14] border border-zinc-700 rounded-2xl p-4 space-y-2 shadow-2xl">
                <MapPin className="w-6 h-6 text-amber-400 mx-auto" />
                <p className="text-xs font-extrabold text-white">
                  No {activeOnly ? 'active ' : ''}orders plotted in this view
                </p>
                {activeOnly && orders.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveOnly(false)}
                    className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-yellow-400 text-zinc-950 text-[11px] font-extrabold"
                  >
                    Show All {orders.length} Orders on Map
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Floating Dark Order Pin Inspector Card (with 1-click Rider Assignment) */}
          {liveInspectedOrder && (
            <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-[340px] z-20 bg-[#0B0B11]/96 backdrop-blur-md border-2 rounded-2xl p-3.5 shadow-2xl space-y-2.5"
              style={{ borderColor: liveInspectedOrder.zone.zoneColor }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className="px-1.5 py-0.5 rounded text-[10px] font-black text-zinc-950 font-mono-tabular"
                      style={{ backgroundColor: liveInspectedOrder.zone.zoneColor }}
                    >
                      Stop #{liveInspectedOrder.stop.stopIndex}
                    </span>
                    <span className="font-mono-tabular text-xs font-extrabold text-yellow-400">
                      {liveInspectedOrder.order.orderCode}
                    </span>
                    <span className="text-[10px] font-bold text-zinc-400 uppercase">
                      · {liveInspectedOrder.order.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-xs font-extrabold text-white mt-1 truncate flex items-center gap-1">
                    <Store className="w-3 h-3 text-amber-400 shrink-0" />
                    {liveInspectedOrder.order.restaurantName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedPin(null)}
                  className="p-1 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-400 hover:text-white"
                  aria-label="Close order inspector"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="text-[11px] text-zinc-300 space-y-0.5">
                <p className="font-bold text-zinc-200">
                  {liveInspectedOrder.order.customerName} ·{' '}
                  <span className="font-mono-tabular text-emerald-300">
                    {formatPkr(liveInspectedOrder.order.totalPkr)} ({liveInspectedOrder.order.paymentMethod})
                  </span>
                </p>
                <p className="text-zinc-400 line-clamp-2">
                  {liveInspectedOrder.zone.zoneName} — {liveInspectedOrder.order.deliveryAddress}
                </p>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <Bike className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
                <select
                  value={liveInspectedOrder.order.riderId || ''}
                  onChange={(e) => {
                    const chosen = riders.find((r) => r.id === e.target.value);
                    if (chosen) {
                      void onAssignRiderToOrder(liveInspectedOrder.order.id, chosen);
                    }
                  }}
                  className="flex-1 px-2.5 py-1.5 text-xs font-bold rounded-lg border border-zinc-700 bg-zinc-900 text-white focus:outline-none focus:border-amber-400"
                >
                  <option value="">Assign Rider to Order...</option>
                  {riders.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.city} · {r.status})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Right-Hand Interactive Neighborhood Density Legend */}
        <div className="lg:col-span-4 bg-[#0B0B11] p-4 flex flex-col justify-between max-h-[430px]">
          <div className="space-y-3 overflow-y-auto pr-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">
                Zone Density Breakdown
              </p>
              {selectedZoneKey && (
                <button
                  type="button"
                  onClick={() => setSelectedZoneKey(null)}
                  className="text-[11px] font-extrabold text-yellow-400 hover:underline"
                >
                  Show All Zones
                </button>
              )}
            </div>

            {computedZoneGroups.length === 0 ? (
              <p className="text-xs font-medium text-zinc-500 py-6 text-center">
                No delivery zones to display for current filters.
              </p>
            ) : (
              <div className="space-y-2">
                {computedZoneGroups.map((zone) => {
                  const isFocused = selectedZoneKey === zone.zoneKey;
                  const densityPct = Math.max(
                    12,
                    Math.round((zone.orders.length / maxOrdersInZone) * 100)
                  );

                  return (
                    <button
                      key={`legend-${zone.zoneKey}`}
                      type="button"
                      onClick={() =>
                        setSelectedZoneKey(isFocused ? null : zone.zoneKey)
                      }
                      className={`w-full text-left p-3 rounded-xl border transition-all space-y-2 ${
                        isFocused
                          ? 'bg-zinc-900 border-amber-400 shadow-md'
                          : 'bg-[#101018] border-zinc-800/90 hover:border-zinc-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full shrink-0 ring-2 ring-zinc-950"
                            style={{ backgroundColor: zone.zoneColor }}
                          />
                          <span className="text-xs font-extrabold text-white truncate">
                            {zone.zoneName}
                          </span>
                        </div>
                        <span className="font-mono-tabular text-xs font-black text-white shrink-0">
                          {zone.orders.length}{' '}
                          <span className="text-[10px] font-semibold text-zinc-400">
                            {zone.orders.length === 1 ? 'ord' : 'ords'}
                          </span>
                        </span>
                      </div>

                      {/* Density Bar */}
                      <div className="w-full h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${densityPct}%`,
                            backgroundColor: zone.zoneColor,
                          }}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-zinc-400">
                        <span>
                          {zone.city} · {zone.optimizedRouteKm.toFixed(1)} km route
                        </span>
                        {zone.unassignedCount > 0 ? (
                          <span className="text-yellow-300 font-extrabold">
                            {zone.unassignedCount} unassigned
                          </span>
                        ) : (
                          <span className="text-emerald-400">Dispatched</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-3 mt-3 border-t border-zinc-800/90 flex items-center justify-between text-[10px] font-semibold text-zinc-500">
            <span className="inline-flex items-center gap-1">
              <Navigation className="w-3 h-3 text-amber-400" />
              Click any zone or pin to inspect &amp; dispatch
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
