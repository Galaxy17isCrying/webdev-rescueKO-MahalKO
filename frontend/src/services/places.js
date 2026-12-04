const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const NOMINATIM_REVERSE = "https://nominatim.openstreetmap.org/reverse";
const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.osm.ch/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];
const TYPE_LABEL = {
  hospital: "Hospital",
  clinic: "Clinic",
  doctors: "Doctor's office",
  pharmacy: "Pharmacy",
  ambulance_station: "Emergency",
};

// Turns a place name (e.g. "Caloocan" or "Philippine General Hospital") into coordinates. Philippines only.
export async function geocodePlace(query) {
  const cleaned = String(query || "")
    .trim()
    .replace(/\s+/g, " ");
  if (!cleaned) return [];

  const variants = [cleaned];
  if (!/philippines/i.test(cleaned)) variants.push(`${cleaned}, Philippines`);
  if (/,\s*philippines/i.test(cleaned))
    variants.push(cleaned.replace(/,\s*philippines/i, "").trim());

  for (const variant of variants) {
    const url = `${NOMINATIM}?format=jsonv2&limit=5&countrycodes=ph&q=${encodeURIComponent(variant)}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(url, {
        headers: { "Accept-Language": "en" },
        signal: controller.signal,
      });
      if (!res.ok) continue;
      const data = await res.json();
      const places = data
        .map((p) => ({
          name: p.display_name,
          latitude: Number(p.lat),
          longitude: Number(p.lon),
        }))
        .filter(
          (place) =>
            Number.isFinite(place.latitude) &&
            Number.isFinite(place.longitude) &&
            place.latitude >= 4.3 &&
            place.latitude <= 21.5 &&
            place.longitude >= 116 &&
            place.longitude <= 127.5,
        );
      if (places.length) return places;
    } catch (error) {
      if (error.name !== "AbortError") continue;
    } finally {
      clearTimeout(timeout);
    }
  }
  return [];
}

export async function reverseGeocodePlace(latitude, longitude) {
  const params = new URLSearchParams({
    format: "jsonv2",
    lat: String(latitude),
    lon: String(longitude),
    zoom: "10",
    addressdetails: "1",
  });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(`${NOMINATIM_REVERSE}?${params}`, {
      headers: { "Accept-Language": "en" },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error("Current location lookup failed.");
    const data = await res.json();
    const address = data.address || {};
    const locality =
      address.city ||
      address.town ||
      address.municipality ||
      address.village ||
      address.county ||
      address.state_district;
    const region = address.state || address.province || address.region;
    const place = [locality, region]
      .filter((part, index, parts) => part && parts.indexOf(part) === index)
      .slice(0, 2)
      .join(", ");
    return (
      place ||
      String(data.display_name || "")
        .split(",")
        .slice(0, 2)
        .map((part) => part.trim())
        .filter(Boolean)
        .join(", ")
    );
  } finally {
    clearTimeout(timeout);
  }
}

// Finds hospitals, clinics, doctors, pharmacies and health centers around a point.
export async function findHealthcare(lat, lon, radiusMeters = 5000) {
  const around = `(around:${radiusMeters},${lat},${lon})`;
  const query = `[out:json][timeout:15];(
    nwr["amenity"~"^(hospital|clinic|doctors|pharmacy|ambulance_station)$"]${around};
    nwr["healthcare"="centre"]${around};
  );out center 100;`;
  let elements;
  let lastError;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        body: new URLSearchParams({ data: query }),
        signal: controller.signal,
      });
      if (!res.ok) {
        lastError = new Error(`HTTP ${res.status}`);
        continue;
      }
      const json = await res.json();
      if (!Array.isArray(json.elements))
        throw new Error("The map service returned an invalid response.");
      elements = json.elements;
      break;
    } catch (error) {
      lastError =
        error.name === "AbortError" ? new Error("The healthcare map service timed out.") : error;
    } finally {
      clearTimeout(timeout);
    }
  }
  if (!elements) {
    throw new Error(
      `Could not load healthcare facilities. ${lastError?.message || "The map service may be busy; please try again."}`,
    );
  }
  return elements
    .map((e) => {
      const t = e.tags || {};
      const type =
        TYPE_LABEL[t.amenity] ||
        (t.healthcare === "centre" ? "Health Center" : "Healthcare facility");
      return {
        id: `osm-${e.type}-${e.id}`,
        source: "osm",
        name: t.name || "",
        facility_type: type,
        emergency: t.emergency === "yes" || t.amenity === "ambulance_station",
        address:
          [t["addr:housenumber"], t["addr:street"], t["addr:suburb"], t["addr:city"]]
            .filter(Boolean)
            .join(", ") || "Address not listed",
        phone: t.phone || t["contact:phone"] || null,
        latitude: e.lat ?? e.center?.lat,
        longitude: e.lon ?? e.center?.lon,
      };
    })
    .filter((f) => f.name && f.latitude && f.longitude);
}
