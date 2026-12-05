import sources from "../../../public/model-atlas-logos/sources.json";

// Original image size and the visible mark's bounds. Keep the source files intact while
// accounting for different amounts of built-in whitespace in the official downloads.
const artwork: Record<
  string,
  { width: number; height: number; x: number; y: number; w: number; h: number }
> = {
  "amazon-connect": { width: 13840, height: 2400, x: 0, y: 0, w: 13837, h: 2400 },
  zendesk: { width: 968, height: 726, x: 294, y: 228, w: 380, h: 273 },
  salesforce: { width: 4000, height: 2250, x: 1071, y: 476, w: 1858, h: 1302 },
  twilio: { width: 180, height: 180, x: 0, y: 0, w: 180, h: 180 },
  "genesys-cloud": { width: 324, height: 205, x: 38, y: 90, w: 248, h: 30 },
  intercom: { width: 232, height: 228, x: 0, y: 0, w: 230, h: 228 },
  guidewire: { width: 192, height: 192, x: 0, y: 0, w: 190, h: 192 },
  socotra: { width: 768, height: 233, x: 36, y: 68, w: 732, h: 117 },
  "hl7-fhir": { width: 631, height: 152, x: 1, y: 1, w: 625, h: 151 },
};

export const findServiceLogo = (service: string) =>
  sources.find((logo) => logo.services.includes(service));

export function ServiceLogo({ service }: { service: string }) {
  const logo = findServiceLogo(service);
  if (!logo) return null;
  const box = artwork[logo.id];
  const scale = box ? Math.min(136 / box.w, 28 / box.h) : 1;
  const style = box
    ? {
        width: box.width * scale,
        height: box.height * scale,
        left: 2 - box.x * scale,
        top: (40 - box.h * scale) / 2 - box.y * scale,
      }
    : undefined;
  return (
    <span className="relative block h-10 w-36 shrink-0 overflow-hidden">
      <img
        data-service-logo={service}
        src={`/model-atlas-logos/${logo.file}`}
        alt=""
        style={style}
        className="absolute max-w-none object-contain"
      />
    </span>
  );
}
