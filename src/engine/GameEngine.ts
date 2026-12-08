import type {EncounterProfile} from '../adventure/EncounterProfile';
import {WorldContinuity} from '../session/WorldContinuity';
import {AdventureRuntime,type AdventureVariant} from '../adventure/AdventureRules';
import {logicalSize,prepareCanvas,unregisterCanvas} from './CanvasSurface';
import { PresentationTrack } from '../composer/PresentationTrack';
import { FixedStepClock } from './FixedStepClock';
import { frameAction } from './ActionFraming';
import { FrameProfiler } from '../debug/FrameProfiler';
import { GameState, LevelSchema, Platform } from '../types';
import { ZyxConfig, DEFAULT_ZYX_CONFIG, WaveConfig } from '../config';
import { PlatformManager } from './PlatformManager';
import { Camera } from './Camera';
import { Renderer } from './Renderer';
import { MorticianAPI } from './MorticianAPI';
import { SoundEngine } from '../audio/SoundEngine';
import { PersonaController } from './PersonaController';
import { LEVEL_DATABASE, CAMPAIGN_SECTORS } from './LevelDatabase';
import { MathChallengeEngine } from '../math/MathChallengeEngine';
import { MathChallenge } from '../math/mathTypes';
import { ChallengeTrace, CommitmentSource } from '../evidence/challengeTrace';
import { derivePlasmaPresentation, PLASMA_LAB_GAPS, PlasmaLabState, PlasmaPresentation } from './plasmaPresentation';
import { telemetry } from '../debug/DevelopmentTelemetry';
import { realmForLevel } from '../visual/realms';
import {
  clientToCanvasCoords,
  testPlatformHit,
  resolvePlatformSelection,
  getPlatformVisualBounds,
  VISUAL_PLATFORM_HW,
  PlatformVisualBounds,
} from './PlatformHitGeometry';

export class GameEngine {
  config: ZyxConfig;
  state: GameState;
  platformManager: PlatformManager;
  camera: Camera;
  renderer: Renderer;
  mortician: MorticianAPI;
  audio: SoundEngine;
  persona: PersonaController;
  mathEngine: MathChallengeEngine;
  challengeTrace: ChallengeTrace;

  levelIndex = 0;
  correctInRow = 0;
  get WIN_CONDITION(): number {
    return this.config.gameplay.winCondition;
  }

  onLevelComplete?: () => void;
  onContinuationReady?:()=>void;
  /** Dev-only. Commercial play leaves this false. */
  plasmaProbe = false;
  /** Probe-only. Freezes simulation so player and camera can be moved alone. */
  plasmaFrozen = false;
  private plasmaStep = false;
  queuedThermal: number | null = null;
  lastThermal = -1;
  thermalLabel = '';
  heat = 0;
  /** Seconds after plasma recovery during which the existing front cannot advance. */
  plasmaShield = 0;
  /** 0 = reforming, 1 = fully present. */
  reformT = 1;
  private safePose = { x: 0, y: 0, row: 0, val: 0 };
  private heatEmit = 0;
  /** Value to restore if a correct jump dies before landing. Not a second math state. */
  private travelPreview: number | null = null;

  targetPlatform: Platform | null = null;
  particles: any[] = [];
  lastTime = performance.now();
  animationFrameId: number | null = null;
  loopInstanceId = 0;
  private calibrationFrozen = false;
  private completionPosted = false;
  private readonly clock = new FixedStepClock();
  readonly profiler = new FrameProfiler();
  readonly presentation = new PresentationTrack();
  connectedJourney=false;
  spatialContinuity=false;
  readonly continuity=new WorldContinuity();
  worldOrigin={x:0,y:0};
  /** Presentation-only scene recentering, from the prior origin to the new anchor. */
  private previousSceneOrigin:{x:number;y:number}|null=null;
  sceneOrigin(){const origin=this.previousSceneOrigin;if(!origin)return this.worldOrigin;const u=Math.min(1,this.presentation.timeMs/1400),v=u*u*(3-2*u);return {x:origin.x+(this.worldOrigin.x-origin.x)*v,y:origin.y+(this.worldOrigin.y-origin.y)*v};}
  sceneProgress(){const local=Math.min(1,this.state.zyx.currentRow/this.WIN_CONDITION);return this.adventure?.variant==='universe'&&this.spatialContinuity?Math.max(local,this.continuity.landmarks.length?1:0):local;}
  /** Only a completed level may open the next anchored route. */
  prepareContinuation(nextId:string){if(!this.spatialContinuity||this.state.status!=='level_complete')return false;const ok=this.continuity.begin(this.state.schema.id,nextId,this.state.zyx,this.camera);if(ok){this.presentation.signal('awakening');if(this.adventure?.variant==='universe'&&CAMPAIGN_SECTORS.some(s=>s.levels.at(-1)?.id===this.state.schema.id))this.presentation.signal('sectorAwakening');}return ok;}
  readonly restoredWorlds=new Set<string>();
  adventure?:AdventureRuntime;
  enableAdventure(variant:AdventureVariant='classic',profile?:EncounterProfile){if(this.adventure)return;if((variant==='branching'||variant==='universe'||variant==='terrain'||variant==='gravity')&&(this.state.zyx.currentRow!==0||this.state.zyx.jumping||this.state.score!==0))throw Error('Branching requires a fresh level');this.adventure=new AdventureRuntime(variant,profile);if(this.adventure.branching){this.mathEngine.setRouteAware(true);this.mathEngine.setDivergentRoutes(variant==='universe');this.init();}}

  private visibilityPaused = false;
  private lastPerfReport = 0;
  private readonly onVisibilityChange = () => {
    this.visibilityPaused = typeof document !== 'undefined' && document.visibilityState === 'hidden';
    this.lastTime = performance.now();
    this.clock.reset();
    if (this.visibilityPaused) this.audio.suspend();
    else this.audio.resume();
  };

  setCalibrationFrozen(frozen: boolean) {
    this.calibrationFrozen = frozen;
    this.clock.reset();
    if (!frozen) this.lastTime = performance.now();
  }

  isCalibrationFrozen(): boolean {
    return this.calibrationFrozen;
  }

  start() {
    if (this.animationFrameId === null) {
      this.loopInstanceId++;
      console.log(`[GameEngine] start() called. Spawning loop instance ${this.loopInstanceId}`);
      this.lastTime = performance.now();
      this.clock.reset();
      this.visibilityPaused = typeof document !== 'undefined' && document.visibilityState === 'hidden';
      if (typeof document !== 'undefined') document.addEventListener?.('visibilitychange', this.onVisibilityChange);
      this.animationFrameId = requestAnimationFrame(this.loop);
    }
  }

  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement, initialSchema?: LevelSchema, config: ZyxConfig = DEFAULT_ZYX_CONFIG, mathEngine?: MathChallengeEngine, private readonly random:()=>number=()=>Math.random()) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.config = config;
    const schema = initialSchema || LEVEL_DATABASE[0];
    this.state = {
      status: 'playing',
      score: 0,
      activeLevelId: schema.id,
      timeLeft: this.config.gameplay.turnTimeLimit,
      kilonovaDist: 100,
      flowState: false,
      combo: 0,
      hitstop: 0,
      impactFlash: 0,
      chromaSplit: 0,
      shake: 0,
      timeScale: 1.0,
      schema,
      zyx: {
        x: 0, y: 0, currentRow: 0, jumping: false,
        start: { x: 0, y: 0 }, target: { x: 0, y: 0 },
        t: 0, sx: 1, sy: 1, rot: 0, val: 0, mood: 'content', trail: [],
      },
    };
    this.platformManager = new PlatformManager(this.config.platform);
    this.camera = new Camera(this.config.camera);
    this.renderer = new Renderer(this.config);
    this.mortician = new MorticianAPI(this.config.catastrophe,random);
    this.audio = new SoundEngine();
    this.persona = new PersonaController(random);
    this.mathEngine = mathEngine || new MathChallengeEngine();
    this.challengeTrace = new ChallengeTrace();
    this.init();
  }

  init() {
    this.presentation.reset();
    this.adventure?.reset();
    this.challengeTrace.reset();
    this.platformManager.reset();
    const session = this.mathEngine.initializeSession(this.state.schema, this.adventure?.terrain?this.WIN_CONDITION:this.config.platform.initialSpawnRows);
    this.state.zyx.val = session.initialZyxVal;
    for (const item of session.initialChallenges) {
      this.platformManager.spawnRow(
        item.rowIdx,
        this.state.schema.progressionVector,
        item.challenge.options,
        item.challenge.id,
        item.challenge.sequenceStateAfter as number
      );
      this.noteSpawned(item.challenge, item.rowIdx, 'initial-burst');
    }
    this.state.timeLeft = this.config.gameplay.turnTimeLimit;
    this.initializePlasmaForNewLevel();
    this.initializeGravityAnchor();
    this.captureSafePose();
    telemetry.recordEvent('LEVEL', 'level_initialized', {
      levelId: this.state.schema.id,
      mode: this.state.schema.mathConfig.mode,
      initialZyxVal: session.initialZyxVal,
    });
  }

  /** Browser input uses the projection of the last actually presented frame. */
  handleRenderedInput(clientX:number,clientY:number):void {
    const p=this.renderer.lastWorldProjection;
    if(!p || p.width!==logicalSize(this.canvas).width || p.height!==logicalSize(this.canvas).height)return;
    this.handleInput(clientX,clientY,p);
  }

  handleInput(clientX: number, clientY: number, projection?: {x:number;y:number;shakeX:number;shakeY:number}) {
    if (this.calibrationFrozen || this.visibilityPaused) return;
    if (!this.audio.ctx || this.audio.ctx.state === 'suspended') {
      this.audio.init();
      this.audio.play('world.enter');
    }
    if (this.state.status !== 'playing') {
      telemetry.recordEvent('PLATFORM', 'platform_selection_blocked', {
        reason: 'game_status_not_playing',
        status: this.state.status,
      });
      return;
    }
    if (this.state.zyx.jumping || this.state.zyx.bouncing || this.state.zyx.falling) {
      telemetry.recordEvent('PLATFORM', 'platform_selection_blocked', {
        reason: 'player_in_motion',
        jumping: this.state.zyx.jumping,
        bouncing: this.state.zyx.bouncing,
        falling: this.state.zyx.falling,
      });
      return;
    }

    const { lx, ly, inBounds } = clientToCanvasCoords(this.canvas, clientX, clientY);
    if (!inBounds) return;
    const worldX = lx - logicalSize(this.canvas).width / 2 + (projection?.x ?? this.camera.x) - (projection?.shakeX ?? 0);
    const worldY = ly - logicalSize(this.canvas).height / 2 + (projection?.y ?? this.camera.y) - (projection?.shakeY ?? 0);

    telemetry.recordEvent('INPUT', 'platform_pointer_received', {
      clientX,
      clientY,
      lx,
      ly,
      inBounds,
      worldX,
      worldY,
      camera: { x: this.camera.x, y: this.camera.y },
    });

    const actionableRow = this.state.zyx.currentRow + 1;
    const candidates = this.platformManager.platforms.filter(
      (p) => p.rowIdx === actionableRow && !p.shattered
    );

    const shape = realmForLevel(this.state.schema.theme).platform;

    telemetry.recordEvent('PLATFORM', 'platform_hit_test', {
      pointer: { worldX, worldY },
      actionableRow,
      candidateCount: candidates.length,
      shape,
      camera: { x: this.camera.x, y: this.camera.y },
    });

    const tested = candidates.map((p) => ({
      platform: p,
      hit: testPlatformHit(worldX, worldY, p, shape, 8),
    }));

    const resolved = resolvePlatformSelection(tested);

    if (resolved) {
      telemetry.recordEvent('PLATFORM', 'platform_hit', {
        platformId: resolved.platform.id,
        rowIdx: resolved.platform.rowIdx,
        isInsideVisualBody: resolved.hit.isInsideVisualBody,
        distToCenter: resolved.hit.distToCenter,
        visualBounds: resolved.hit.bounds,
      });
      telemetry.recordEvent('PLATFORM', 'platform_selection', {
        platformId: resolved.platform.id,
        rowIdx: resolved.platform.rowIdx,
        val: resolved.platform.val,
        isCorrect: resolved.platform.isCorrect,
      });
      this.executeJump(resolved.platform);
    } else {
      telemetry.recordEvent('PLATFORM', 'platform_hit_miss', {
        pointer: { worldX, worldY },
        actionableRow,
        candidateCount: candidates.length,
      });
    }
  }

  evaluateActionableRowFraming(): {
    currentRowBounds: { minX: number; maxX: number };
    nextRowBounds: { minX: number; maxX: number };
    isFramedCorrectly: boolean;
    clippingReason?: string;
  } {
    const rawPv = this.state.schema.progressionVector;
    const mag = Math.hypot(rawPv.x, rawPv.y) || 1;
    const pv = { x: rawPv.x / mag, y: rawPv.y / mag };
    const rowStepX = pv.x * this.platformManager.gapY;
    const ox = -pv.y;
    const gapX = this.platformManager.gapX;
    const hw = VISUAL_PLATFORM_HW;

    const currentRow = this.state.zyx.currentRow;
    const nextRow = currentRow + 1;

    // Current row screen bounds (if currentRow > 0)
    let currentMinX = 250;
    let currentMaxX = 250;
    if (currentRow > 0) {
      const baseX_A = currentRow * rowStepX;
      const c1 = 250 - this.camera.x + (baseX_A - ox * gapX);
      const c3 = 250 - this.camera.x + (baseX_A + ox * gapX);
      currentMinX = Math.min(c1, c3) - hw;
      currentMaxX = Math.max(c1, c3) + hw;
    }

    // Next row screen bounds
    const baseX_B = nextRow * rowStepX;
    const n1 = 250 - this.camera.x + (baseX_B - ox * gapX);
    const n2 = 250 - this.camera.x + baseX_B;
    const n3 = 250 - this.camera.x + (baseX_B + ox * gapX);
    const nextMinX = Math.min(n1, n2, n3) - hw;
    const nextMaxX = Math.max(n1, n2, n3) + hw;
    const minCenter = Math.min(n1, n2, n3);
    const maxCenter = Math.max(n1, n2, n3);

    let isFramedCorrectly = true;
    let clippingReason: string | undefined;

    if (minCenter < 20 || maxCenter > 480) {
      isFramedCorrectly = false;
      clippingReason = `Next-row answer center outside readable viewport: minCenter=${minCenter.toFixed(1)}, maxCenter=${maxCenter.toFixed(1)}`;
    }

    telemetry.recordEvent('PLATFORM', 'actionable_row_evaluated', {
      levelId: this.state.schema.id,
      rowIdx: currentRow,
      nextRowIdx: nextRow,
      progressionVector: rawPv,
      camera: { x: this.camera.x, y: this.camera.y },
      viewport: { width: logicalSize(this.canvas).width, height: logicalSize(this.canvas).height },
      currentRowBounds: { minX: currentMinX, maxX: currentMaxX },
      nextRowBounds: { minX: nextMinX, maxX: nextMaxX },
      isFramedCorrectly,
    });

    if (!isFramedCorrectly) {
      telemetry.recordEvent('PLATFORM', 'actionable_row_clipped', {
        levelId: this.state.schema.id,
        rowIdx: currentRow,
        reason: clippingReason,
        nextRowBounds: { minX: nextMinX, maxX: nextMaxX },
      });
    }

    return {
      currentRowBounds: { minX: currentMinX, maxX: currentMaxX },
      nextRowBounds: { minX: nextMinX, maxX: nextMaxX },
      isFramedCorrectly,
      clippingReason,
    };
  }

  private hintActive(): boolean {
    const max = this.config.gameplay.turnTimeLimit;
    if (max <= 0) return false;
    return this.state.timeLeft / max <= this.config.gameplay.hintTimeRatio;
  }

  private placeWave(y: number): void {
    if (!this.state.wave) return;
    this.state.wave.y = y;
    this.state.wave.hit = false;
    this.state.wave.speed = this.config.wave.plasmaVerticalSpeed ?? this.config.wave.baseSpeed;
  }

  private syncPursuitPresentation(): void {
    const presentation = this.plasmaPresentation();
    if (!presentation) return;
    this.state.kilonovaDist = presentation.distance100;
  }

  plasmaPresentation(): PlasmaPresentation | null {
    if (!this.state.wave) return null;
    const spawnDist = this.config.wave.plasmaStartDistance ?? this.config.wave.spawnDistanceBehind;
    return derivePlasmaPresentation({
      waveY: this.state.wave.y,
      playerY: this.state.zyx.y,
      cameraY: this.camera.y,
      viewportHeight: logicalSize(this.canvas).height,
      spawnDistance: spawnDist,
      collisionDistance: this.config.wave.proximityCollisionDist,
      warningDistance: this.config.wave.warningDistance,
    });
  }

  /** Lab placement. Not a gameplay writer. Refused outside the probe. */
  inspectPlasma(stateOrGap: PlasmaLabState | number): void {
    if (!this.plasmaProbe || !this.state.wave) return;
    this.plasmaFrozen = true;
    const gap = typeof stateOrGap === 'number'
      ? stateOrGap
      : (PLASMA_LAB_GAPS[stateOrGap] ?? (this.config.wave.plasmaStartDistance ?? this.config.wave.spawnDistanceBehind));
    this.placeWave(this.state.zyx.y + gap);
    this.state.status = 'playing';
    this.syncPursuitPresentation();
  }

  playPlasmaPursuit(): void {
    if (!this.plasmaProbe) return;
    this.plasmaFrozen = false;
  }

  resetPlasmaLab(): void {
    if (!this.plasmaProbe) return;
    this.plasmaFrozen = true;
    this.state.zyx.y = 0;
    this.state.zyx.x = 0;
    this.camera.y = -this.config.camera.targetOffsetY;
    this.camera.x = 0;
    this.initializePlasmaForNewLevel();
  }

  testNewLevelEntrance(): void {
    if (!this.plasmaProbe) return;
    this.state.zyx.y = 0;
    this.state.zyx.x = 0;
    this.camera.y = -this.config.camera.targetOffsetY;
    this.camera.x = 0;
    this.initializePlasmaForNewLevel();
    this.plasmaFrozen = false;
    this.state.status = 'playing';
  }

  freezePlasmaTime(): void {
    if (!this.plasmaProbe) return;
    this.plasmaFrozen = true;
  }

  moveLabPlayer(direction: 1 | -1): void {
    if (!this.plasmaProbe) return;
    this.plasmaFrozen = true;
    this.state.zyx.y += direction * 80;
  }

  moveLabCamera(direction: 1 | -1): void {
    if (!this.plasmaProbe) return;
    this.plasmaFrozen = true;
    this.camera.y += direction * 80;
  }

  advancePlasmaTime(dt = 1 / 60): void {
    if (!this.plasmaProbe) return;
    this.plasmaStep = true;
    this.update(dt);
    this.plasmaStep = false;
  }

  updateWaveConfig(waveOverrides: Partial<WaveConfig>): void {
    this.config = {
      ...this.config,
      wave: {
        ...this.config.wave,
        ...waveOverrides,
      },
    };
    if (this.state.wave) {
      if (waveOverrides.plasmaVerticalSpeed !== undefined) {
        this.state.wave.speed = waveOverrides.plasmaVerticalSpeed;
      } else if (waveOverrides.baseSpeed !== undefined) {
        this.state.wave.speed = waveOverrides.baseSpeed;
      }
    }
  }

  calculateNewLevelEntranceY(): number {
    const delay = this.config.wave.plasmaEntranceDelaySeconds ?? 2.5;
    const speed = this.config.wave.plasmaVerticalSpeed ?? this.config.wave.baseSpeed;
    const viewportHeight = logicalSize(this.canvas).height || 800;
    const initialCameraY = -this.config.camera.targetOffsetY;
    return this.worldOrigin.y + (viewportHeight / 2) + initialCameraY + (speed * delay);
  }

  initializePlasmaForNewLevel(): void {
    const initialWaveY = this.calculateNewLevelEntranceY();
    const speed = this.config.wave.plasmaVerticalSpeed ?? this.config.wave.baseSpeed;
    if (!this.state.wave) {
      this.state.wave = {
        y: initialWaveY,
        speed,
        hit: false,
      };
    } else {
      this.placeWave(initialWaveY);
    }
    this.syncPursuitPresentation();
  }

  recoverPlasmaAfterPlayerDeath(): void {
    if (this.state.wave) {
      const delay = this.config.wave.plasmaEntranceDelaySeconds ?? 2.5;
      const speed = this.config.wave.plasmaVerticalSpeed ?? this.config.wave.baseSpeed;
      const viewportHeight = logicalSize(this.canvas).height || 800;
      const spawnDist = (viewportHeight / 2) - this.config.camera.targetOffsetY + (speed * delay);
      this.placeWave(this.state.zyx.y + spawnDist);
    }
    this.syncPursuitPresentation();
  }

  private waveGap(): number | null {
    if (!this.state.wave) return null;
    return this.state.wave.y - this.state.zyx.y;
  }

  private noteSpawned(challenge: MathChallenge, rowIdx: number, commitment: CommitmentSource): void {
    this.challengeTrace.noteSpawn({
      challengeId: challenge.id,
      rowIdx,
      modeId: String(challenge.modeId),
      requested: { ...this.state.schema.mathConfig },
      correctAnswer: challenge.correctAnswer,
      options: challenge.options.map((o) => ({
        id: o.id,
        value: o.value,
        isCorrect: o.isCorrect,
        errorModel: o.errorModel,
      })),
      commitment,
      attemptsBeforeGenerate: this.challengeTrace.attempts().length,
    });
  }

  executeJump(platform: Platform) {
    if (this.state.zyx.jumping || this.state.zyx.bouncing || this.state.zyx.falling || this.state.status !== 'playing') return;
    if (platform.rowIdx <= this.state.zyx.currentRow) return;
    if(this.adventure?.world&&(platform.rowIdx!==this.state.zyx.currentRow+1||platform.shattered||!this.platformManager.platforms.includes(platform)))return;
    if(this.adventure?.gravity&&!this.adventure.gravityReachable(this,platform)){this.adventure.beginFall(this,Math.sign(platform.x-this.state.zyx.x)*35);return;}
    this.adventure?.onLaunch(platform,this);
    this.presentation.signal('launch');
    this.persona.onJump(this.state.timeLeft);
    this.audio.play('motion.depart');
    this.targetPlatform = platform;
    this.challengeTrace.noteMotorCommit({
      challengeId: platform.challengeId ?? null,
      optionId: platform.optionId ?? null,
      rowIdx: platform.rowIdx,
      tapAtMs: typeof performance !== 'undefined' ? performance.now() : Date.now(),
      timeLeft: this.state.timeLeft,
      hintActive: this.hintActive(),
      waveGap: this.waveGap(),
    });
    this.state.zyx.jumping = true;
    this.state.zyx.start = { x: this.state.zyx.x, y: this.state.zyx.y };
    this.state.zyx.target = { x: platform.x, y: platform.y };
    this.state.zyx.t = 0;
    (this.state.zyx as any).prevX = this.state.zyx.x;
    (this.state.zyx as any).prevY = this.state.zyx.y;
    this.revealCommittedNextStep(platform);
    telemetry.recordEvent('PLAYER', 'player_jump_started', {
      rowIdx: platform.rowIdx,
      isCorrect: platform.isCorrect,
      challengeId: platform.challengeId ?? null,
      optionId: platform.optionId ?? null,
      timeLeft: this.state.timeLeft,
    });
  }

  /** Show the already-generated next operand during travel. Does not resolve or spawn. */
  private revealCommittedNextStep(platform: Platform) {
    this.restoreTravelPreview();
    if (!platform.challengeId || !platform.optionId) return;
    if ((this.adventure?.gravity?platform.rowIdx:this.correctInRow+1) >= this.WIN_CONDITION) return;
    const challenge = this.mathEngine.getChallenge(platform.challengeId);
    if (!challenge) return;
    const option = challenge.options.find((o) => o.id === platform.optionId);
    if (!option?.isCorrect) return;
    const next = this.mathEngine.nextStateForOption(challenge,option.id);
    if (typeof next !== 'number' || !Number.isFinite(next)) return;
    this.travelPreview = this.state.zyx.val;
    this.state.zyx.val = next;
  }

  private restoreTravelPreview() {
    if (this.travelPreview == null) return;
    this.state.zyx.val = this.travelPreview;
    this.travelPreview = null;
  }

  clearDeathStates() {
    const z = this.state.zyx;
    z.voidState = false;
    z.voidT = 0;
    z.voidAlpha = undefined;
    z.waveState = false;
    z.waveT = 0;
    z._detonated = false;
    z.bouncing = false;
    z.falling = false;
    this.state.hitstop = 0;
    this.state.impactFlash = 0;
    this.state.chromaSplit = 0;
    this.state.shake = 0;
    this.state.timeScale = 1.0;
    this.recoverPlasmaAfterPlayerDeath();
  }

  restart() {
    this.previousSceneOrigin=null;
    this.continuity.cancel();
    this.onContinuationReady=undefined;
    this.targetPlatform=null;
    this.presentation.reset();
    this.adventure?.reset();
    this.clock.reset();
    this.renderer.lastWorldProjection = null;
    this.travelPreview = null;
    this.state.status = 'playing';
    this.state.score = 0;
    this.state.timeLeft = this.config.gameplay.turnTimeLimit;
    this.state.kilonovaDist = 100;
    this.state.combo = 0;
    this.correctInRow = 0;
    this.state.flowState = false;
    const z = this.state.zyx;
    z.currentRow = 0;
    z.x = this.worldOrigin.x;
    z.y = this.worldOrigin.y;
    z.jumping = false;
    z.t = 0;
    z.sx = 1;
    z.sy = 1;
    z.rot = 0;
    z.mood = 'content';
    z.trail = [];
    z.targetAngle = undefined;
    z.bark = undefined;
    this.platformManager = new PlatformManager(this.config.platform,this.worldOrigin);
    this.challengeTrace.reset();
    const session = this.mathEngine.initializeSession(this.state.schema, this.adventure?.terrain?this.WIN_CONDITION:this.config.platform.initialSpawnRows);
    z.val = session.initialZyxVal;
    for (const item of session.initialChallenges) {
      this.platformManager.spawnRow(
        item.rowIdx,
        this.state.schema.progressionVector,
        item.challenge.options,
        item.challenge.id,
        item.challenge.sequenceStateAfter as number
      );
      this.noteSpawned(item.challenge, item.rowIdx, 'initial-burst');
    }
    this.clearDeathStates();
    this.initializePlasmaForNewLevel();
    const initPv = this.state.schema.progressionVector;
    const initMag = Math.hypot(initPv.x, initPv.y) || 1;
    this.camera.x = this.worldOrigin.x+(initPv.x !== 0 ? 0.5 * (initPv.x / initMag) * this.platformManager.gapY : 0);
    this.camera.y = this.worldOrigin.y;
    this.completionPosted = false;
    this.calibrationFrozen = false;
    this.persona.reset();
    this.audio.init();
    this.audio.play('ambience.bed');
    if(this.spatialContinuity&&this.continuity.landmarks.length){const p:Platform={id:'r0_bridge',rowIdx:0,x:this.worldOrigin.x,y:this.worldOrigin.y,width:this.config.platform.width,height:this.config.platform.height,val:z.val,isCorrect:true,displayText:''};this.platformManager.platforms.unshift(p);this.presentation.restoreAnchor(p);}
    this.initializeGravityAnchor();
    this.captureSafePose();
    this.evaluateActionableRowFraming();
    this.reformT = 1;
    this.plasmaShield = 0;
    this.heat = 0;
  }

  respawn() {
    this.presentation.signal('recover');
    this.adventure?.recover();
    this.state.status = 'playing';
    this.state.timeLeft = this.config.gameplay.turnTimeLimit;
    this.state.combo = 0;
    this.correctInRow = 0;
    this.state.flowState = false;
    const safePlatform = this.platformManager.platforms.find(p => p.rowIdx === this.state.zyx.currentRow && p.isCorrect);
    if (safePlatform) {
      this.state.zyx.x = safePlatform.x;
      this.state.zyx.y = safePlatform.y;
    }
    const z = this.state.zyx;
    z.jumping = false;
    z.t = 0;
    z.sx = 1;
    z.sy = 1;
    z.rot = 0;
    z.mood = 'content';
    z.targetAngle = undefined;
    z.bark = undefined;
    this.persona.reset();
    this.clearDeathStates();
    this.platformManager.platforms.forEach(p => {
      if (p.rowIdx === this.state.zyx.currentRow + 1) {
        p.shattered = false;
        p.shards = [];
      }
    });
    this.audio.init();
    this.audio.play('ambience.bed');
    telemetry.recordEvent('RECOVERY', 'respawn_completed', {
      currentRow: this.state.zyx.currentRow,
    });
  }

  private postLevelComplete() {
    if (this.completionPosted) return;
    this.completionPosted = true;
    this.state.status = 'level_complete';
    this.presentation.signal('celebrate');
    if(this.connectedJourney)this.restoredWorlds.add(this.state.schema.id);
    if (this.onLevelComplete) {
      this.onLevelComplete();
      return;
    }
    this.levelIndex = (this.levelIndex + 1) % LEVEL_DATABASE.length;
    this.loadSchema(LEVEL_DATABASE[this.levelIndex]);
  }

  queueThermalVariant(index: number) {
    this.queuedThermal = index;
  }

  private captureSafePose() {
    const committed = this.adventure?.gravity?this.state.zyx.val:this.mathEngine.getCommittedState();
    this.safePose = {
      x: this.state.zyx.x,
      y: this.state.zyx.y,
      row: this.state.zyx.currentRow,
      val: typeof committed === 'number' ? committed : this.state.zyx.val,
    };
  }

  /** A finite, real starting support for gravity mode, not a teleport destination. */
  private initializeGravityAnchor(){
    if(!this.adventure?.gravity)return;
    let p=this.platformManager.platforms.find(p=>p.rowIdx===0);
    if(!p){p={id:'r0_anchor',rowIdx:0,x:this.state.zyx.x,y:this.state.zyx.y,width:this.config.platform.width,height:this.config.platform.height,val:this.state.zyx.val,isCorrect:true,displayText:''};this.platformManager.platforms.unshift(p);}
    this.adventure.attachGravity(this,p);
  }

  startGravityFall(){
    const z=this.state.zyx;
    this.restoreTravelPreview();this.challengeTrace.clearMotorCommit();
    z.jumping=false;z.bouncing=false;z.falling=true;z.targetAngle=undefined;
    this.targetPlatform=null;this.state.combo=0;this.state.flowState=false;
    this.presentation.signal('collapse');this.audio.play('adventure.warning');
  }

  /** A catch is physical only. Restore local operand while preserving the earned frontier. */
  catchGravitySupport(p:Platform){
    const z=this.state.zyx;
    z.x=p.x;z.y=p.y;z.currentRow=p.rowIdx;z.falling=false;z.jumping=false;z.bouncing=false;
    z.sx=1;z.sy=1;z.rot=0;
    const checkpoint=p.rowIdx===0?p.val:this.mathEngine.getChallengeForRow(p.rowIdx)?.sequenceStateAfter;
    if(typeof checkpoint==='number')z.val=checkpoint;else if(p.nextZyxVal!==undefined)z.val=p.nextZyxVal;
    this.state.timeLeft=this.config.gameplay.turnTimeLimit;this.presentation.signal('recover');
    this.captureSafePose();
  }

  /** Same physical front/contact boundary, checked again after moving/falling support integration. */
  checkGravityPlasma(){
    const w=this.state.wave;
    if(!this.adventure?.gravity||!w||w.hit||this.plasmaShield>0||this.state.status!=='playing')return false;
    if(w.y>this.state.zyx.y+this.config.wave.proximityCollisionDist)return false;
    w.hit=true;this.syncPursuitPresentation();this.triggerDeath('wave','wave');return true;
  }

  /** Plasma contact returns to the last committed landing. It does not open a new math session. */
  private recoverFromPlasma() {
    const collapsed=this.adventure?.failure==='collapse';
    this.presentation.signal('recover');
    if(collapsed)this.presentation.signal('supportReform');
    this.adventure?.recover();
    const pose = this.safePose;
    const z = this.state.zyx;
    const carrier=this.adventure?.carrier(this);
    z.x = carrier?.x??pose.x;
    z.y = carrier?.y??pose.y;
    z.currentRow = pose.row;
    z.val = pose.val;
    if(carrier&&this.adventure?.gravity)this.adventure.attachGravity(this,carrier);
    z.jumping = false;
    z.bouncing = false;
    z.falling = false;
    z.t = 0;
    z.sx = 1;
    z.sy = 1;
    z.rot = 0;
    z.mood = 'content';
    z.trail = [];
    z.targetAngle = undefined;
    z.bark = undefined;
    this.targetPlatform = null;
    this.travelPreview = null;
    this.state.combo = 0;
    this.state.flowState = false;
    this.state.timeLeft = this.config.gameplay.turnTimeLimit;
    this.state.status = 'playing';
    this.state.deathType = undefined;
    this.clearDeathStates();
    this.reformT = 0;
    this.plasmaShield = 1.25;
    this.heat = 0;
    this.mortician.deathComplete = false;
    this.mortician.type = '';
    const rawPv = this.state.schema.progressionVector;
    const mag = Math.hypot(rawPv.x, rawPv.y) || 1;
    const rowStep = (rawPv.x / mag) * this.platformManager.gapY;
    if(!this.adventure?.terrain){this.camera.x = rawPv.x !== 0 ? (z.currentRow + 0.5) * rowStep : 0;
    this.camera.y = z.y - this.config.camera.targetOffsetY;}
    this.evaluateActionableRowFraming();
    telemetry.recordEvent('RECOVERY', 'recovery_shield_started', {
      row: pose.row,
      shield: this.plasmaShield,
    });
  }

  loadSchema(schema: LevelSchema) {
    const pending=this.continuity.pending;
    if(this.spatialContinuity&&pending?.nextId===schema.id&&!this.continuity.ready)return;
    const ticket=this.spatialContinuity&&this.state.status==='level_complete'?this.continuity.consume(this.state.schema.id,schema.id):null;
    if(!ticket)this.continuity.reset();
    const previous=this.sceneOrigin();
    this.worldOrigin=ticket?{...ticket.anchor}:{x:0,y:0};
    this.state.schema = schema;
    this.state.activeLevelId = schema.id;
    this.restart();
    if(ticket){
      if(this.adventure?.variant==='universe'){this.previousSceneOrigin={...previous};this.presentation.signal('handoff');}
      // Reuse the exact completed support position as the new level's entry support.
      this.camera.x=ticket.camera.x;this.camera.y=ticket.camera.y;this.frameDecision();
    }
  }

  triggerDeath(type: 'wave' | 'void', cause?: 'wave' | 'timer') {
    if (this.state.status === 'DYING') return;
    this.restoreTravelPreview();
    const failureClass = cause ?? (type === 'wave' ? 'wave' : undefined);
    if (failureClass === 'wave' || failureClass === 'timer') {
      const pending = this.challengeTrace.pending;
      this.challengeTrace.noteSurvival({
        failureClass,
        deathType: String(type),
        pendingChallengeId: pending?.challengeId ?? null,
        pendingOptionId: pending?.optionId ?? null,
        waveGap: this.waveGap(),
        timeLeft: this.state.timeLeft,
      });
    }
    this.state.status = 'DYING';
    this.state.deathType = type;
    this.state.zyx.mood = 'danger';
    this.state.combo = 0;
    this.state.flowState = false;
    this.audio.stopAll();
    this.mortician.init(type, this);
    telemetry.recordEvent('DEATH', 'death_started', {
      type,
      cause: failureClass,
      waveGap: this.waveGap(),
      timeLeft: this.state.timeLeft,
    });
    this.audio.play('state.death', { deathType: failureClass === 'timer' ? 'timer' : 'wave' });
  }

  fireImpact(hitstop: number, flash: number, chroma: number, shake: number) {
    this.state.hitstop = hitstop;
    this.state.impactFlash = flash;
    this.state.chromaSplit = chroma;
    this.state.shake = shake;
    this.state.timeScale = 1.0;
  }

  update(dt: number) {
    if (this.calibrationFrozen) return;
    if (this.plasmaFrozen && !this.plasmaStep) return;
    const stepOnly = this.plasmaStep;
    if (!stepOnly) this.presentation.advance(dt);
    const effectiveDt = dt * (this.state.timeScale !== undefined ? this.state.timeScale : 1.0);
    if (!stepOnly && this.state.hitstop > 0) {
      this.state.hitstop--;
      return;
    }
    if (!stepOnly && this.state.impactFlash > 0) this.state.impactFlash--;
    if (!stepOnly && this.state.chromaSplit > 0) this.state.chromaSplit = Math.max(0, this.state.chromaSplit - this.config.camera.chromaSplitDecay);
    if (!stepOnly && this.state.shake > 0) this.state.shake *= this.config.camera.shakeDecay;

    if (this.plasmaShield > 0) {
      this.plasmaShield = Math.max(0, this.plasmaShield - dt);
    } else if (this.state.wave && !this.state.wave.hit && this.state.status === 'playing') {
      this.state.wave.y -= this.state.wave.speed * effectiveDt;
      if (this.state.wave.y <= this.state.zyx.y + this.config.wave.proximityCollisionDist) {
        this.state.wave.hit = true;
        this.syncPursuitPresentation();
        this.triggerDeath('wave', 'wave');
      } else {
        this.syncPursuitPresentation();
      }
    }
    if (stepOnly) return;

    if (this.state.status === 'playing') {
      if (this.reformT < 1) this.reformT = Math.min(1, this.reformT + dt / 0.55);
      this.state.timeLeft -= effectiveDt;
      const zyx = this.state.zyx;
      this.adventure?.advance(this,dt);
      if(this.state.status!=='playing'||this.checkGravityPlasma())return;
      if (this.state.combo >= this.config.flow.comboThreshold && this.state.timeLeft > this.config.flow.minTimeLeft) {
        this.state.flowState = true;
      } else if (this.state.timeLeft <= this.config.flow.minTimeLeft) {
        this.state.flowState = false;
      }
      const maxTime = this.config.gameplay.turnTimeLimit;
      const pct = this.state.timeLeft / maxTime;
      if (pct <= this.config.gameplay.hintTimeRatio) {
        const targetPlatform = this.platformManager.platforms.filter(p => p.rowIdx === zyx.currentRow + 1).find(p => p.isCorrect);
        if (targetPlatform) zyx.targetAngle = Math.atan2(targetPlatform.y - zyx.y, targetPlatform.x - zyx.x);
      } else {
        zyx.targetAngle = undefined;
      }
      this.persona.update(dt, this);
      zyx.bark = this.persona.activeBark ? this.persona.activeBark.text : undefined;
      if (this.persona.overrideMood) zyx.mood = this.persona.overrideMood.mood;
      else if (pct <= this.config.gameplay.moodCriticalRatio) zyx.mood = 'critical';
      else if (pct <= this.config.gameplay.moodDangerRatio) zyx.mood = 'danger';
      else zyx.mood = 'content';

      const gap = this.waveGap();
      const contact = this.config.wave.proximityCollisionDist;
      const heatWindow = this.config.wave.baseSpeed * 0.6;
      if (gap != null && this.plasmaShield <= 0) {
        const remain = gap - contact;
        this.heat = remain <= 0 ? 1 : remain >= heatWindow ? 0 : 1 - remain / heatWindow;
      } else {
        this.heat = 0;
      }
      if (this.heat > 0.35) {
        this.heatEmit -= dt;
        if (this.heatEmit <= 0) {
          this.heatEmit = 0.08;
          this.particles.push({
            x: zyx.x + (this.random() - 0.5) * 24,
            y: zyx.y - 8,
            vx: (this.random() - 0.5) * 30,
            vy: 40 + this.random() * 40,
            life: 0.28,
            color: '#ffb45a',
            sz: 2,
          });
        }
      }
      const waveWarning = gap !== null && gap < this.config.wave.warningDistance;
      this.audio.update(dt, { waveWarning, decisionPressure:1-this.state.timeLeft/this.config.gameplay.turnTimeLimit });
      if (this.state.timeLeft <= 0) {
        this.state.timeLeft = 0;
        if(!this.adventure?.terrain){this.triggerDeath('void', 'timer');return;}
      }

      let logicalY = zyx.y;
      if (zyx.jumping || this.state.flowState) {
        zyx.trail.push({ x: zyx.x, y: zyx.y, life: 1.0, isFlow: this.state.flowState });
      }
      zyx.trail.forEach(t => { t.life -= dt * (this.state.flowState ? this.config.player.trailDecayFlow : this.config.player.trailDecayNormal); });
      zyx.trail = zyx.trail.filter(t => t.life > 0);

      if (zyx.jumping) {
        const flight=this.adventure?.world?this.adventure.flightProfile(this,true):{speed:this.config.jump.jumpSpeed,apex:this.config.jump.apexHeight};
        zyx.t += dt * flight.speed;
        let arcT: number;
        const kf1 = this.config.jump.arcKeyframe1;
        const kf2 = this.config.jump.arcKeyframe2;
        if (zyx.t < kf1) arcT = (zyx.t / kf1) * 0.5;
        else if (zyx.t < kf2) arcT = 0.5;
        else arcT = 0.5 + ((zyx.t - kf2) / (1.0 - kf2)) * 0.5;
        zyx.sy = 1 + Math.sin(arcT * Math.PI) * this.config.jump.squashY;
        zyx.sx = 1 - Math.sin(arcT * Math.PI) * this.config.jump.stretchX;
        if (zyx.t >= 1) {
          zyx.t = 1;
          zyx.x = zyx.target.x;
          zyx.y = zyx.target.y;
          if(this.checkGravityPlasma()||this.adventure?.contact(this))return;
          zyx.jumping = false;
          this.handleLanding();
          logicalY = zyx.y;
          zyx.sx = 1;
          zyx.sy = 1;
        } else {
          zyx.x = zyx.start.x + (zyx.target.x - zyx.start.x) * zyx.t;
          logicalY = zyx.start.y + (zyx.target.y - zyx.start.y) * zyx.t;
          zyx.y = logicalY - Math.sin(arcT * Math.PI) * flight.apex;
          if(this.checkGravityPlasma()||this.adventure?.contact(this))return;
        }
      } else if (zyx.bouncing) {
        const g = zyx as any;
        if (g.bounceHold > 0) {
          g.bounceHold--;
          logicalY = zyx.start.y;
        } else {
          g.bounceT += dt / this.config.jump.bounceDuration;
          if (g.bounceT >= 1) {
            zyx.bouncing = false;
            g.bounceT = 0;
            zyx.x = zyx.target.x;
            zyx.y = zyx.target.y;
            zyx.sy = this.config.jump.bounceLandSy;
            zyx.sx = this.config.jump.bounceLandSx;
            zyx.rot = 0;
            this.state.timeLeft = this.config.gameplay.turnTimeLimit;
            logicalY = zyx.y;
          } else {
            const t = g.bounceT;
            const ax = Math.sin(t * Math.PI);
            zyx.x = zyx.start.x + (zyx.target.x - zyx.start.x) * t;
            logicalY = zyx.start.y + (zyx.target.y - zyx.start.y) * t;
            zyx.y = logicalY - ax * this.config.jump.bounceApexHeight;
            zyx.rot = Math.sin(t * Math.PI * 2) * this.config.jump.bounceRotAmplitude;
            zyx.sy = 1 + ax * this.config.jump.bounceSquashY;
            zyx.sx = 1 - ax * this.config.jump.bounceStretchX;
          }
        }
      }

      const rawPv = this.state.schema.progressionVector;
      const mag = Math.hypot(rawPv.x, rawPv.y) || 1;
      const pv = { x: rawPv.x / mag, y: rawPv.y / mag };
      // Y keeps its follow. X on a sideways route moves from this row's center
      // to the destination row's center during the jump, then stays there.
      // Landing must not aim at the row after the one just reached.
      if(this.adventure?.terrain){
        // A single bounded camera update per simulation tick; anticipate the landing row.
        const z=this.state.zyx,shape=realmForLevel(this.state.schema.theme).platform,viewport=logicalSize(this.canvas);
        const aim=(p:{x:number;y:number;currentRow:number})=>frameAction({x:p.x,y:p.y-this.config.camera.targetOffsetY},viewport,this.platformManager.platforms,shape,p);
        const current=z.falling&&this.adventure.gravity?{x:z.x,y:z.y-this.config.camera.targetOffsetY}:aim({x:z.x,y:logicalY,currentRow:z.currentRow});
        const dest=z.jumping&&this.targetPlatform?aim({x:z.target.x,y:z.target.y,currentRow:this.targetPlatform.rowIdx}):current;
        const u=z.jumping?Math.min(1,Math.max(0,z.t)):0,w=u*u*(3-2*u);
        this.camera.pan(dt,current.x+(dest.x-current.x)*w,current.y+(dest.y-current.y)*w);
      }else{
      this.camera.update(dt, 0, logicalY);
      if (pv.x !== 0) {
        const rowStepX = pv.x * this.platformManager.gapY;
        const z = this.state.zyx;
        const here = z.currentRow * rowStepX;
        if (z.jumping) {
          const travel = Math.min(1, Math.max(0, z.t));
          this.camera.x = here + rowStepX * travel;
        } else {
          this.camera.x = here;
        }
      }
      }
      if (!this.adventure?.terrain&&this.platformManager.platforms.length > this.config.gameplay.platformPruneThreshold) {
        const minKeepRow = zyx.currentRow - this.config.gameplay.platformPruneRowsBehind;
        this.platformManager.platforms = this.platformManager.platforms.filter(p => p.rowIdx >= minKeepRow);
        this.mathEngine.pruneChallengesBeforeRow(minKeepRow);
      }
      this.updateParticles(dt);
    } else if (this.state.status === 'DYING') {
      this.mortician.update(dt, this);
      this.updateParticles(dt);
      if (this.targetPlatform?.shattered && this.targetPlatform.shards) {
        this.targetPlatform.shards.forEach(sh => {
          sh.x += sh.vx * dt;
          sh.y += sh.vy * dt;
          sh.vy += this.config.catastrophe.shardGravity * dt;
          sh.rot += sh.vrot * dt;
        });
      }
      if (this.mortician.deathComplete) {
        if (this.state.deathType === 'wave' || this.adventure?.failure || this.adventure?.world) this.recoverFromPlasma();
        else this.respawn();
      }
    } else if (this.state.status === 'level_complete') {
      // The transition presentation may awaken a landmark; no math or physical wave updates.
      if(this.continuity.advance(dt))this.onContinuationReady?.();
    }
  }

  updateParticles(dt: number) {
    this.particles.forEach(pt => {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += this.config.player.particleGravity * dt;
      pt.life -= dt * this.config.player.particleLifeDecay;
    });
    this.particles = this.particles.filter(pt => pt.life > 0);
    this.platformManager.platforms.forEach(p => {
      if (p.impactTimer !== undefined && p.impactTimer > 0) p.impactTimer -= dt;
    });
  }

  handleLanding() {
    if (!this.targetPlatform) return;
    let isCorrect = this.targetPlatform.isCorrect;
    let regenerate=false;
    const replay=!!this.adventure?.gravity&&this.targetPlatform.rowIdx<=this.mathEngine.getCommittedRow();
    const nextZyxVal = this.targetPlatform.nextZyxVal;
    const pending = this.challengeTrace.pending;
    const hintActive = pending?.hintActive ?? this.hintActive();
    const tapAtMs = pending?.tapAtMs ?? null;
    const gapAtTap = pending?.waveGap ?? this.waveGap();
    const timeLeftAtTap = pending?.timeLeft ?? this.state.timeLeft;
    if (this.targetPlatform.challengeId && this.targetPlatform.optionId) {
      const result = replay?this.mathEngine.evaluateEarnedAnswer(this.targetPlatform.challengeId,this.targetPlatform.optionId):this.mathEngine.resolveAnswer(this.targetPlatform.challengeId, this.targetPlatform.optionId);
      isCorrect = result.correct;
      const resolved=this.mathEngine.getChallenge(this.targetPlatform.challengeId);
      regenerate=this.adventure?.variant==='universe'&&result.correct&&!!resolved&&resolved.sequenceStateAfter!==this.mathEngine.getCommittedState();
      this.challengeTrace.noteAttempt({
        challengeId: this.targetPlatform.challengeId,
        rowIdx: this.targetPlatform.rowIdx,
        optionId: this.targetPlatform.optionId,
        correct: result.correct,
        failureClass: result.correct ? 'none' : 'math',
        hintActive,
        timeLeft: timeLeftAtTap,
        waveGap: gapAtTap,
        tapAtMs,
        alreadyResolved: !!result.alreadyResolved,
      });
    }
    if (isCorrect) {
      telemetry.recordEvent('PLATFORM', 'correct_platform_landed', {
        rowIdx: this.targetPlatform.rowIdx,
        correctInRow: this.correctInRow + (replay?0:1),
        score: this.state.score + (replay?0:1),
      });
      this.travelPreview = null;
      this.state.zyx.currentRow = this.targetPlatform.rowIdx;
      if(replay)this.presentation.signal('land');else this.presentation.commit(this.targetPlatform);
      this.adventure?.onLand(this.targetPlatform,this,!replay);
      if(!replay){this.state.score++;this.state.combo++;this.correctInRow++;}
      const isPerfect = this.state.timeLeft > this.config.flow.minTimeLeft;
      const timeLeftRatio = this.state.timeLeft / this.config.gameplay.turnTimeLimit;
      this.persona.onLand(true, isPerfect, this.state.combo);
      if(!replay)this.audio.notifyCorrect({ timeLeftRatio });
      this.audio.play(isPerfect || timeLeftRatio > 0.55 ? 'math.resolve.fluent' : 'math.resolve', {
        fluent: isPerfect,
        momentum: this.audio.getMomentum(),
      });
      this.targetPlatform.impactTimer = this.config.platform.impactDuration;
      for (let i = 0; i < this.config.platform.impactParticleCount; i++) {
        this.particles.push({
          x: this.targetPlatform.x + (this.random() - 0.5) * 80,
          y: this.targetPlatform.y - 10,
          vx: (this.random() - 0.5) * 200,
          vy: this.random() * -150 - 50,
          life: 0.5,
          color: '#00ffff',
          sz: this.random() * 4 + 2,
        });
      }
      if (this.correctInRow >= this.WIN_CONDITION) {
        telemetry.recordEvent('LEVEL', 'level_completed', {
          levelId: this.state.schema.id,
          score: this.state.score,
        });
        this.audio.play('progress.level_clear', { momentum: this.audio.getMomentum() });
        this.postLevelComplete();
        return;
      }
      this.state.timeLeft = this.config.gameplay.turnTimeLimit;
      const committed = replay?this.mathEngine.getChallengeForRow(this.targetPlatform.rowIdx)?.sequenceStateAfter:this.mathEngine.getCommittedState();
      if (typeof committed === 'number') this.state.zyx.val = committed;
      else if (nextZyxVal !== undefined) this.state.zyx.val = nextZyxVal;
      const nextRowIdx = this.platformManager.rowCursor;
      if(this.adventure?.terrain){
        // The full finite sector was published before play. Never regenerate or append on landing.
      }else if(regenerate){
        // No previously displayed speculative answer survives a divergent commitment.
        const row=this.state.zyx.currentRow;
        this.platformManager.platforms=this.platformManager.platforms.filter(p=>p.rowIdx<=row);
        this.platformManager.rowCursor=row+1;
        for(const item of this.mathEngine.regenerateAfterCommit(this.state.schema,nextRowIdx)){
          this.platformManager.spawnRow(item.rowIdx,this.state.schema.progressionVector,item.challenge.options,item.challenge.id,item.challenge.sequenceStateAfter as number);
          this.noteSpawned(item.challenge,item.rowIdx,'after-resolve');
        }
      }else{
        const nextChallenge = this.mathEngine.generateChallengeForRow(this.state.schema, nextRowIdx);
        this.platformManager.spawnRow(nextRowIdx,this.state.schema.progressionVector,nextChallenge.options,nextChallenge.id,nextChallenge.sequenceStateAfter as number);
        this.noteSpawned(nextChallenge, nextRowIdx, 'after-resolve');
      }
      this.captureSafePose();
    } else {
      this.presentation.signal('wrong');
      this.adventure?.onWrong(this.targetPlatform);
      telemetry.recordEvent('PLATFORM', 'wrong_platform_landed', {
        rowIdx: this.targetPlatform.rowIdx,
      });
      telemetry.recordEvent('PLATFORM', 'platform_shattered', {
        rowIdx: this.targetPlatform.rowIdx,
      });
      this.restoreTravelPreview();
      this.state.combo = 0;
      this.state.flowState = false;
      this.audio.notifyWrong();
      this.audio.play('math.nonresolve', { momentum: this.audio.getMomentum() });
      const g = this.state.zyx as any;
      g.bouncing = true;
      g.bounceT = 0;
      g.bounceHold = this.config.jump.bounceHoldFrames;
      g.start = { x: g.x, y: g.y };
      const backX = g.prevX !== undefined ? g.prevX : logicalSize(this.canvas).width / 2;
      const backY = g.prevY !== undefined ? g.prevY : 720;
      g.target = { x: backX, y: backY - 15 };
    }
  }

  /** Shared stationary decision framing for live and synchronized studio hosts. */
  frameDecision() {
    if(this.adventure?.terrain)return; // terrain owns projection during the simulation update
    const z=this.state.zyx;
    if(this.state.status==='playing' && !z.jumping && !z.bouncing && !z.falling) {
      const next=frameAction(this.camera,logicalSize(this.canvas),this.platformManager.platforms,realmForLevel(this.state.schema.theme).platform,z);
      this.camera.x=next.x;this.camera.y=next.y;
    }
  }

  draw() {
    const size=prepareCanvas(this.canvas,this.ctx);
    this.renderer.draw(this.ctx,this,size.width,size.height);
  }

  /** Live host frames use fixed simulation ticks. Direct update(dt) remains
   * the explicit reference/test stepping API; its caller owns the timestep. */
  loop = (time: number) => {
    if (this.animationFrameId === null) return;
    const generation = this.loopInstanceId;
    const elapsed = Math.max(0,(time-this.lastTime)/1000);
    this.lastTime = time;
    if (!this.visibilityPaused) {
      const profile = this.profiler.enabled;
      const start = profile ? performance.now() : 0;
      const frozen = this.calibrationFrozen || this.plasmaFrozen;
      if (frozen) this.clock.reset();
      const result = frozen ? {steps:0,droppedSeconds:0} : this.clock.advance(elapsed,this.config.gameplay.maxDeltaTime,dt=>this.update(dt));
      // Clamp only when selecting a row. Intentional flight and probe framing remain untouched.
      if(!frozen) this.frameDecision();
      const afterUpdate = profile ? performance.now() : 0;
      this.draw();
      if(profile && elapsed>0) {
        const afterDraw=performance.now();
        this.profiler.record({intervalMs:elapsed*1000,updateMs:afterUpdate-start,renderMs:afterDraw-afterUpdate,steps:result.steps,droppedSeconds:result.droppedSeconds});
        if(time-this.lastPerfReport>=2000) {
          this.lastPerfReport=time;
          telemetry.recordEvent('PERFORMANCE','frame_profile',{...this.profiler.snapshot(),levelId:this.state.schema.id,platforms:this.platformManager.platforms.length,particles:this.particles.length});
        }
      }
    } else this.clock.reset();
    // Cleanup can run inside a completion callback. Never resurrect an old loop.
    if(this.animationFrameId!==null && this.loopInstanceId===generation) this.animationFrameId=requestAnimationFrame(this.loop);
  };

  cleanup() {
    if (this.animationFrameId !== null) cancelAnimationFrame(this.animationFrameId);
    this.animationFrameId = null;
    this.clock.reset();
    this.renderer.dispose(this.ctx);
    if (typeof document !== 'undefined') document.removeEventListener?.('visibilitychange',this.onVisibilityChange);
    unregisterCanvas(this.canvas);
    this.audio.dispose();
  }
}
