export function eventAddress(locationName: string, locationDetail: string) {
  return [locationName, locationDetail].map((part) => part.trim()).filter(Boolean).join(", ");
}

export function appleMapsUrl(locationName: string, locationDetail: string) {
  const query = encodeURIComponent(eventAddress(locationName, locationDetail));
  return `https://maps.apple.com/?daddr=${query}`;
}

export function googleMapsUrl(locationName: string, locationDetail: string) {
  const query = encodeURIComponent(eventAddress(locationName, locationDetail));
  return `https://www.google.com/maps/dir/?api=1&destination=${query}`;
}
