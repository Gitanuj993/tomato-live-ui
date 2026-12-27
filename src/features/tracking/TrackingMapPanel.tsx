import {useEffect, useRef} from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface MapMarkerPoint {
  lat: number;
  lng: number;
  label: string;
  sublabel?: string;
}

function makeDotIcon(color: string, label: string) {
  return L.divIcon({
    className: 'tomato-map-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${color};color:#fff;font-size:11px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.28);font-family:Inter,sans-serif;">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

export default function TrackingMapPanel({
  rider,
  restaurant,
  destination,
  className = 'h-[440px] w-full',
}: {
  rider?: MapMarkerPoint | null;
  restaurant?: MapMarkerPoint | null;
  destination?: MapMarkerPoint | null;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<{
    rider?: L.Marker;
    restaurant?: L.Marker;
    destination?: L.Marker;
  }>({});
  const hasFittedRef = useRef(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [37.7749, -122.4194],
      zoom: 12,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current = {};
      hasFittedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const syncMarker = (
      key: 'rider' | 'restaurant' | 'destination',
      point: MapMarkerPoint | null | undefined,
      color: string,
      glyph: string,
    ) => {
      const existing = markersRef.current[key];
      if (!point) {
        if (existing) {
          existing.remove();
          delete markersRef.current[key];
        }
        return;
      }

      const popupText = point.sublabel
        ? `<strong>${point.label}</strong><br/><span style="font-family:JetBrains Mono,monospace;font-size:11px;">${point.sublabel}</span>`
        : `<strong>${point.label}</strong>`;

      if (existing) {
        existing.setLatLng([point.lat, point.lng]);
        existing.setPopupContent(popupText);
      } else {
        const marker = L.marker([point.lat, point.lng], {
          icon: makeDotIcon(color, glyph),
        })
          .bindPopup(popupText)
          .addTo(map);
        markersRef.current[key] = marker;
      }
    };

    syncMarker('rider', rider, '#CE2C31', 'R');
    syncMarker('restaurant', restaurant, '#17191C', 'P');
    syncMarker('destination', destination, '#305C8A', 'D');

    const points: [number, number][] = [];
    if (rider) points.push([rider.lat, rider.lng]);
    if (restaurant) points.push([restaurant.lat, restaurant.lng]);
    if (destination) points.push([destination.lat, destination.lng]);

    if (points.length === 1) {
      map.setView(points[0], Math.max(map.getZoom(), 14), {animate: false});
      hasFittedRef.current = true;
    } else if (points.length > 1 && !hasFittedRef.current) {
      map.fitBounds(L.latLngBounds(points), {padding: [48, 48], maxZoom: 15});
      hasFittedRef.current = true;
    }
  }, [rider, restaurant, destination]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Live delivery map"
      className={className}
    />
  );
}
