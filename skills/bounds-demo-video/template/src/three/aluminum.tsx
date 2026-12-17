import { useStudioEnvironment } from "./Stage3D";

/**
 * How brightly silver aluminum reflects the studio. Set so straight-on tones match Apple's photos of
 * the silver iPhone 17 Pro and iPad Pro (about 190–225), while three-quarter views, which face a strip
 * light, stay below white (about 240).
 */
export const ALUMINUM_LIGHT = 1.9;

/**
 * Silver anodized aluminum: bright and matte, like bead-blasted metal. It's only half metallic, so
 * faces turned to the camera keep diffuse light instead of mirroring the studio's dim camera side, and
 * large flat backs don't clip to white when they catch a strip light.
 */
export function Aluminum() {
  const studio = useStudioEnvironment();
  return <meshStandardMaterial color="#e2e3e5" metalness={0.5} roughness={0.55} envMap={studio} envMapIntensity={ALUMINUM_LIGHT} />;
}
