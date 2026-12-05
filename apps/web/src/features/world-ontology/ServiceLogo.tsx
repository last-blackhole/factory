import sources from "../../../public/model-atlas-logos/sources.json";

// Original image size and the visible mark's bounds. Keep the source files intact while
// accounting for different amounts of built-in whitespace in the official downloads.
const artwork: Record<
  string,
  { width: number; height: number; x: number; y: number; w: number; h: number; maxHeight?: number }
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
  sierra: { width: 1045, height: 340, x: 0, y: 0, w: 1045, h: 340, maxHeight: 32 },
  decagon: { width: 147, height: 32, x: 0, y: 0, w: 147, h: 32 },
  cresta: { width: 838, height: 180, x: 0, y: 0, w: 837, h: 180 },
  vapi: { width: 101, height: 33, x: 2, y: 1, w: 99, h: 32 },
  "retell-ai": { width: 94, height: 26, x: 0, y: 0, w: 94, h: 26 },
  "bland-ai": { width: 839, height: 266, x: 0, y: 0, w: 839, h: 266 },
  liberate: { width: 161, height: 25, x: 0, y: 0, w: 161, h: 25 },
};

const frame = { width: 144, height: 40 };

export const findServiceLogo = (service: string) =>
  sources.find((logo) => logo.services.includes(service));

export function ServiceLogo({ service }: { service: string }) {
  const logo = findServiceLogo(service);
  if (!logo) return null;
  const box = artwork[logo.id];
  const scale = box ? Math.min(136 / box.w, (box.maxHeight ?? 28) / box.h) : 1;
  // Laid out in a 144 × 40 frame, but written in percent of it, so the logo shrinks with the frame
  // when the card is narrower than the frame.
  const pct = (value: number, of: number) => `${(value / of) * 100}%`;
  const style = box
    ? {
        width: pct(box.width * scale, frame.width),
        height: pct(box.height * scale, frame.height),
        left: pct(2 - box.x * scale, frame.width),
        top: pct((frame.height - box.h * scale) / 2 - box.y * scale, frame.height),
      }
    : undefined;
  return (
    <span className="relative block aspect-[144/40] w-36 max-w-full shrink-0 overflow-hidden">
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
