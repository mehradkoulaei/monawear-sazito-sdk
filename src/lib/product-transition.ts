// Keep the clicked bitmap outside the App Router tree while the next page streams in.
const cardSelector = "[data-product-card-link]";
const frameSelector = "[data-product-card-photo]";
const gallerySelector = "[data-product-gallery]";
const railSelector = ".product-rail, [data-product-scroll-rail]";
const travelEase = "cubic-bezier(.37,0,.63,1)";
const handoffEase = "cubic-bezier(.37,.07,.63,1)";
const liftEase = "cubic-bezier(.22,1,.36,1)";
const noClip = "inset(0 0% 0 0%)";
const reducedMotion = "(prefers-reduced-motion: reduce)";

interface Trip {
  from: string;
  to: string;
  imageId: string;
  section: string;
  occurrence: number;
  scrollX: number;
  scrollY: number;
  railScroll: number;
}

interface Surface {
  frame: DOMRect;
  art: DOMRect;
  radius: number;
  inset: [number, number];
}

interface Flight {
  trip: Trip;
  direction: "in" | "out";
  layer: HTMLDivElement;
  image: HTMLImageElement;
  source: HTMLElement;
  compact: boolean;
  mat: HTMLDivElement;
  shadow: HTMLDivElement;
  veil: HTMLDivElement;
  start: Surface;
  lift?: Animation;
  details?: HTMLElement;
  target?: HTMLElement;
  destinationImage?: HTMLImageElement;
  animation?: Animation;
  observer?: MutationObserver;
  timeout: number;
}

const trips: Trip[] = [];
let flight: Flight | undefined;
let delayedArrival: string | undefined;

function route(url: string) {
  const { pathname, search } = new URL(url, location.href);
  try { return decodeURI(pathname) + search; } catch { return pathname + search; }
}

function sectionOf(link: HTMLAnchorElement) {
  const section = link.closest("section");
  return section?.id || section?.getAttribute("aria-label") || section?.querySelector("h2")?.textContent || "";
}

function matchingCards(to: string, section: string) {
  return Array.from(document.querySelectorAll<HTMLAnchorElement>(cardSelector))
    .filter((link) => route(link.href) === to && sectionOf(link) === section);
}

function ready(image: HTMLImageElement | null | undefined): image is HTMLImageElement {
  return !!image?.complete && image.naturalWidth > 0 && !!image.currentSrc;
}

function findImage(root: HTMLElement | undefined, key: string) {
  const selector = CSS.escape(key);
  return root?.querySelector<HTMLImageElement>(`img[data-product-image-id="${selector}"], img[data-product-image-src="${selector}"]`);
}

function scrollClip(frame: HTMLElement) {
  return frame.closest(`${railSelector}, .pdp-gallery-grid`)?.getBoundingClientRect();
}

function surface(frame: HTMLElement, image: HTMLImageElement, ratioImage = image): Surface {
  const box = frame.getBoundingClientRect();
  const photo = image.getBoundingClientRect();
  const ratio = ratioImage.naturalWidth / ratioImage.naturalHeight;
  const height = Math.max(photo.height, photo.width / ratio);
  const width = height * ratio;
  const rail = scrollClip(frame);
  return {
    frame: box,
    art: new DOMRect(photo.x + (photo.width - width) / 2, photo.y + (photo.height - height) / 2, width, height),
    radius: parseFloat(getComputedStyle(frame).borderTopLeftRadius) || 0,
    inset: rail ? [Math.max(0, rail.left - box.left), Math.max(0, box.right - rail.right)] : [0, 0],
  };
}

function clipping(left: number, right: number, width: number, corners?: string) {
  if (corners) return `inset(0 ${right / width * 100}% 0 ${left / width * 100}% round ${corners})`;
  return left || right ? `inset(0 ${right / width * 100}% 0 ${left / width * 100}%)` : noClip;
}

function inView(frame: HTMLElement, rect: DOMRect) {
  const clip = scrollClip(frame);
  return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight
    && rect.right > Math.max(0, clip?.left ?? 0) && rect.left < Math.min(innerWidth, clip?.right ?? innerWidth);
}

function pinPhotoUntilDecoded(bitmap: HTMLImageElement, target: HTMLElement, destination: HTMLImageElement) {
  // Move the already decoded image into the gallery so it scrolls with the page while the larger file loads.
  for (const animation of bitmap.getAnimations()) animation.cancel();
  bitmap.removeAttribute("style");
  bitmap.setAttribute("data-product-photo-preview", "");
  bitmap.setAttribute("aria-hidden", "true");
  target.querySelector("[data-product-photo-preview]")?.remove();
  target.append(bitmap);

  const reveal = async () => {
    if (!ready(destination) || !target.contains(bitmap)) return;
    const source = destination.currentSrc;
    try {
      await destination.decode();
    } catch {
      // Keep the preview if a responsive candidate changes or the request fails.
      return;
    }
    if (destination.currentSrc !== source || !target.contains(destination)) return;
    destination.removeEventListener("load", reveal);
    bitmap.remove();
  };

  destination.addEventListener("load", reveal);
  void reveal();
}

function stop(current = flight) {
  if (!current || current !== flight) return;
  flight = undefined;
  clearTimeout(current.timeout);
  current.observer?.disconnect();
  current.lift?.cancel();
  current.animation?.cancel();
  current.details?.removeAttribute("data-product-arrival-pending");
  current.details?.removeAttribute("data-product-departing");
  current.source.removeAttribute("data-product-flight-hidden");
  if (current.direction === "in" && current.target?.isConnected && current.destinationImage && ready(current.image)) {
    pinPhotoUntilDecoded(current.image, current.target, current.destinationImage);
  }
  current.target?.removeAttribute("data-product-flight-hidden");
  current.layer.remove();
  current.veil.remove();
}

function lift(source: HTMLElement, image: HTMLImageElement, journey: Trip, direction: Flight["direction"], carried?: Surface) {
  const start = carried ?? surface(source, image);
  if (!inView(source, start.frame)) return;
  const { frame, art, radius, inset } = start;
  const compact = matchMedia("(max-width: 767px)").matches;
  const layer = document.createElement("div");
  layer.dataset.productFlight = direction;
  layer.toggleAttribute("data-product-flight-compact", compact);
  layer.setAttribute("aria-hidden", "true");
  Object.assign(layer.style, {
    left: `${frame.x}px`, top: `${frame.y}px`, width: `${frame.width}px`, height: `${frame.height}px`,
    borderRadius: `${radius}px`,
  });

  const shadow = document.createElement("div");
  shadow.className = "product-flight-shadow";
  const mat = document.createElement("div");
  mat.className = "product-flight-mat";
  mat.style.backgroundColor = getComputedStyle(source).backgroundColor;
  mat.style.clipPath = clipping(...inset, frame.width, compact ? `${radius}px` : undefined);
  const bitmap = new Image();
  bitmap.alt = "";
  bitmap.src = image.currentSrc;
  Object.assign(bitmap.style, {
    width: `${art.width}px`, height: `${art.height}px`,
    transform: `translate(${art.x - frame.x}px,${art.y - frame.y}px)`,
  });
  mat.append(bitmap);
  layer.append(shadow, mat);
  const veil = document.createElement("div");
  veil.className = "product-flight-veil";
  veil.setAttribute("aria-hidden", "true");
  document.body.append(veil, layer);

  const current: Flight = {
    trip: journey, direction, layer, image: bitmap, source, compact, mat, shadow, veil, start,
    timeout: window.setTimeout(() => {
      if (current === flight && current.direction === "in") delayedArrival = current.trip.to;
      stop(current);
    }, 1850),
  };
  flight = current;
  // Start responding even when the product route is still streaming.
  const show = () => {
    if (current !== flight) return;
    layer.setAttribute("data-product-flight-ready", "");
    source.setAttribute("data-product-flight-hidden", "");
    veil.style.opacity = ".42";
    if (direction === "in") {
      const scale = compact ? 1.055 : 1.045;
      const centerOffset = (innerWidth / 2 - (frame.x + frame.width / 2)) * .12;
      const x = Math.max(-16, Math.min(16, centerOffset)) - frame.width * (scale - 1) / 2;
      const y = -(compact ? 8 : 12) - frame.height * (scale - 1) / 2;
      // Give the tap visible movement now, while the destination streams.
      const prepare: KeyframeAnimationOptions = { duration: 1650, easing: liftEase, fill: "forwards" };
      current.lift = layer.animate([
        { transform: "translate(0px,0px) scale(1)" },
        { transform: `translate(${x}px,${y}px) scale(${scale})` },
      ], prepare);
      shadow.animate([{ opacity: 0 }, { opacity: compact ? .13 : .20 }], prepare);
    }
  };
  if (bitmap.complete && bitmap.naturalWidth) show();
  else void bitmap.decode().then(show, () => stop(current));
  return current;
}

const mix = (from: number, to: number, step: number) => from + (to - from) * step;

function playFlight(current: Flight, end: Surface) {
  const { start, layer, image, veil, shadow, compact } = current;
  // Read the visible geometry before cancelling the lift so the main flight can take over mid-motion.
  const raised = layer.getBoundingClientRect();
  const raisedArt = image.getBoundingClientRect();
  const raisedScale = raised.width / start.frame.width;
  const initialShadow = Number(getComputedStyle(shadow).opacity);
  const initialVeil = Number(getComputedStyle(veil).opacity);
  current.lift?.cancel();

  // The mask changes aspect; the bitmap underneath stays at its original proportions.
  // Sample both together so the same curve and the same crop run in either direction.
  const bounds: Keyframe[] = [];
  const crops: Keyframe[] = [];
  const artwork: Keyframe[] = [];
  const shadows: Keyframe[] = [];
  const intervals = compact ? 10 : 16;
  for (let index = 0; index <= intervals; index++) {
    const step = index / intervals;
    const interpolate = (a: number, b: number) => mix(a, b, step);
    const width = interpolate(raised.width, end.frame.width);
    const height = interpolate(raised.height, end.frame.height);
    const x = interpolate(raised.x, end.frame.x);
    const y = interpolate(raised.y, end.frame.y);
    const scaleX = width / start.frame.width;
    const scaleY = height / start.frame.height;
    // Keep the lift and shadow from changing speed abruptly at either edge of the trip.
    const lift = Math.sin(Math.PI * step) ** 2;
    const settle = 1 - step * step * (3 - 2 * step);
    const arc = -(compact ? 4 : 7) * lift;
    const radius = interpolate(start.radius * raisedScale, end.radius);
    const corners = `${radius / scaleX}px / ${radius / scaleY}px`;
    bounds.push({
      transform: `translate(${x - start.frame.x}px,${y - start.frame.y + arc}px) scale(${scaleX},${scaleY})`,
      ...(compact ? {} : { borderRadius: corners }),
    });
    crops.push({
      clipPath: clipping(interpolate(start.inset[0] * raisedScale, end.inset[0]), interpolate(start.inset[1] * raisedScale, end.inset[1]), width, compact ? corners : undefined),
    });
    const artX = interpolate(raisedArt.x, end.art.x);
    const artY = interpolate(raisedArt.y, end.art.y);
    const zoom = interpolate(raisedArt.width, end.art.width) / start.art.width;
    artwork.push({
      transform: `translate(${(artX - x) / scaleX}px,${(artY - y) / scaleY}px) scale(${zoom / scaleX},${zoom / scaleY})`,
    });
    shadows.push({ opacity: initialShadow * settle + (compact ? .25 : .44) * lift });
  }
  const duration = compact ? 390 : 620;
  const options: KeyframeAnimationOptions = { duration, easing: current.lift ? handoffEase : travelEase, fill: "both" };
  current.animation = layer.animate(bounds, options);
  if (compact || start.inset.some(Boolean) || end.inset.some(Boolean)) current.mat.animate(crops, options);
  image.animate(artwork, options);
  shadow.animate(shadows, options);
  veil.animate([{ opacity: initialVeil }, { opacity: 0 }], options);

  if (current.direction === "in" && current.details) {
    current.details.style.setProperty("--product-travel-time", `${duration}ms`);
    current.details.removeAttribute("data-product-arrival-pending");
    current.details.setAttribute("data-product-arrived", "");
  }
  return current.animation.finished;
}

function alignProductGallery(target: HTMLElement, details: HTMLElement | undefined, compact: boolean) {
  const measured = target.getBoundingClientRect();
  if (!compact) {
    if (measured.top < 0 || !inView(target, measured)) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    return;
  }

  const headerBottom = document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0;
  const dock = details?.querySelector(".pdp-purchase")?.getBoundingClientRect();
  const bottom = (dock?.height ? dock.top : innerHeight) - 12;
  const top = headerBottom + 12;
  // Preserve the stories above the gallery whenever there is room for the whole photo.
  if (measured.top < top || measured.bottom > bottom) {
    const earliest = scrollY + measured.bottom - bottom;
    const latest = scrollY + measured.top - top;
    window.scrollTo({ top: Math.max(0, Math.min(earliest, latest)), left: 0, behavior: "instant" });
  }
}

async function land(current: Flight, target: HTMLElement, photo: HTMLImageElement) {
  if (current.target) return;
  current.target = target;
  current.destinationImage = photo;
  clearTimeout(current.timeout);
  current.timeout = window.setTimeout(() => stop(current), 3500);
  target.setAttribute("data-product-flight-hidden", "");
  try {
    await current.image.decode();
  } catch {
    stop(current);
    return;
  }
  // Let the router and browser settle their navigation/scroll restoration first.
  await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  if (flight !== current) return;
  if (current.direction === "in") alignProductGallery(target, current.details, current.compact);
  const end = target.getBoundingClientRect();
  if (!target.isConnected || !inView(target, end)) {
    stop(current);
    return;
  }

  const finished = playFlight(current, surface(target, photo, current.image));
  const destinationReady = current.direction === "out" ? photo.decode().catch(() => undefined) : undefined;
  void Promise.all([finished, destinationReady]).then(() => stop(current), () => stop(current));
}

function supported() {
  return typeof Element.prototype.animate === "function" && !matchMedia(reducedMotion).matches;
}

export function startProductTransition(link: HTMLAnchorElement | null, from = route(location.href)) {
  delayedArrival = undefined;
  stop();
  if (!link || !supported()) return;

  const to = route(link.href);
  const frame = link.querySelector<HTMLElement>(frameSelector);
  if (!frame || from === to) return;
  const photo = frame.querySelector<HTMLImageElement>("img[data-product-image-id]");
  if (!ready(photo) || !photo.dataset.productImageId) return;

  const section = sectionOf(link);
  const journey: Trip = {
    from, to, imageId: photo.dataset.productImageId,
    section, occurrence: matchingCards(to, section).indexOf(link),
    scrollX: scrollX, scrollY: scrollY, railScroll: link.closest(railSelector)?.scrollLeft ?? 0,
  };
  if (lift(frame, photo, journey, "in")) {
    const previous = trips.findIndex((item) => item.from === from && item.to === to);
    if (previous >= 0) trips.splice(previous, 1);
    trips.unshift(journey);
    // Keep recent card origins across journeys through related products.
    if (trips.length > 12) trips.pop();
  }
}

export function incomingProductImage(path: string) {
  return flight?.direction === "in" && flight.trip.to === route(path) ? flight.trip.imageId : undefined;
}

export function finishProductTransition(gallery: HTMLElement | null) {
  const current = flight;
  const path = gallery?.dataset.productGallery;
  if (!gallery || !path) return;
  const frame = gallery.querySelector<HTMLElement>(".pdp-gallery-image");
  if (!current && delayedArrival === route(path)) {
    delayedArrival = undefined;
    if (frame) requestAnimationFrame(() => {
      if (frame.isConnected && route(location.href) === route(path)) {
        alignProductGallery(frame, gallery, matchMedia("(max-width: 767px)").matches);
      }
    });
    return;
  }
  if (!current || !incomingProductImage(path)) return;
  const image = findImage(frame ?? undefined, current.trip.imageId);
  if (!frame || !image) return stop(current);
  current.details = gallery;
  gallery.setAttribute("data-product-arrival-pending", "");
  void land(current, frame, image);
}

function onHistoryNavigation() {
  delayedArrival = undefined;
  const interrupted = flight;
  if (!trips.length || !supported()) return stop();
  const destination = route(location.href);
  const gallery = Array.from(document.querySelectorAll<HTMLElement>(gallerySelector))
    .find((element) => element.getClientRects().length);
  const productPath = gallery?.dataset.productGallery;
  const journey = productPath && trips.find((item) => item.from === destination && item.to === route(productPath));
  if (!journey) {
    stop();
    for (const item of trips) {
      if (item.to !== destination) continue;
      const card = matchingCards(item.to, item.section)[item.occurrence];
      if (!card?.getClientRects().length) continue;
      startProductTransition(card, item.from);
      break;
    }
    return;
  }
  const image = findImage(gallery, journey.imageId);
  const frame = image?.closest<HTMLElement>(".pdp-gallery-image");
  if (!frame) return stop();
  const preview = frame.querySelector<HTMLImageElement>("[data-product-photo-preview]");
  let visible = ready(preview) ? preview : image;
  let carried: Surface | undefined;
  if (interrupted?.trip === journey && interrupted.target === frame && ready(interrupted.image)) {
    visible = interrupted.image;
    const { layer, start } = interrupted;
    const rect = layer.getBoundingClientRect();
    const radius = interrupted.compact
      ? getComputedStyle(interrupted.mat).clipPath.split("round ")[1]
      : getComputedStyle(layer).borderTopLeftRadius;
    carried = {
      frame: rect,
      art: interrupted.image.getBoundingClientRect(),
      radius: (parseFloat(radius ?? "") || 0) * rect.width / start.frame.width,
      inset: [0, 0],
    };
  }
  if (!ready(visible)) return stop();
  stop();
  const current = lift(frame, visible, journey, "out", carried);
  if (!current) return;
  current.details = gallery;
  gallery?.setAttribute("data-product-departing", "");
  const main = document.getElementById("main");
  if (!main) return stop(current);

  let target: HTMLElement | null = null;
  const findCard = () => {
    const link = matchingCards(journey.to, journey.section)[journey.occurrence];
    const candidate = link?.querySelector<HTMLElement>(frameSelector);
    if (!candidate || !candidate.getClientRects().length) return;
    if (candidate !== target) {
      target = candidate;
      const rail = target.closest(railSelector);
      rail?.scrollTo({ left: journey.railScroll, behavior: "instant" });
      window.scrollTo({ left: journey.scrollX, top: journey.scrollY, behavior: "instant" });
    }
    const photo = findImage(target, journey.imageId);
    if (photo) {
      current.observer?.disconnect();
      void land(current, target, photo);
    }
  };
  current.observer = new MutationObserver(findCard);
  current.observer.observe(main, { childList: true, subtree: true });
  findCard();
}

export function watchProductTransitions() {
  const cancel = () => stop();
  let width = innerWidth;
  const onResize = () => {
    // Mobile browser bars change the height while scrolling without changing the layout width.
    if (innerWidth !== width) stop();
    width = innerWidth;
  };
  const preference = matchMedia(reducedMotion);
  window.addEventListener("popstate", onHistoryNavigation, true);
  window.addEventListener("pagehide", cancel);
  window.addEventListener("resize", onResize);
  window.addEventListener("wheel", cancel, { passive: true });
  window.addEventListener("pointerdown", cancel, { passive: true });
  preference.addEventListener("change", cancel);
  return () => {
    window.removeEventListener("popstate", onHistoryNavigation, true);
    window.removeEventListener("pagehide", cancel);
    window.removeEventListener("resize", onResize);
    window.removeEventListener("wheel", cancel);
    window.removeEventListener("pointerdown", cancel);
    preference.removeEventListener("change", cancel);
    stop();
  };
}
