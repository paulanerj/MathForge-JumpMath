import {logicalSize} from './CanvasSurface';
/**
 * PLATFORM HIT GEOMETRY & VIEWPORT COORDINATE AUTHORITY (R1)
 *
 * Implements the semantic invariant:
 * VISIBLE PLATFORM BODY ≈ MINIMUM INTERACTION GEOMETRY
 *
 * Guarantees:
 * 1. Touching or clicking ANY visible pixel of the selectable platform selects that platform.
 * 2. Hit geometry is derived from authoritative platform shape definitions.
 * 3. Visible label backing is included; glyph bounds never restrict the platform body.
 * 4. Modest centralized touch tolerance for mobile accessibility.
 * 5. Deterministic overlap resolution: visual-body containment strictly takes precedence
 *    over tolerance-only containment, with distance to center tie-breaking.
 */

import { Platform } from '../types';
import type { RealmSpec } from '../visual/realms';
import { PLATFORM_HALF_WIDTH, PLATFORM_LABEL_BACKING, PLATFORM_OUTLINE_WIDTH, platformParts, partBounds, containsPart } from './PlatformShape';

export interface PlatformVisualBounds {
  shape: RealmSpec['platform'];
  centerX: number;
  centerY: number;
  width: number;
  height: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface PlatformHitResult {
  isInsideVisualBody: boolean;
  isInsideTolerance: boolean;
  distToCenter: number;
  bounds: PlatformVisualBounds;
}

/** All rendered and hit geometry derives from the same local-space primitives. */
export const VISUAL_PLATFORM_HW = PLATFORM_HALF_WIDTH;

export function getPlatformVisualBounds(platform: Platform, shape: RealmSpec['platform']): PlatformVisualBounds {
  const parts = [...platformParts(shape).map(partBounds), partBounds(PLATFORM_LABEL_BACKING)];
  const stroke = PLATFORM_OUTLINE_WIDTH / 2;
  const minX = platform.x + Math.min(...parts.map(p=>p.minX)) - stroke;
  const maxX = platform.x + Math.max(...parts.map(p=>p.maxX)) + stroke;
  const minY = platform.y + Math.min(...parts.map(p=>p.minY)) - stroke;
  const maxY = platform.y + Math.max(...parts.map(p=>p.maxY)) + stroke;
  return {shape, centerX:(minX+maxX)/2, centerY:(minY+maxY)/2, width:maxX-minX,height:maxY-minY,minX,maxX,minY,maxY};
}

export function testPlatformHit(worldX:number, worldY:number, platform:Platform, shape:RealmSpec['platform'], touchTolerance=8):PlatformHitResult {
  const dx=worldX-platform.x, dy=worldY-platform.y;
  const hit=(extra:number)=>platformParts(shape).some(p=>containsPart(p,dx,dy,PLATFORM_OUTLINE_WIDTH/2+extra)) || containsPart(PLATFORM_LABEL_BACKING,dx,dy,extra);
  const isInsideVisualBody=hit(0);
  return {isInsideVisualBody,isInsideTolerance:isInsideVisualBody||hit(Math.max(0,touchTolerance)),distToCenter:Math.hypot(dx,dy),bounds:getPlatformVisualBounds(platform,shape)};
}

/**
 * Converts screen client coordinates (from mouse or touch event) to exact
 * canvas local coordinates, accounting for CSS object-fit: contain scaling and letterboxing.
 */
export function clientToCanvasCoords(
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number
): { lx: number; ly: number; inBounds: boolean } {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) {
    return { lx: 0, ly: 0, inBounds: false };
  }

  const canvasW = logicalSize(canvas).width || 500;
  const canvasH = logicalSize(canvas).height || 800;

  // CSS object-fit: contain centers the actual image inside its element.
  const scale = Math.min(rect.width / canvasW, rect.height / canvasH);
  const lx = (clientX - rect.left - (rect.width - canvasW * scale) / 2) / scale;
  const ly = (clientY - rect.top - (rect.height - canvasH * scale) / 2) / scale;
  const inBounds = lx >= 0 && lx <= canvasW && ly >= 0 && ly <= canvasH;

  return { lx, ly, inBounds };
}

/**
 * Resolves platform selection deterministically from candidate hit results.
 * Rule:
 * 1. Visual-body containment strictly takes precedence over tolerance-only containment.
 * 2. If multiple platforms hit visual body (or multiple in tolerance), pick closest to center.
 * 3. Platform ID serves as final deterministic tie-breaker.
 */
export function resolvePlatformSelection(
  candidates: { platform: Platform; hit: PlatformHitResult }[]
): { platform: Platform; hit: PlatformHitResult } | null {
  const valid = candidates.filter((c) => c.hit.isInsideTolerance);
  if (valid.length === 0) return null;

  valid.sort((a, b) => {
    // Priority 1: Visual body containment
    if (a.hit.isInsideVisualBody && !b.hit.isInsideVisualBody) return -1;
    if (!a.hit.isInsideVisualBody && b.hit.isInsideVisualBody) return 1;

    // Priority 2: Distance to platform center
    const distDiff = a.hit.distToCenter - b.hit.distToCenter;
    if (Math.abs(distDiff) > 0.001) return distDiff;

    // Priority 3: Deterministic platform ID tie-breaker
    return a.platform.id.localeCompare(b.platform.id);
  });

  return valid[0];
}
