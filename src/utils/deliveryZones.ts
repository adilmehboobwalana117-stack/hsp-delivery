import { Order, Rider } from '../types';
import { PAKISTAN_CITIES } from '../data/pakistanData';
import { calculateRoadDistanceKm } from './pricing';

export interface ZoneStop {
  order: Order;
  stopIndex: number;
  zoneName: string;
  zoneSource: 'landmark' | 'address' | 'quadrant';
  legDistanceKm: number;
  cumulativeDistanceKm: number;
  directDistanceKm: number;
}

export interface DeliveryZoneGroup {
  zoneKey: string;
  zoneName: string;
  city: string;
  zoneSource: 'landmark' | 'address' | 'quadrant';
  orders: Order[];
  orderedStops: ZoneStop[];
  activeCount: number;
  unassignedCount: number;
  unassignedOrders: Order[];
  assignedRiderNames: string[];
  recommendedRiders: Rider[];
  totalValuePkr: number;
  codValuePkr: number;
  onlineValuePkr: number;
  optimizedRouteKm: number;
  individualTripsKm: number;
  kmSaved: number;
  estimatedRouteMin: number;
  centroidLat: number;
  centroidLng: number;
  radiusMeters: number;
  zoneColor: string;
  googleMapsRouteUrl: string;
}

export const ZONE_COLOR_PALETTE = [
  '#f59e0b', // Amber Gold
  '#10b981', // Emerald
  '#38bdf8', // Sky Cyan
  '#f43f5e', // Rose
  '#a855f7', // Violet
  '#fb923c', // Tangerine
  '#2dd4bf', // Teal
  '#eab308', // Lemon Yellow
  '#ec4899', // Pink
  '#60a5fa', // Blue
] as const;

export function getZoneColorHex(zoneKey: string): string {
  let hash = 0;
  for (let i = 0; i < zoneKey.length; i += 1) {
    hash = (hash * 31 + zoneKey.charCodeAt(i)) >>> 0;
  }
  return ZONE_COLOR_PALETTE[hash % ZONE_COLOR_PALETTE.length];
}

const CITY_EXTRA_NEIGHBORHOODS: Record<string, string[]> = {
  Hasilpur: [
    'Baldia Road',
    'Chishtian Road',
    'Bahawalpur Road',
    'Old Hasilpur',
    'Model Town',
    'Fawara Chowk',
    'Main Bazaar',
    'Grain Market',
    'Housing Colony',
    'Railway Road',
    'Hospital Road',
    'Canal Colony',
    'Ghalla Mandi',
    'Vehari Road',
    'Satellite Town',
    'Farooqabad',
    'Chak 79',
    'Chak 80',
  ],
  Lahore: [
    'DHA Phase 1',
    'DHA Phase 2',
    'DHA Phase 3',
    'DHA Phase 4',
    'DHA Phase 5',
    'DHA Phase 6',
    'Gulberg',
    'Johar Town',
    'Model Town',
    'Bahria Town',
    'Wapda Town',
    'Cavalry Ground',
    'Garden Town',
    'Faisal Town',
    'Cantt',
  ],
  Karachi: [
    'Clifton',
    'DHA',
    'PECHS',
    'Gulshan-e-Iqbal',
    'North Nazimabad',
    'Bahadurabad',
    'Gulistan-e-Johar',
    'Malir Cantt',
    'Saddar',
    'Shahrah-e-Faisal',
  ],
  Islamabad: [
    'F-6',
    'F-7',
    'F-8',
    'F-10',
    'F-11',
    'G-6',
    'G-9',
    'G-11',
    'E-7',
    'Blue Area',
    'Bahria Enclave',
    'DHA Islamabad',
  ],
  Rawalpindi: [
    'Saddar',
    'Bahria Town',
    'Chaklala Scheme 3',
    'Satellite Town',
    'Commercial Market',
    'Peshawar Road',
  ],
  Faisalabad: [
    'D-Ground',
    'Peoples Colony',
    'Madina Town',
    'Susan Road',
    'Samanabad',
    'Civil Lines',
    'Kohinoor City',
  ],
  Multan: [
    'Cantt',
    'Gulgasht Colony',
    'Model Town',
    'Bosan Road',
    'Shah Rukn-e-Alam',
    'Wapda Town',
    'New Multan',
  ],
};

function isFiniteCoord(lat?: number, lng?: number): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) > 0.001 &&
    Math.abs(lng) > 0.001
  );
}

function cleanAddressToken(raw: string): string {
  return raw
    .replace(/\b(house|h\.?no\.?|plot|flat|apt|apartment|shop|street|st\.?|gali|lane|near|opp\.?|opposite|behind|next to)\b[\s:#.-]*[a-z0-9/-]*/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectOrderZone(order: Order): {
  zoneName: string;
  city: string;
  zoneSource: 'landmark' | 'address' | 'quadrant';
} {
  const cityName = (order.city || 'Hasilpur').trim() || 'Hasilpur';
  const cityConfig = PAKISTAN_CITIES.find(
    (c) => c.name.toLowerCase() === cityName.toLowerCase()
  );
  const addressLower = (order.deliveryAddress || '').toLowerCase();

  // 1. Match against curated neighborhood / road / sector zones for the city
  const knownAreas = Array.from(
    new Set([
      ...(CITY_EXTRA_NEIGHBORHOODS[cityConfig?.name || cityName] || []),
      ...(cityConfig?.popularAreas || []),
    ])
  ).sort((a, b) => b.length - a.length);

  for (const area of knownAreas) {
    if (addressLower.includes(area.toLowerCase())) {
      return {
        zoneName: area,
        city: cityConfig?.name || cityName,
        zoneSource: 'landmark',
      };
    }
  }

  // 2. Parse comma-separated neighborhood segments from the delivery address
  if (order.deliveryAddress) {
    const rawParts = order.deliveryAddress
      .split(/[,|/-]/)
      .map((p) => p.trim())
      .filter(Boolean);

    for (let i = rawParts.length - 1; i >= 0; i -= 1) {
      const candidate = rawParts[i];
      const lower = candidate.toLowerCase();
      if (
        lower === cityName.toLowerCase() ||
        lower === 'pakistan' ||
        lower === 'punjab' ||
        lower === 'sindh' ||
        /^\d{4,6}$/.test(lower)
      ) {
        continue;
      }
      const cleaned = cleanAddressToken(candidate);
      if (cleaned.length >= 3 && !/^\d+$/.test(cleaned)) {
        const titleCased = cleaned
          .split(' ')
          .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : w))
          .join(' ');
        return {
          zoneName: titleCased.slice(0, 32),
          city: cityConfig?.name || cityName,
          zoneSource: 'address',
        };
      }
    }
  }

  // 3. Fallback to geographic quadrant relative to the city center
  const center = cityConfig?.center || { lat: 29.6922, lng: 72.5456 };
  if (isFiniteCoord(order.deliveryLat, order.deliveryLng)) {
    const dLat = order.deliveryLat - center.lat;
    const dLng = order.deliveryLng - center.lng;
    const distFromCenter = calculateRoadDistanceKm(
      { lat: center.lat, lng: center.lng },
      { lat: order.deliveryLat, lng: order.deliveryLng }
    );

    if (distFromCenter <= 1.2) {
      return {
        zoneName: `${cityConfig?.name || cityName} Central Zone`,
        city: cityConfig?.name || cityName,
        zoneSource: 'quadrant',
      };
    }

    const ns = dLat >= 0 ? 'North' : 'South';
    const ew = dLng >= 0 ? 'East' : 'West';
    const primaryDir =
      Math.abs(dLat) > Math.abs(dLng) * 1.6
        ? ns
        : Math.abs(dLng) > Math.abs(dLat) * 1.6
          ? ew
          : `${ns}-${ew}`;

    return {
      zoneName: `${primaryDir} ${cityConfig?.name || cityName} Zone`,
      city: cityConfig?.name || cityName,
      zoneSource: 'quadrant',
    };
  }

  return {
    zoneName: `${cityConfig?.name || cityName} Central Zone`,
    city: cityConfig?.name || cityName,
    zoneSource: 'quadrant',
  };
}

function getOrderDirectDistanceKm(order: Order): number {
  if (typeof order.distanceKm === 'number' && Number.isFinite(order.distanceKm) && order.distanceKm > 0) {
    return order.distanceKm;
  }
  if (
    isFiniteCoord(order.restaurantLat, order.restaurantLng) &&
    isFiniteCoord(order.deliveryLat, order.deliveryLng)
  ) {
    return calculateRoadDistanceKm(
      { lat: order.restaurantLat, lng: order.restaurantLng },
      { lat: order.deliveryLat, lng: order.deliveryLng }
    );
  }
  return 2.5;
}

export function isActiveLogisticsOrder(order: Order): boolean {
  return order.status !== 'delivered' && order.status !== 'cancelled';
}

/**
 * Automatically clusters orders by neighborhood / delivery zone and sequences
 * drop-off stops via a greedy nearest-neighbor route optimizer for riders.
 */
export function groupOrdersByDeliveryZone(
  orders: Order[],
  riders: Rider[],
  options: { activeOnly?: boolean } = {}
): DeliveryZoneGroup[] {
  const { activeOnly = false } = options;
  const scoped = activeOnly ? orders.filter(isActiveLogisticsOrder) : orders;

  const bucketMap = new Map<
    string,
    {
      zoneName: string;
      city: string;
      zoneSource: 'landmark' | 'address' | 'quadrant';
      orders: Order[];
    }
  >();

  for (const order of scoped) {
    const detected = detectOrderZone(order);
    const zoneKey = `${detected.city.toLowerCase()}::${detected.zoneName.toLowerCase()}`;
    const existing = bucketMap.get(zoneKey);
    if (existing) {
      existing.orders.push(order);
    } else {
      bucketMap.set(zoneKey, {
        zoneName: detected.zoneName,
        city: detected.city,
        zoneSource: detected.zoneSource,
        orders: [order],
      });
    }
  }

  const groups: DeliveryZoneGroup[] = [];

  for (const [zoneKey, bucket] of bucketMap.entries()) {
    const cityConfig = PAKISTAN_CITIES.find(
      (c) => c.name.toLowerCase() === bucket.city.toLowerCase()
    );
    const fallbackCenter = cityConfig?.center || { lat: 29.6922, lng: 72.5456 };

    // Determine pickup anchor (average store location of orders in this zone)
    const pickupPoints = bucket.orders
      .filter((o) => isFiniteCoord(o.restaurantLat, o.restaurantLng))
      .map((o) => ({ lat: o.restaurantLat, lng: o.restaurantLng }));
    const originLat =
      pickupPoints.length > 0
        ? pickupPoints.reduce((s, p) => s + p.lat, 0) / pickupPoints.length
        : fallbackCenter.lat;
    const originLng =
      pickupPoints.length > 0
        ? pickupPoints.reduce((s, p) => s + p.lng, 0) / pickupPoints.length
        : fallbackCenter.lng;

    // Nearest-neighbor drop-off sequencing starting from pickup anchor
    const remaining = [...bucket.orders];
    const orderedStops: ZoneStop[] = [];
    let currLat = originLat;
    let currLng = originLng;
    let cumulativeKm = 0;

    while (remaining.length > 0) {
      let bestIdx = 0;
      let bestLegKm = Number.POSITIVE_INFINITY;

      for (let i = 0; i < remaining.length; i += 1) {
        const candidate = remaining[i];
        const targetLat = isFiniteCoord(candidate.deliveryLat, candidate.deliveryLng)
          ? candidate.deliveryLat
          : fallbackCenter.lat;
        const targetLng = isFiniteCoord(candidate.deliveryLat, candidate.deliveryLng)
          ? candidate.deliveryLng
          : fallbackCenter.lng;

        const leg = calculateRoadDistanceKm(
          { lat: currLat, lng: currLng },
          { lat: targetLat, lng: targetLng }
        );
        // Prioritize active/unassigned stops slightly if legs are nearly identical
        const priorityBias = isActiveLogisticsOrder(candidate) ? 0 : 0.35;
        if (leg + priorityBias < bestLegKm) {
          bestLegKm = leg;
          bestIdx = i;
        }
      }

      const [nextOrder] = remaining.splice(bestIdx, 1);
      const nextLat = isFiniteCoord(nextOrder.deliveryLat, nextOrder.deliveryLng)
        ? nextOrder.deliveryLat
        : fallbackCenter.lat;
      const nextLng = isFiniteCoord(nextOrder.deliveryLat, nextOrder.deliveryLng)
        ? nextOrder.deliveryLng
        : fallbackCenter.lng;

      const actualLegKm = Number(
        Math.max(
          0.2,
          calculateRoadDistanceKm(
            { lat: currLat, lng: currLng },
            { lat: nextLat, lng: nextLng }
          )
        ).toFixed(1)
      );
      cumulativeKm = Number((cumulativeKm + actualLegKm).toFixed(1));

      orderedStops.push({
        order: nextOrder,
        stopIndex: orderedStops.length + 1,
        zoneName: bucket.zoneName,
        zoneSource: bucket.zoneSource,
        legDistanceKm: actualLegKm,
        cumulativeDistanceKm: cumulativeKm,
        directDistanceKm: Number(getOrderDirectDistanceKm(nextOrder).toFixed(1)),
      });

      currLat = nextLat;
      currLng = nextLng;
    }

    const dropPoints = orderedStops.map((s) => ({
      lat: isFiniteCoord(s.order.deliveryLat, s.order.deliveryLng)
        ? s.order.deliveryLat
        : fallbackCenter.lat,
      lng: isFiniteCoord(s.order.deliveryLat, s.order.deliveryLng)
        ? s.order.deliveryLng
        : fallbackCenter.lng,
    }));

    const centroidLat =
      dropPoints.reduce((sum, p) => sum + p.lat, 0) / Math.max(1, dropPoints.length);
    const centroidLng =
      dropPoints.reduce((sum, p) => sum + p.lng, 0) / Math.max(1, dropPoints.length);

    const individualTripsKm = Number(
      orderedStops.reduce((sum, s) => sum + s.directDistanceKm, 0).toFixed(1)
    );
    const optimizedRouteKm = Number(cumulativeKm.toFixed(1));
    const kmSaved = Number(Math.max(0, individualTripsKm - optimizedRouteKm).toFixed(1));

    // Estimate 24 km/h urban average + 4 minutes per drop-off handover
    const estimatedRouteMin = Math.max(
      8,
      Math.round((optimizedRouteKm / 24) * 60 + orderedStops.length * 4)
    );

    const activeOrders = bucket.orders.filter(isActiveLogisticsOrder);
    const unassignedOrders = activeOrders.filter((o) => !o.riderId);
    const assignedRiderNames = Array.from(
      new Set(
        bucket.orders
          .map((o) => o.riderName)
          .filter((name): name is string => Boolean(name && name.trim()))
      )
    );

    // Recommend available riders in the same city first, then other riders in same city
    const cityRiders = riders.filter(
      (r) => r.city.toLowerCase() === bucket.city.toLowerCase()
    );
    const recommendedRiders = [
      ...cityRiders.filter((r) => r.status === 'available'),
      ...cityRiders.filter((r) => r.status !== 'available'),
      ...riders.filter(
        (r) => r.city.toLowerCase() !== bucket.city.toLowerCase() && r.status === 'available'
      ),
    ];

    const totalValuePkr = bucket.orders.reduce((s, o) => s + (o.totalPkr || 0), 0);
    const codValuePkr = bucket.orders
      .filter((o) => o.paymentMethod === 'COD')
      .reduce((s, o) => s + (o.totalPkr || 0), 0);
    const onlineValuePkr = Math.max(0, totalValuePkr - codValuePkr);

    // Build Google Maps multi-stop route URL (Origin -> Waypoints -> Final Stop)
    const lastStop = dropPoints[dropPoints.length - 1] || fallbackCenter;
    const intermediateStops = dropPoints.slice(0, -1).slice(0, 8);
    const waypointsParam =
      intermediateStops.length > 0
        ? `&waypoints=${encodeURIComponent(
            intermediateStops.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join('|')
          )}`
        : '';
    const googleMapsRouteUrl = `https://www.google.com/maps/dir/?api=1&origin=${originLat.toFixed(
      5
    )},${originLng.toFixed(5)}&destination=${lastStop.lat.toFixed(5)},${lastStop.lng.toFixed(
      5
    )}${waypointsParam}&travelmode=driving`;

    const maxSpreadKm = dropPoints.reduce((maxKm, pt) => {
      const dist = calculateRoadDistanceKm(
        { lat: centroidLat, lng: centroidLng },
        { lat: pt.lat, lng: pt.lng }
      );
      return Math.max(maxKm, dist);
    }, 0);
    const radiusMeters = Math.round(
      Math.min(2400, Math.max(320, maxSpreadKm * 750 + 240 + bucket.orders.length * 45))
    );
    const zoneColor = getZoneColorHex(zoneKey);

    groups.push({
      zoneKey,
      zoneName: bucket.zoneName,
      city: bucket.city,
      zoneSource: bucket.zoneSource,
      orders: bucket.orders,
      orderedStops,
      activeCount: activeOrders.length,
      unassignedCount: unassignedOrders.length,
      unassignedOrders,
      assignedRiderNames,
      recommendedRiders,
      totalValuePkr,
      codValuePkr,
      onlineValuePkr,
      optimizedRouteKm,
      individualTripsKm,
      kmSaved,
      estimatedRouteMin,
      centroidLat,
      centroidLng,
      radiusMeters,
      zoneColor,
      googleMapsRouteUrl,
    });
  }

  // Sort zones: unassigned urgency first, then active volume, then total orders
  return groups.sort((a, b) => {
    if (b.unassignedCount !== a.unassignedCount) return b.unassignedCount - a.unassignedCount;
    if (b.activeCount !== a.activeCount) return b.activeCount - a.activeCount;
    if (b.orders.length !== a.orders.length) return b.orders.length - a.orders.length;
    return a.zoneName.localeCompare(b.zoneName);
  });
}
