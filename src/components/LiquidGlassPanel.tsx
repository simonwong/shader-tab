import {
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type Ref,
} from 'react';
import { GlassPanel } from './GlassPanel';
import {
  createBendMap,
  createRimMap,
  layRim,
  rimPatch,
  type LiquidShape,
} from './liquid-glass-maps';

/** Inward shift of the backdrop at the rim: a share of the corner radius, at most 16 CSS px. */
const REFRACTION = 0.75;
const MAX_REFRACTION = 16;
/** Rim depth that bends the backdrop, as a share of the corner radius. */
const BEVEL = 0.8;

/*
 * A slab is a card of thick glass. Its rim is as wide as Glasswork's (MIT, see
 * src/effects/vendor/README.md): up to 40 px, and no more than 1/3.5 of the
 * short side so the middle stays flat. The very edge samples 1.1 rims inward,
 * red a little further than blue. On a dock 48 px tall that split is under
 * 2 px and does not show, so only slabs pay for its three passes;
 * nor does it on a sheet, whose backdrop is blurred to plain color.
 */
const SLAB = { rim: 40, share: 1 / 3.5, edge: 1.1, glow: 14 };
const DISPERSION = 0.15;
/** Red, green and blue: how much further than the rest each is shifted, and the matrix that keeps it alone. */
const CHANNELS = [
  { name: 'red', shift: 1 + DISPERSION, keep: '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0' },
  { name: 'green', shift: 1, keep: '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0' },
  { name: 'blue', shift: 1 - DISPERSION, keep: '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0' },
];

interface Shape extends LiquidShape {
  /** Inward shift of the backdrop at the outline, in CSS pixels. */
  refraction: number;
}

interface LiquidTexture {
  width: number;
  height: number;
  refraction: number;
  displacement: string;
  rim: string;
  /** The rim's `border-image-slice` and `-width`: corners in image and in CSS pixels. */
  slice: string;
  corner: string;
}

// Chrome applies SVG reference filters in backdrop-filter; other engines fall back to the frosted glass.
const SUPPORTED =
  typeof CSS !== 'undefined' && CSS.supports('backdrop-filter', 'url(#liquid-glass)');
const REDUCED_TRANSPARENCY = '(prefers-reduced-transparency: reduce)';
/** The latest shapes used, oldest first: submenus alone come in many heights. */
const textures = new Map<string, Promise<LiquidTexture>>();
const MAX_TEXTURES = 24;
let filterCount = 0;

// The motion stays out of the entry chunk: it loads when a pointer or focus first comes, or when idle.
let motionModule: Promise<typeof import('./glass-motion')> | undefined;
const loadMotion = () => (motionModule ??= import('./glass-motion'));

function encode(pixels: Uint8ClampedArray<ArrayBuffer>, width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No 2D context for the liquid glass maps.');
  context.putImageData(new ImageData(pixels, width, height), 0, 0);
  return canvas.toDataURL('image/png');
}

// Chrome draws a filter image blank until it is decoded, so maps are handed out decoded.
async function decode(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
}

function liquidTexture(shape: Shape): Promise<LiquidTexture> {
  const key = Object.values(shape).join(':');
  const saved = textures.get(key);
  if (saved) {
    textures.delete(key);
    textures.set(key, saved);
    return saved;
  }
  const texture = (async () => {
    // A wide bend is smooth enough for one map pixel to a CSS pixel.
    const bend = createBendMap({ ...shape, density: shape.bevel > 20 ? 1 : shape.density });
    const patch = rimPatch(shape);
    const rim = createRimMap(patch);
    const result = {
      width: shape.width,
      height: shape.height,
      refraction: shape.refraction,
      displacement: encode(bend.displacement, bend.width, bend.height),
      rim: encode(layRim(rim), rim.width, rim.height),
      slice: `${(patch.sliceY * rim.height) / patch.height} ${(patch.sliceX * rim.width) / patch.width}`,
      corner: `${patch.sliceY}px ${patch.sliceX}px`,
    };
    await Promise.all([result.displacement, result.rim].map(decode));
    return result;
  })();
  texture.catch(() => textures.delete(key));
  if (textures.size >= MAX_TEXTURES) textures.delete(textures.keys().next().value!);
  textures.set(key, texture);
  return texture;
}

function measure(element: HTMLElement, slab: boolean): Shape | undefined {
  const width = Math.round(element.offsetWidth),
    height = Math.round(element.offsetHeight);
  if (!width || !height) return undefined;
  const radius = Math.min(
    parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0,
    height / 2,
  );
  const rim = Math.min(SLAB.rim, Math.min(width, height) * SLAB.share);
  return {
    width,
    height,
    radius,
    density: Math.min(2, Math.max(1, Math.round(devicePixelRatio * 2) / 2)),
    ...(slab
      ? { bevel: rim, refraction: rim * SLAB.edge, glow: SLAB.glow }
      : {
          bevel: Math.max(4, radius * BEVEL),
          refraction: Math.min(MAX_REFRACTION, radius * REFRACTION),
        }),
  };
}

/**
 * Glass that bends the backdrop at its rim. The backdrop is blurred, then an
 * SVG displacement map shifts it inward near the outline; a specular stroke
 * and side shade sit on top. Where SVG backdrop filters are unsupported it
 * stays frosted glass. It swells under the pointer, lights up where pressed
 * and follows a held press a little way (`glass-motion.ts`); a slab holds still.
 */
export function LiquidGlassPanel({
  className = '',
  style,
  lens = false,
  sheet = false,
  slab = sheet,
  ref: given,
  children,
  ...props
}: ComponentPropsWithoutRef<'div'> & {
  /** A highlight that slides to the hovered, expanded or focused control inside (`glass-motion.ts`). */
  lens?: boolean;
  /** A card of thick glass that holds other controls: a wide rim that splits colors, and no motion of its own. */
  slab?: boolean;
  /** A slab with rows of small text on it: softer and thicker (`.glass-sheet`). */
  sheet?: boolean;
  ref?: Ref<HTMLDivElement>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const attach = useCallback(
    (element: HTMLDivElement | null) => {
      ref.current = element;
      if (typeof given === 'function') return given(element);
      if (given) given.current = element;
    },
    [given],
  );
  const [id] = useState(() => `liquid-glass-${++filterCount}`);
  const [shape, setShape] = useState<Shape>();
  const [latest, setTexture] = useState<LiquidTexture>();
  const texture = shape && latest;

  useEffect(() => {
    const element = ref.current;
    if (!SUPPORTED || !element) return;
    const reduced = matchMedia(REDUCED_TRANSPARENCY);
    const update = () => {
      const next = reduced.matches ? undefined : measure(element, slab);
      setShape(current => {
        const same =
          next &&
          current &&
          (Object.keys(next) as (keyof Shape)[]).every(key => next[key] === current[key]);
        return same ? current : next;
      });
    };
    update();
    reduced.addEventListener('change', update);
    // Maps stretch with the box, so a size in motion (the source pill widening) keeps the
    // current maps and only the settled size gets new ones.
    let settle: ReturnType<typeof setTimeout> | undefined;
    const observer = new ResizeObserver(() => {
      clearTimeout(settle);
      settle = setTimeout(update, 150);
    });
    observer.observe(element);
    // Device pixel ratio changes with browser zoom and moving between displays; the query
    // only matches the ratio it was made for, so each change watches the new one.
    let ratio: MediaQueryList | undefined;
    const watchRatio = () => {
      ratio?.removeEventListener('change', onRatio);
      ratio = matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
      ratio.addEventListener('change', onRatio);
    };
    const onRatio = () => {
      watchRatio();
      update();
    };
    watchRatio();
    return () => {
      clearTimeout(settle);
      observer.disconnect();
      reduced.removeEventListener('change', update);
      ratio?.removeEventListener('change', onRatio);
    };
  }, [slab]);

  useEffect(() => {
    const element = ref.current;
    if (!element || slab) return;
    let live = true;
    let detach: (() => void) | undefined;
    const start = () => {
      element.removeEventListener('pointerenter', start);
      element.removeEventListener('focusin', start);
      void loadMotion().then(
        module => {
          if (live && !detach) detach = module.attachGlassMotion(element);
        },
        (error: unknown) => {
          motionModule = undefined;
          console.warn('Could not load the glass motion.', error);
        },
      );
    };
    element.addEventListener('pointerenter', start);
    element.addEventListener('focusin', start);
    const idle = requestIdleCallback(start, { timeout: 4000 });
    return () => {
      live = false;
      cancelIdleCallback(idle);
      element.removeEventListener('pointerenter', start);
      element.removeEventListener('focusin', start);
      detach?.();
    };
  }, [slab]);

  useEffect(() => {
    if (!shape) return;
    let current = true;
    liquidTexture(shape).then(
      next => current && setTexture(next),
      (error: unknown) => console.warn('Could not prepare the liquid glass maps.', error),
    );
    return () => {
      current = false;
    };
  }, [shape]);

  const liquidStyle = texture && {
    '--liquid-filter': `url(#${id})`,
    '--liquid-rim': `url("${texture.rim}")`,
    '--liquid-slice': texture.slice,
    '--liquid-corner': texture.corner,
  };
  const bend = {
    in: 'SourceGraphic',
    in2: 'map',
    scale: texture ? (texture.refraction * 2) / texture.width : 0,
    xChannelSelector: 'R',
    yChannelSelector: 'G',
  } as const;
  return (
    <GlassPanel
      ref={attach}
      className={`liquid-glass ${sheet ? 'glass-sheet ' : ''}${className}`}
      data-liquid={texture ? 'ready' : undefined}
      style={{ ...style, ...(liquidStyle as CSSProperties) }}
      {...props}
    >
      {!slab && <span className="glass-light" aria-hidden="true" />}
      {lens && <span className="glass-lens" aria-hidden="true" />}
      {children}
      {texture && (
        <svg className="liquid-glass-defs" aria-hidden="true" width="0" height="0">
          <filter
            id={id}
            x="0"
            y="0"
            width="1"
            height="1"
            filterUnits="objectBoundingBox"
            primitiveUnits="objectBoundingBox"
            colorInterpolationFilters="sRGB"
          >
            <feImage
              href={texture.displacement}
              x="0"
              y="0"
              width="1"
              height="1"
              preserveAspectRatio="none"
              result="map"
            />
            {slab && !sheet ? (
              <>
                {CHANNELS.map(({ name, shift, keep }) => (
                  <Fragment key={name}>
                    <feDisplacementMap {...bend} scale={bend.scale * shift} />
                    <feColorMatrix type="matrix" values={keep} result={name} />
                  </Fragment>
                ))}
                {/* Each pass holds one channel, so screening them adds them back together. */}
                <feBlend in="red" in2="green" mode="screen" />
                <feBlend in2="blue" mode="screen" />
              </>
            ) : (
              <feDisplacementMap {...bend} />
            )}
          </filter>
        </svg>
      )}
    </GlassPanel>
  );
}
