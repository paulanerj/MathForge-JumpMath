import {encounterPreviewFromSearch} from './adventure/EncounterProfile';
import {resolveExperience,readCampaign,writeCampaign} from './session/Experience';
import {installPresentation} from './session/PresentationBinding';
import type {ScenePackage} from './composer/ScenePackage';
import {makePreset} from './composer/WorldConfig';
import {scenePreviewFromSearch} from './composer/ScenePackage';
import {adventureVariantFromSearch} from './adventure/AdventureRules';
import {registerCanvas} from './engine/CanvasSurface';
import { worldPreviewFromSearch } from './composer/PreviewLaunch';
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { GameEngine } from './engine/GameEngine';
import { LevelSchema } from './types';
import { describeLevelObjective } from './math/objectivePresentation';
import { CAMPAIGN_SECTORS, SectorDef } from './engine/LevelDatabase';
import {
  campaignReviewPlaylist,
  canSelectCampaignLevel,
  canSelectCampaignSector,
  isLevelNormallyUnlocked,
  isSectorNormallyUnlocked,
  reviewIndexForLevel,
  reviewLaunchFromSearch,
  sectorForCampaignLevel,
} from './review/reviewMode';
import { DEFAULT_ZYX_CONFIG, createZyxConfig } from './config';
import {
  getVisualCalibration,
  setRuntimeVisualCalibration,
  replaceRuntimeVisualCalibration,
  persistVisualCalibration,
  restoreProductionDefaults,
  resetVisualCalibrationToDefaults,
  exportVisualCalibrationJson,
  importVisualCalibrationJson,
  type VisualCalibrationConfig,
} from './config/visualCalibration';
import { telemetry } from './debug/DevelopmentTelemetry';
import { normalizeProgress, normalizePlasmaTuning, recordCampaignCompletion, type SessionEvidence, type PlayerProgress } from './session/StoredSettings';

// ─── Persistence ────────────────────────────────────────────────────────────
const experience=resolveExperience(typeof window==='undefined'?'':window.location.search);
const MUTE_KEY = 'zyrxmath_audio_muted_v1';

function loadProgress(): PlayerProgress {
  try {return readCampaign(localStorage,experience.mode);} catch {return normalizeProgress(null);}
}
function saveProgress(p: PlayerProgress) {
  // Review and imported presentation launches are not campaign authorities.
  if (initialWorldPreview || initialReview.enabled) return;
  try {writeCampaign(localStorage,experience.mode,p,false);} catch { /* unavailable storage */ }
}

// Level-scope objective text comes from the math presentation authority.
// Row-scope text is read from MathChallengeEngine during play.

const COMPLETION_HOLD_MS = 750;

type CompletedPresentation = {
  where: string;
  label: string | null;
  value: number | null;
  hasNext: boolean;
};

// ─── Types ──────────────────────────────────────────────────────────────────
type Screen = 'title' | 'campaign' | 'custom' | 'ready' | 'playing' | 'cleared' | 'stats';

const CUSTOM_THEMES = [
  { background: 'dark', skyColors: { top: '#080820', mid: '#040412', base: '#010108' }, palette: 'content' },
  { background: 'nebula', skyColors: { top: '#1a0820', mid: '#0d0412', base: '#050108' }, palette: 'content' },
  { background: 'void', skyColors: { top: '#000000', mid: '#080010', base: '#000000' }, palette: 'danger' },
  { background: 'frozen', skyColors: { top: '#082020', mid: '#041212', base: '#010808' }, palette: 'content' },
  { background: 'cyber', skyColors: { top: '#0a1a1a', mid: '#051010', base: '#020505' }, palette: 'content' },
];

const CUSTOM_VECTORS = [
  { x: 0, y: -1 },
  { x: 0.25, y: -1 },
  { x: -0.25, y: -1 },
  { x: 0.5, y: -0.85 },
  { x: -0.5, y: -0.85 },
];

const initialWorldPreview = (()=>{try{return typeof window==='undefined'?undefined:worldPreviewFromSearch(window.location.search,window.sessionStorage);}catch{return undefined;}})();
const campaignJourney=experience.styled;
const displayWorld=initialWorldPreview??(campaignJourney?makePreset('lattice'):undefined);
const tutorialMode=typeof window!=='undefined'&&new URLSearchParams(window.location.search).get('tutorial')==='1'&&new URLSearchParams(window.location.search).get('reviewMode')==='1';
const importedScene=(()=>{try{return typeof window==='undefined'?undefined:scenePreviewFromSearch(window.location.search,window.sessionStorage);}catch{return undefined;}})();
const initialEncounter=(()=>{try{return typeof window==='undefined'?undefined:encounterPreviewFromSearch(window.location.search,window.sessionStorage);}catch{return undefined;}})();
const initialAdventure=experience.mode==='adventure'?'expedition':typeof window!=='undefined'?adventureVariantFromSearch(window.location.search):undefined;
const initialReview = reviewLaunchFromSearch(typeof window === 'undefined' ? '' : window.location.search);
const spatialContinuity=initialReview.enabled&&typeof window!=='undefined'&&new URLSearchParams(window.location.search).get('connected')==='2';
const initialConnected = initialReview.enabled && typeof window !== 'undefined' && ['1','2'].includes(new URLSearchParams(window.location.search).get('connected')??'');
const initialPlasmaLab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('plasmaProbe') === '1';

// ─── Component ──────────────────────────────────────────────────────────────
export default function App({authoredScene}:{authoredScene?:ScenePackage}={}) {
  const initialScene=authoredScene??importedScene;
  const inventoryRef=useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const perfRef = useRef<HTMLDivElement>(null);
  const tutorialRef=useRef<HTMLDivElement>(null);
  const showPerf = new URLSearchParams(window.location.search).get('perf') === '1';
  const engineRef = useRef<GameEngine | null>(null);
  const [muted, setMuted] = useState(() => {
    try { return localStorage.getItem(MUTE_KEY) === '1'; } catch { return false; }
  });

  const [reviewMode, setReviewMode] = useState(initialReview.enabled);
  const [reviewUnlockAllLevels, setReviewUnlockAllLevels] = useState(initialReview.reviewUnlockAllLevels);
  const [reviewList, setReviewList] = useState(false);
  const [screen, setScreen] = useState<Screen>(initialReview.enabled ? 'ready' : initialPlasmaLab ? 'playing' : 'title');
  const [progress, setProgress] = useState<PlayerProgress>(loadProgress);
  const [activeSector, setActiveSector] = useState<SectorDef | null>(() => {
    if (initialReview.enabled) {
      const levels = campaignReviewPlaylist();
      return sectorForCampaignLevel(levels[reviewIndexForLevel(initialReview.levelId)]?.id ?? '');
    }
    if (initialPlasmaLab) return CAMPAIGN_SECTORS[0];
    return null;
  });
  const [playlist, setPlaylist] = useState<LevelSchema[]>(() => {
    if (initialReview.enabled) return campaignReviewPlaylist();
    if (initialPlasmaLab) return CAMPAIGN_SECTORS[0].levels;
    return [];
  });
  const [levelIdx, setLevelIdx] = useState(() => (
    initialReview.enabled ? reviewIndexForLevel(initialReview.levelId) : 0
  ));
  const sessionTotals=useRef({score:0,combo:0});
  const progressRef=useRef(progress);progressRef.current=progress;
  const [levelStats, setLevelStats] = useState({ score: 0, combo: 0, correct: 0 });
  const [transitioning,setTransitioning]=useState(false);
  const [completedLevel, setCompletedLevel] = useState<CompletedPresentation | null>(null);
  const completionTimerRef = useRef<number | null>(null);
  const completionConsumedRef = useRef(false);
  const screenRef = useRef(screen); screenRef.current=screen;
  const playRef = useRef({ playlist, levelIdx, activeSector });
  playRef.current = { playlist, levelIdx, activeSector };

  // Custom mission state
  const [mathMode, setMathMode] = useState<'SUM_TO' | 'SKIP_COUNT' | 'MULTIPLY' | 'DIFFERENCE'>('SUM_TO');
  const [targetsInput, setTargetsInput] = useState('10, 15, 20');
  const [customFactor, setCustomFactor] = useState(3);
  const [plasmaSettings, setPlasmaSettings] = useState<{ entranceDelaySeconds: number; verticalSpeed: number }>(() => {
    try {
      const raw = localStorage.getItem('zyrxmath_plasma_tuning_v2');
      if (raw) return normalizePlasmaTuning(JSON.parse(raw));
    } catch { /* ignore */ }
    return {
      entranceDelaySeconds: DEFAULT_ZYX_CONFIG.wave.plasmaEntranceDelaySeconds ?? 2.5,
      verticalSpeed: DEFAULT_ZYX_CONFIG.wave.plasmaVerticalSpeed ?? DEFAULT_ZYX_CONFIG.wave.baseSpeed,
    };
  });
  const [stagedPlasma, setStagedPlasma] = useState(() => ({ ...plasmaSettings }));
  const [stagedMuted, setStagedMuted] = useState(muted);

  const [visualCal, setVisualCal] = useState<VisualCalibrationConfig>(() => getVisualCalibration());
  const [calibrationMode, setCalibrationMode] = useState(false);
  const [playMenu, setPlayMenu] = useState(false);
  const [probeOn, setProbeOn] = useState(initialPlasmaLab);
  const scoreEl = useRef<HTMLSpanElement>(null);
  const comboEl = useRef<HTMLSpanElement>(null);
  const timeEl = useRef<HTMLSpanElement>(null);
  const plasmaReadoutRef = useRef<HTMLPreElement>(null);
  const [calSessionSnapshot, setCalSessionSnapshot] = useState<VisualCalibrationConfig | null>(null);
  const [calCollapsed, setCalCollapsed] = useState(false);
  const [calDock, setCalDock] = useState<'bottom' | 'left' | 'right'>('bottom');
  const [copyDone, setCopyDone] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');

  const [telemetryEnabled, setTelemetryEnabled] = useState(() => telemetry.isEnabled());
  const [copyDiagSuccess, setCopyDiagSuccess] = useState(false);

  const openSettings = useCallback((e?: { stopPropagation: () => void }) => {
    if (e) e.stopPropagation();
    telemetry.recordEvent('SETTINGS', 'settings_open_requested', { screen, previousPlayMenu: playMenu });
    setStagedPlasma({ ...plasmaSettings });
    setStagedMuted(muted);
    setPlayMenu(true);
    engineRef.current?.setCalibrationFrozen(true);
    telemetry.recordEvent('SETTINGS', 'settings_opened', { screen });
  }, [plasmaSettings, muted, screen, playMenu]);

  const cancelSettings = useCallback(() => {
    telemetry.recordEvent('SETTINGS', 'settings_closed', { screen });
    setStagedPlasma({ ...plasmaSettings });
    setPlayMenu(false);
    engineRef.current?.setCalibrationFrozen(false);
  }, [plasmaSettings, screen]);

  const handleCopyDiagnostics = async () => {
    const success = await telemetry.copyReportToClipboard({
      sectorsCleared: progress.sectorsCleared,
      highScore: progress.highScore,
      totalGames: progress.totalGames,
    });
    if (success) {
      setCopyDiagSuccess(true);
      setTimeout(() => setCopyDiagSuccess(false), 2000);
    }
  };

  const handleDownloadDiagnostics = () => {
    telemetry.downloadReportFile({
      sectorsCleared: progress.sectorsCleared,
      highScore: progress.highScore,
      totalGames: progress.totalGames,
    });
  };

  const applySettings = useCallback(() => {
    setPlasmaSettings({ ...stagedPlasma });
    try {
      localStorage.setItem('zyrxmath_plasma_tuning_v2', JSON.stringify(stagedPlasma));
    } catch { /* ignore */ }
    if (engineRef.current) {
      engineRef.current.updateWaveConfig({
        plasmaEntranceDelaySeconds: stagedPlasma.entranceDelaySeconds,
        plasmaVerticalSpeed: stagedPlasma.verticalSpeed,
        baseSpeed: stagedPlasma.verticalSpeed,
      });
      engineRef.current.setCalibrationFrozen(false);
    }
    if (stagedMuted !== muted) {
      setMuted(stagedMuted);
      try { localStorage.setItem(MUTE_KEY, stagedMuted ? '1' : '0'); } catch { /* ignore */ }
      engineRef.current?.audio.setMuted(stagedMuted);
    }
    setPlayMenu(false);
  }, [stagedPlasma, stagedMuted, muted]);

  const syncVisualState = useCallback((cfg: VisualCalibrationConfig) => {
    setVisualCal({
      ambientTarget: { ...cfg.ambientTarget },
      goalIndicator: { ...cfg.goalIndicator },
    });
  }, []);

  /** Live preview only — does not persist until Apply. */
  const previewVisual = useCallback((partial: Partial<VisualCalibrationConfig>) => {
    const next = setRuntimeVisualCalibration(partial);
    syncVisualState(next);
  }, [syncVisualState]);

  const calibrationModeRef = useRef(false);
  useEffect(() => {
    calibrationModeRef.current = calibrationMode;
    if (calibrationMode) {
      console.log('[CALIBRATION 06] render condition true');
      console.log('[CALIBRATION 07] calibration panel mounted');
    }
  }, [calibrationMode]);

  const enterCalibration = useCallback(() => {
    console.log('[CALIBRATION 02] enterCalibration entered', { screen });
    if (screen !== 'playing') {
      console.log('[CALIBRATION] early-exit: screen is not playing', screen);
      return;
    }
    const snap = {
      ambientTarget: { ...getVisualCalibration().ambientTarget },
      goalIndicator: { ...getVisualCalibration().goalIndicator },
    };
    console.log('[CALIBRATION 03] request open', { before: false });
    setCalSessionSnapshot(snap);
    setCalCollapsed(false);
    setCalibrationMode(true);
    engineRef.current?.setCalibrationFrozen(true);
    console.log('[CALIBRATION 04] state -> true; [05] freeze requested');
  }, [screen]);

  const exitCalibration = useCallback((restore: boolean) => {
    if (restore && calSessionSnapshot) {
      replaceRuntimeVisualCalibration(calSessionSnapshot);
      syncVisualState(calSessionSnapshot);
    }
    engineRef.current?.setCalibrationFrozen(false);
    setCalibrationMode(false);
    setCalSessionSnapshot(null);
    setImportOpen(false);
  }, [calSessionSnapshot, syncVisualState]);

  const applyCalibration = useCallback(() => {
    persistVisualCalibration();
    engineRef.current?.setCalibrationFrozen(false);
    setCalibrationMode(false);
    setCalSessionSnapshot(null);
    setImportOpen(false);
  }, []);

  const handleResetToDefaults = useCallback(() => {
    const next = resetVisualCalibrationToDefaults();
    syncVisualState(next);
  }, [syncVisualState]);

  const handleRestoreProduction = useCallback(() => {
    const next = restoreProductionDefaults();
    syncVisualState(next);
  }, [syncVisualState]);

  const handleCopyConfig = useCallback(async () => {
    const json = exportVisualCalibrationJson();
    try {
      await navigator.clipboard.writeText(json);
      setCopyDone(true);
      setTimeout(() => setCopyDone(false), 2000);
    } catch {
      window.prompt('Copy visual config JSON:', json);
    }
  }, []);

  const handleDownloadConfig = useCallback(() => {
    const json = exportVisualCalibrationJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mathforge-visual-config.json';
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const handleImportConfig = useCallback(() => {
    const next = importVisualCalibrationJson(importText);
    if (!next) {
      alert('Invalid JSON — calibration not changed.');
      return;
    }
    syncVisualState(next);
    setImportOpen(false);
    setImportText('');
  }, [importText, syncVisualState]);

  // ── Engine lifecycle ────────────────────────────────────────────────────
  const destroyEngine = useCallback(() => {
    if (completionTimerRef.current != null) {
      window.clearTimeout(completionTimerRef.current);
      completionTimerRef.current = null;
    }
    if (engineRef.current) {
      engineRef.current.cleanup();
      engineRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (screen !== 'playing' || !canvasRef.current || playlist.length === 0) return;

    const schema = playlist[levelIdx];
    if (!schema) return;

    if (!engineRef.current) {
      const plasmaProbe = new URLSearchParams(window.location.search).get('plasmaProbe') === '1';
      const wave = normalizePlasmaTuning(plasmaSettings);
      registerCanvas(canvasRef.current);
      engineRef.current = new GameEngine(canvasRef.current, schema, createZyxConfig({wave:{plasmaEntranceDelaySeconds:wave.entranceDelaySeconds,plasmaVerticalSpeed:wave.verticalSpeed,baseSpeed:wave.verticalSpeed}}));
      installPresentation(engineRef.current,displayWorld,initialScene);
      if(initialAdventure)engineRef.current.enableAdventure(initialAdventure,initialEncounter);
      if(initialReview.enabled&&new URLSearchParams(window.location.search).get('architecture')==='1')engineRef.current.renderer.setArchitecture({});
      engineRef.current.connectedJourney=initialConnected||campaignJourney;
      engineRef.current.spatialContinuity=spatialContinuity;
      if(campaignJourney&&!reviewMode)for(const id of progress.restoredLevels)engineRef.current.restoredWorlds.add(id);
      if(displayWorld)engineRef.current.audio.setMusicMix({...displayWorld.music,adaptive:initialConnected||displayWorld.music.adaptive});
      engineRef.current.plasmaProbe = plasmaProbe;
      engineRef.current.profiler.enabled = new URLSearchParams(window.location.search).get('perf') === '1';
      setProbeOn(plasmaProbe);
      engineRef.current.audio.setMuted(muted);
      engineRef.current.audio.init();
    } else {
      engineRef.current.loadSchema(schema);
    }

    engineRef.current.onLevelComplete = () => {
      completionConsumedRef.current = false;
      const eng = engineRef.current;
      if (!eng) return;
      const score = eng.state.score ?? 0;
      const combo = eng.state.combo ?? 0;
      const correct = eng.correctInRow ?? 0;
      const attempts = eng.challengeTrace.attempts();
      const survival = eng.challengeTrace.events.filter((e) => e.kind === 'survival');
      const lastSession: SessionEvidence = {
        cleanCorrects: attempts.filter((a) => a.correct && !a.hintActive).length,
        hintedCorrects: attempts.filter((a) => a.correct && a.hintActive).length,
        mathMisses: attempts.filter((a) => !a.correct).length,
        waveDeaths: survival.filter((e) => e.kind === 'survival' && e.failureClass === 'wave').length,
        timerDeaths: survival.filter((e) => e.kind === 'survival' && e.failureClass === 'timer').length,
      };
      const ctx = playRef.current;
      const done = describeLevelObjective(ctx.playlist[ctx.levelIdx]?.mathConfig);
      if(spatialContinuity&&reviewMode&&ctx.playlist[ctx.levelIdx+1])eng.prepareContinuation(ctx.playlist[ctx.levelIdx+1].id);
      setTransitioning(initialConnected&&reviewMode&&ctx.levelIdx+1<ctx.playlist.length);
      setCompletedLevel({
        where: reviewMode
          ? `REVIEW MODE · ${ctx.levelIdx + 1}/${ctx.playlist.length}`
          : `${ctx.activeSector ? ctx.activeSector.name : 'Custom'} · ${ctx.levelIdx + 1}/${ctx.playlist.length}`,
        label: done?.label ?? null,
        value: done?.value ?? null,
        hasNext: ctx.levelIdx + 1 < ctx.playlist.length,
      });
      sessionTotals.current={score:sessionTotals.current.score+score,combo:Math.max(sessionTotals.current.combo,combo)};
      if (!reviewMode) {
        const next=recordCampaignCompletion(progressRef.current,{sectorId:ctx.activeSector?.id??null,levelId:ctx.playlist[ctx.levelIdx]?.id??'',score,combo,correct,sessionScore:sessionTotals.current.score,sessionCombo:sessionTotals.current.combo,lastSession,now:Date.now()});
        progressRef.current=next;setProgress(next);saveProgress(next);
      }
      setLevelStats({ score, combo, correct });
      if (completionTimerRef.current != null) {
        window.clearTimeout(completionTimerRef.current);
      }
      if(spatialContinuity&&eng.continuity.pending){
        // Fixed simulation clock owns the handoff; hidden/paused sessions cannot skip it.
        eng.onContinuationReady=()=>{
          if(screenRef.current!=='playing'||engineRef.current!==eng||playRef.current.levelIdx!==ctx.levelIdx)return;
          setActiveSector(sectorForCampaignLevel(ctx.playlist[ctx.levelIdx+1].id));
          setLevelIdx(ctx.levelIdx+1);setTransitioning(false);
        };
        return;
      }
      completionTimerRef.current = window.setTimeout(() => {
        completionTimerRef.current = null;
        if(initialConnected && reviewMode && screenRef.current==='playing' && engineRef.current===eng && playRef.current.levelIdx===ctx.levelIdx && eng.state.status==='level_complete' && ctx.levelIdx+1<ctx.playlist.length){
          setActiveSector(sectorForCampaignLevel(ctx.playlist[ctx.levelIdx+1].id));
          setLevelIdx(ctx.levelIdx+1);setTransitioning(false);return;
        }
        setTransitioning(false);setScreen('cleared');
      }, initialConnected?1400:COMPLETION_HOLD_MS);
    };

    engineRef.current.start();

    let hudFrame = 0;
    let lastPerfPaint = 0;
    const paintHud = () => {
      const eng = engineRef.current;
      if (eng) {
        if(perfRef.current && performance.now()-lastPerfPaint>=500) {
          lastPerfPaint=performance.now();
          const p=eng.profiler.snapshot();
          perfRef.current.textContent=`${p.fps.toFixed(1)} FPS | P95 ${p.frameP95Ms.toFixed(1)} ms | sim ${p.updateP95Ms.toFixed(1)} ms | draw ${p.renderP95Ms.toFixed(1)} ms | long ${p.longFrames}`;
        }
        if(tutorialRef.current){const row=eng.state.zyx.currentRow;const text=row===0?'Find the number that completes 10. Tap the platform itself.':row===1?'Your path lights up. Use the number inside Zyrx for the next sum.':row===2?'Watch the real threat below. Zyrx reacts when danger is close.':row===3?'Mistakes return you to your last safe step. Try another answer.':'';if(tutorialRef.current.textContent!==text)tutorialRef.current.textContent=text;}
        if (scoreEl.current && scoreEl.current.textContent!==String(eng.state.score)) scoreEl.current.textContent = String(eng.state.score);
        if (comboEl.current && comboEl.current.textContent!==String(eng.state.combo)) comboEl.current.textContent = String(eng.state.combo);
        if (timeEl.current && timeEl.current.textContent!==`${eng.state.timeLeft.toFixed(1)}s`) timeEl.current.textContent = `${eng.state.timeLeft.toFixed(1)}s`;
        if(inventoryRef.current&&eng.adventure){
          const a=eng.adventure,energy=inventoryRef.current.querySelector('[data-energy]');
          const label=`Energy ${a.energy}`;if(energy&&energy.textContent!==label)energy.textContent=label;
          for(const button of inventoryRef.current.querySelectorAll<HTMLButtonElement>('button[data-power]')){
            const power=button.dataset.power as 'stabilize'|'time'|'shield';const disabled=!a.canUsePower(eng,power);if(button.disabled!==disabled)button.disabled=disabled;
          }
        }
        if (plasmaReadoutRef.current) {
          const view = eng.plasmaPresentation();
          if (view) {
            const delay = eng.config.wave.plasmaEntranceDelaySeconds ?? 2.5;
            const vertSpeed = eng.config.wave.plasmaVerticalSpeed ?? eng.config.wave.baseSpeed;
            const initialWaveY = eng.calculateNewLevelEntranceY();
            const shockFrontWorldY = view.physical.worldY;
            const initialCameraY = -eng.config.camera.targetOffsetY;
            const viewportH = view.physical.viewportBottom;
            const initialScreenY = (viewportH / 2) - initialCameraY + initialWaveY;
            const initialOffscreen = initialScreenY - viewportH;
            const predictedTimeRemaining = Math.max(0, (view.physical.screenY - viewportH) / (vertSpeed || 1));
            plasmaReadoutRef.current.textContent = [
              `Entrance Delay: ${delay.toFixed(2)}s`,
              `Vertical Speed: ${vertSpeed.toFixed(1)} units/s`,
              `Calculated initial physical wave Y: ${initialWaveY.toFixed(1)}`,
              `Calculated shock-front world Y: ${shockFrontWorldY.toFixed(1)}`,
              `Initial projected shock-front screen Y: ${initialScreenY.toFixed(1)} px`,
              `Viewport bottom: ${viewportH.toFixed(0)} px`,
              `Initial offscreen amount: ${initialOffscreen.toFixed(1)} px`,
              `Predicted time until viewport entry: ${predictedTimeRemaining.toFixed(2)}s`,
              `Current physical gap: ${view.physicalGap.toFixed(1)}`,
              `Current projected screen Y: ${view.physical.screenY.toFixed(1)} px`,
            ].join('\n');
          } else {
            plasmaReadoutRef.current.textContent = '';
          }
        }
      }
      hudFrame = requestAnimationFrame(paintHud);
    };
    hudFrame = requestAnimationFrame(paintHud);

    /** HUD / form controls must not be treated as gameplay taps. */
    const isUiEventTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof Element)) return false;
      return Boolean(
        target.closest(
          'button, a, input, textarea, select, label, [data-ui], [data-calibrate], [role="button"]'
        )
      );
    };

    const handleClick = (e: MouseEvent) => {
      if (screen !== 'playing') return;
      if (calibrationModeRef.current) return;
      if (engineRef.current?.state.status !== 'playing') return;
      if (isUiEventTarget(e.target)) return;
      engineRef.current?.handleRenderedInput(e.clientX, e.clientY);
    };
    const handleTouch = (e: TouchEvent) => {
      if (screen !== 'playing') return;
      if (calibrationModeRef.current) return;
      if (engineRef.current?.state.status !== 'playing') return;
      // Critical: do NOT preventDefault on HUD buttons — that blocks the
      // synthetic click React needs for onClick on mobile.
      if (isUiEventTarget(e.target)) return;
      e.preventDefault();
      const t = e.changedTouches[0];
      if (t) engineRef.current?.handleRenderedInput(t.clientX, t.clientY);
    };

    const root = surfaceRef.current;
    if (!root) return;
    root.addEventListener('click', handleClick);
    root.addEventListener('touchend', handleTouch, { passive: false });

    return () => {
      cancelAnimationFrame(hudFrame);
      root.removeEventListener('click', handleClick);
      root.removeEventListener('touchend', handleTouch);
    };
  }, [screen, levelIdx, playlist, reviewMode]);

  useEffect(() => () => destroyEngine(), [destroyEngine]);
  useEffect(()=>{if(screen!=='playing')setTransitioning(false);},[screen]);

  // Cleanup on leave play flow
  useEffect(() => {
    if (screen !== 'playing' && screen !== 'cleared' && screen !== 'ready') {
      destroyEngine();
    }
  }, [screen, destroyEngine]);

  // Sync state context into telemetry authority
  useEffect(() => {
    telemetry.setContext({
      screen,
      levelId: playlist[levelIdx]?.id ?? null,
      sectorId: activeSector?.id ?? null,
      reviewMode,
      reviewUnlockAllLevels,
    });
  }, [screen, levelIdx, playlist, activeSector, reviewMode, reviewUnlockAllLevels]);

  // ── Actions ─────────────────────────────────────────────────────────────
  const startSector = (sector: SectorDef, levelIndex = 0) => {
    setActiveSector(sector);
    setPlaylist(sector.levels);
    setLevelIdx(Math.max(0, Math.min(levelIndex, sector.levels.length - 1)));
    sessionTotals.current={score:0,combo:0};
    setScreen('ready');
  };

  const continueCampaign = () => {
    const sector = CAMPAIGN_SECTORS.find((s) => s.id === progress.resumeSectorId) ?? CAMPAIGN_SECTORS[0];
    if (!isSectorUnlocked(sector) && sector.id !== CAMPAIGN_SECTORS[0].id) {
      startSector(CAMPAIGN_SECTORS[0], 0);
      return;
    }
    startSector(sector, progress.resumeLevelIndex || 0);
  };

  const toggleMute = () => {
    setMuted((m) => {
      const next = !m;
      try { localStorage.setItem(MUTE_KEY, next ? '1' : '0'); } catch { /* ignore */ }
      engineRef.current?.audio.setMuted(next);
      return next;
    });
  };

  const startCustom = () => {
    const targets = targetsInput.split(',').map(s => parseInt(s.trim())).filter(n => !isNaN(n) && n > 0);
    if (targets.length === 0) return;

    const newPlaylist: LevelSchema[] = targets.map((t, i) => {
      let mathConfig: LevelSchema['mathConfig'];
      if (mathMode === 'SUM_TO') mathConfig = { mode: 'SUM_TO', target: t };
      else if (mathMode === 'SKIP_COUNT') mathConfig = { mode: 'SKIP_COUNT', step: t };
      else if (mathMode === 'MULTIPLY') mathConfig = { mode: 'MULTIPLY', factor: customFactor || t, minMultiplier: 1, maxMultiplier: 12 };
      else mathConfig = { mode: 'DIFFERENCE', maxValue: t };

      return {
        id: `custom_${i}`,
        mathConfig,
        progressionVector: CUSTOM_VECTORS[i % CUSTOM_VECTORS.length],
        theme: CUSTOM_THEMES[i % CUSTOM_THEMES.length],
      };
    });

    setActiveSector(null);
    setPlaylist(newPlaylist);
    setLevelIdx(0);
    sessionTotals.current={score:0,combo:0};
    setScreen('ready');
  };

  const beginPlay = () => {
    engineRef.current?.setCalibrationFrozen(false);
    setScreen('playing');
  };

  const stepReview = (delta: number) => {
    const levels = campaignReviewPlaylist();
    const next = (levelIdx + delta + levels.length) % levels.length;
    setActiveSector(sectorForCampaignLevel(levels[next].id));
    setLevelIdx(next);
    setReviewList(false);
  };

  const openReviewLevel = (index: number) => {
    const levels = campaignReviewPlaylist();
    const next = Math.max(0, Math.min(levels.length - 1, index));
    setActiveSector(sectorForCampaignLevel(levels[next].id));
    setLevelIdx(next);
    setReviewList(false);
    setScreen('ready');
  };

  const proceedNext = () => {
    if (completionConsumedRef.current) return;
    completionConsumedRef.current = true;
    if (reviewMode) {
      // Review never writes campaign progress.
      if (levelIdx + 1 < playlist.length) {
        stepReview(1);
        setScreen('ready');
      } else {
        setReviewList(true);
        setScreen('ready');
      }
      return;
    }

    // Completion was committed by the engine callback. Navigation is not a
    // second scoring or persistence authority.
    if (levelIdx + 1 < playlist.length) {
      engineRef.current?.setCalibrationFrozen(true);
      setLevelIdx(i => i + 1);
      setScreen('ready');
    } else {
      setScreen(activeSector ? 'campaign' : 'title');
      destroyEngine();
    }
  };

  const quitToMenu = () => {
    destroyEngine();
    if (reviewMode) {
      setReviewList(true);
      setScreen('ready');
      return;
    }
    setScreen(activeSector ? 'campaign' : 'title');
  };

  const isSectorUnlocked = (sector: SectorDef) => {
    return isSectorNormallyUnlocked(sector, progress.sectorsCleared);
  };

  const canSelectSector = (sector: SectorDef) => {
    return canSelectCampaignSector(sector, progress.sectorsCleared, reviewMode, reviewUnlockAllLevels);
  };

  const canSelectLevel = (levelId: string) => {
    return canSelectCampaignLevel(levelId, progress.sectorsCleared, reviewMode, reviewUnlockAllLevels);
  };

  // ── Render helpers ──────────────────────────────────────────────────────
  const modeLabel = (mode: string) => {
    switch (mode) {
      case 'SUM_TO': return 'Sum To';
      case 'SKIP_COUNT': return 'Skip Count';
      case 'MULTIPLY': return 'Multiply';
      case 'DIFFERENCE': return 'Difference';
      default: return mode;
    }
  };

  // ── Screens ─────────────────────────────────────────────────────────────
  return (
    <div ref={surfaceRef} style={displayWorld?{'--jm-accent':displayWorld.interface.accent,'--jm-panel':displayWorld.interface.panel,'--jm-text':displayWorld.interface.text,'--jm-hud-opacity':displayWorld.interface.hudOpacity} as any:undefined} className={`game-wrapper ${displayWorld?'world-skinned':''} ${screen === 'playing' ? 'is-playing' : ''}`}>
      {/* Canvas always present when needed */}
      {(screen === 'playing' || screen === 'cleared' || screen === 'ready') && (<>
        {initialAdventure==='living'&&screen==='playing'&&<button type="button" className="adventure-stabilize" data-ui="true" onClick={()=>{const e=engineRef.current;if(e)e.adventure?.stabilize(e);}}>Stabilize · 2 energy</button>}
        {(initialAdventure==='world'||initialAdventure==='expedition'||initialAdventure==='branching'||initialAdventure==='universe'||initialAdventure==='terrain')&&screen==='playing'&&<div ref={inventoryRef} className="adventure-inventory" data-ui="true" aria-label="Adventure powers"><span data-energy="true">Energy 0</span>
          <button data-power="stabilize" disabled onClick={()=>{const e=engineRef.current;if(e)e.adventure?.usePower(e,'stabilize');}}>Stabilize · 2</button>
          <button data-power="time" disabled onClick={()=>{const e=engineRef.current;if(e)e.adventure?.usePower(e,'time');}}>Time +2s · 2</button>
          <button data-power="shield" disabled onClick={()=>{const e=engineRef.current;if(e)e.adventure?.usePower(e,'shield');}}>Shield · 3</button>
        </div>}
            <canvas
          ref={canvasRef}
          width={500}
          height={800}
        />
      </>)}

      {screen==='playing'&&transitioning&&!spatialContinuity&&<div className="journey-transition" aria-label="World restored, continuing ascent"/>}
      {screen==='playing'&&tutorialMode&&playlist[levelIdx]?.id==='f1_sum10'&&<div ref={tutorialRef} className="journey-coach" data-ui="true" aria-live="polite"/>}
      {screen === 'playing' && showPerf && <div data-ui="true" ref={perfRef} style={{position:'absolute',left:8,bottom:52,zIndex:80,pointerEvents:'none',background:'#000c',color:'#fff',font:'11px monospace',padding:6}}>Measuring frames…</div>}

      {/* ═══ GET READY — objective orientation before play ═══ */}
      {screen === 'ready' && (() => {
        const obj = describeLevelObjective(playlist[levelIdx]?.mathConfig);
        return (
          <div className="ready-screen" onClick={beginPlay} onTouchEnd={(e) => { e.preventDefault(); beginPlay(); }}>
            <div>
              <div className="ready-kicker">Get Ready</div>
              {obj ? (
                <>
                  <div className="ready-label">{obj.label}</div>
                  <div className="ready-value">{obj.value}</div>
                </>
              ) : (
                <div className="ready-label">Level {levelIdx + 1}</div>
              )}
              <div className="ready-tap">Tap to launch</div>
              {reviewMode && (
                <div className="ready-meta">{playlist[levelIdx]?.id} · {levelIdx + 1}/{playlist.length}</div>
              )}
              {activeSector && !reviewMode && (
                <div className="ready-meta">{activeSector.name} · L{levelIdx + 1}/{playlist.length}</div>
              )}
            </div>
          </div>
        );
      })()}

      {/* ═══ TITLE SCREEN ═══ */}
      {screen === 'title' && (
        <div className="menu-screen absolute inset-0 flex z-50 overflow-hidden">
          {/* Starfield decoration */}
          <div className="absolute inset-0 pointer-events-none">
            {Array.from({ length: 40 }).map((_, i) => (
              <div
                key={i}
                className="absolute"
                style={{
                  width: Math.random() > 0.8 ? 2 : 1,
                  height: Math.random() > 0.8 ? 2 : 1,
                  left: `${Math.random() * 100}%`,
                  top: `${Math.random() * 100}%`,
                  opacity: 0.3 + Math.random() * 0.7,
                }}
              />
            ))}
          </div>

          <div className="relative max-w-md">
            <div className="eyebrow">Path of the Numerix</div>
            <h1 className="brand-title">JUMPMATH</h1>
            <p className="lede">Arithmetic fluency under calm pressure.</p>
            <p className="fine">Ages 7–11 · short home sessions</p><p className="fine">{experience.mode==='adventure'?'Adventure':'Journey'} restoration · {progress.restoredLevels.length}/30 worlds</p>

            <nav className="mode-launches" aria-label="Game experience"><a aria-current={experience.mode==='journey'?'page':undefined} href="?experience=journey&scene=sanctuary">Journey · relaxed recovery</a><a aria-current={experience.mode==='adventure'?'page':undefined} href="?experience=adventure&scene=tidal">Adventure · saved expedition</a><a href="?reviewMode=1&reviewUnlock=1&worldPreset=lattice&level=f1_sum10&tutorial=1">Practice first jump</a></nav><details className="mode-launches" data-ui="true"><summary>Experimental worlds &amp; development</summary><a href="?reviewMode=1&reviewUnlock=1&worldPreset=lattice&adventure=4&connected=1&scene=canopy">Expedition · review</a><a href="?reviewMode=1&reviewUnlock=1&worldPreset=lattice&scene=observatory">Observatory · review</a><a href="?reviewMode=1&reviewUnlock=1&worldPreset=lattice&adventure=2">Living Adventure · review</a><a href="?reviewMode=1&reviewUnlock=1&worldPreset=lattice&adventure=5&connected=2&scene=archive">Branching expedition · review</a><a href="?reviewMode=1&reviewUnlock=1&worldPreset=lattice&adventure=6&connected=2&scene=archive">Living Universe · divergent sums</a><a href="?reviewMode=1&reviewUnlock=1&worldPreset=lattice&adventure=6&connected=2&scene=lantern">Lantern Gates · expressive adventure</a><a href="?composer=1">World Composer</a><p>Journey and Adventure have separate saves. Review sessions never save campaign progress.</p></details>
            <div>
              {progress.resumeSectorId && (
                <button
                  onClick={continueCampaign}
                  className="btn-primary"
                >
                  Continue
                </button>
              )}
              <button
                onClick={() => setScreen('campaign')}
                className="btn-primary"
              >
                Campaign
              </button>
              <button
                onClick={() => setScreen('custom')}
                className="btn-secondary"
              >
                Custom Mission
              </button>
              <button
                onClick={() => setScreen('stats')}
                className="btn-ghost"
              >
                Stats & Records
              </button>
              <button
                onClick={toggleMute}
                className="btn-ghost"
              >
                {muted ? 'Sound off' : 'Sound on'}
              </button>
              <button
                onClick={() => {
                  // Start Foundation L1 then open calibration after short delay via campaign
                  alert('Start a level, then tap CALIBRATE on the game screen for live visual tuning.');
                }}
                className="btn-ghost btn-amber"
              >
                Visual Calibration
              </button>
              <button
                type="button"
                onClick={(e) => {
                  telemetry.recordEvent('INPUT', 'settings_button_pressed', { screen, source: 'title_menu' });
                  openSettings(e);
                }}
                className="btn-ghost"
                data-ui="true"
              >
                Settings / Review
              </button>
            </div>

            {progress.highScore > 0 && (
              <div>
                Best Score <span>{progress.highScore}</span>
                {' · '}
                Best Combo <span>{progress.bestCombo}×</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══ CAMPAIGN SELECT ═══ */}
      {screen === 'campaign' && (
        <div className="menu-screen menu-scroll absolute inset-0 z-50 overflow-y-auto">
          <div className="max-w-md mx-auto px-5 py-8">
            <button
              onClick={() => {
                telemetry.recordEvent('NAVIGATION', 'back_to_title');
                setScreen('title');
              }}
              className="menu-back"
            >
              ← Back
            </button>
            <h2 className="menu-title">Sectors</h2>
            <p className="fine menu-intro">Practice one skill family at a time. Clear a sector when the facts start to feel quiet.</p>

            <div>
              {CAMPAIGN_SECTORS.map((sector, idx) => {
                const normallyUnlocked = isSectorUnlocked(sector);
                const selectable = canSelectSector(sector);
                const cleared = progress.sectorsCleared.includes(sector.id);
                return (
                  <button
                    key={sector.id}
                    disabled={!selectable}
                    onClick={() => {
                      if (!selectable) {
                        telemetry.recordEvent('CAMPAIGN', 'sector_selection_blocked', { sectorId: sector.id });
                        return;
                      }
                      telemetry.recordEvent('CAMPAIGN', 'sector_selected', { sectorId: sector.id, normallyUnlocked });
                      startSector(sector);
                    }}
                    className={`sector-card ${selectable ? '' : 'is-locked'}`}
                  >
                    <div className="flex items-start gap-4">
                      <div>
                        {sector.badge}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-2">
                            {sector.name}
                            {!normallyUnlocked && selectable && (
                              <span className="review-chip text-xs">REVIEW</span>
                            )}
                          </span>
                          {cleared && <span>Cleared</span>}
                        </div>
                        <p>{sector.description}</p>
                        <div>
                          {sector.levels.length} levels · {normallyUnlocked ? 'Ready' : selectable ? 'Temporarily accessible via Review Mode' : `Clear ${sector.unlockRequirement} sector${sector.unlockRequirement > 1 ? 's' : ''} to unlock`}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ═══ CUSTOM MISSION ═══ */}
      {screen === 'custom' && (
        <div className="absolute inset-0 z-50 overflow-y-auto">
          <div className="max-w-md mx-auto px-5 py-8">
            <button onClick={() => setScreen('title')}>
              ← Back
            </button>
            <h2>Custom Mission</h2>

            <div>
              <div>
                <label>Operation Mode</label>
                <div>
                  {(['SUM_TO', 'SKIP_COUNT', 'MULTIPLY', 'DIFFERENCE'] as const).map(m => (
                    <button
                      key={m}
                      onClick={() => setMathMode(m)}
                    >
                      {modeLabel(m)}
                    </button>
                  ))}
                </div>
              </div>

              {mathMode === 'MULTIPLY' && (
                <div>
                  <label>Factor (times table)</label>
                  <input
                    type="number"
                    min={2}
                    max={12}
                    value={customFactor}
                    onChange={e => setCustomFactor(Math.max(2, Math.min(12, parseInt(e.target.value) || 2)))}
                  />
                </div>
              )}

              <div>
                <label>
                  {mathMode === 'SUM_TO' && 'Targets (CSV)'}
                  {mathMode === 'SKIP_COUNT' && 'Step sizes (CSV)'}
                  {mathMode === 'MULTIPLY' && 'Ignored — uses factor above'}
                  {mathMode === 'DIFFERENCE' && 'Max values (CSV)'}
                </label>
                <input
                  type="text"
                  value={targetsInput}
                  onChange={e => setTargetsInput(e.target.value)}
                  disabled={mathMode === 'MULTIPLY'}
                  placeholder="10, 20, 30"
                />
              </div>

              <button
                onClick={startCustom}
              >
                Launch Hyper-Jump
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ STATS ═══ */}
      {screen === 'stats' && (
        <div className="absolute inset-0 z-50 overflow-y-auto">
          <div className="max-w-md mx-auto px-5 py-8">
            <button onClick={() => setScreen('title')}>
              ← Back
            </button>
            <h2>Records</h2>
            <p>
              For a parent. This is practice, not a mastery score. No ads in play. The Foundation campaign stays free.
            </p>

            <div>
              {[
                { label: 'High Score', value: progress.highScore },
                { label: 'Best Combo', value: `${progress.bestCombo}×` },
                { label: 'Total Correct', value: progress.totalCorrect },
                { label: 'Levels continued', value: progress.totalGames },
              ].map(stat => (
                <div key={stat.label}>
                  <div>{stat.value}</div>
                  <div>{stat.label}</div>
                </div>
              ))}
            </div>

            {progress.lastSession && (
              <div>
                <div>Last level</div>
                <p>
                  {progress.lastSession.cleanCorrects} clean · {progress.lastSession.hintedCorrects} with hint · {progress.lastSession.mathMisses} misses
                  {(progress.lastSession.waveDeaths + progress.lastSession.timerDeaths) > 0
                    ? ` · front ${progress.lastSession.waveDeaths} · clock ${progress.lastSession.timerDeaths}`
                    : ''}
                </p>
              </div>
            )}

            <h3>Sector Progress</h3>
            <div>
              {CAMPAIGN_SECTORS.map(s => (
                <div key={s.id} className="flex">
                  <span>{s.badge}</span>
                  <span className="flex-1">{s.name}</span>
                  <span>
                    {progress.sectorsCleared.includes(s.id) ? 'Cleared' : '—'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ═══ LEVEL / SECTOR CLEARED ═══ */}
      {screen === 'cleared' && completedLevel && (
          <div className="clear-screen" data-ui="true">
            <div className="clear-card">
              <div className="ready-kicker">{completedLevel.hasNext ? 'Level clear' : 'Sector cleared'}</div>
              <div className="clear-where">{completedLevel.where}</div>
              {completedLevel.label != null && completedLevel.value != null && (
                <>
                  <div className="ready-label">{completedLevel.label}</div>
                  <div className="clear-next-value">{completedLevel.value}</div>
                </>
              )}
              <div className="clear-stats">
                <div><b>{levelStats.score}</b><span>Score</span></div>
                <div><b>{levelStats.combo}×</b><span>Combo</span></div>
                <div><b>{levelStats.correct}</b><span>Correct</span></div>
              </div>
              <button type="button" className="btn-primary" data-ui="true" onClick={proceedNext}>
                {completedLevel.hasNext ? 'Continue' : 'Return to sectors'}
              </button>
              <button type="button" className="btn-ghost" data-ui="true" onClick={quitToMenu}>
                Quit to menu
              </button>
            </div>
          </div>
      )}

      {/* ═══ IN-GAME HUD OVERLAY ═══ */}
      {screen === 'playing' && (
        <div className="play-hud">
          <button
            type="button"
            data-ui="true"
            onClick={openSettings}
          >
            Menu
          </button>
          <div className="play-stats">
            <span>SCORE <b ref={scoreEl}>0</b></span>
            <span>COMBO <b ref={comboEl}>0</b></span>
          </div>
          <span className="play-time">TIME <b ref={timeEl}>0.0s</b></span>
          {reviewMode && <span className="review-chip">Review</span>}
        </div>
      )}

      {(screen === 'ready' || screen === 'title' || screen === 'campaign') && (
        <button
          type="button"
          className="settings-launch"
          data-ui="true"
          onClick={(e) => {
            e.stopPropagation();
            telemetry.recordEvent('INPUT', 'settings_button_pressed', { screen, inputType: 'click' });
            openSettings(e);
          }}
        >
          Settings
        </button>
      )}

      {reviewMode && reviewList && (
        <div className="menu-screen menu-scroll review-list absolute inset-0 z-50 overflow-y-auto" data-ui="true">
          <div className="max-w-md mx-auto px-5 py-8">
            <button
              onClick={() => {
                telemetry.recordEvent('REVIEW', 'level_select_closed');
                setReviewList(false);
              }}
              className="menu-back mb-3"
              type="button"
            >
              ← Back
            </button>
            <div className="flex items-center justify-between">
              <div className="eyebrow">REVIEW MODE</div>
              <span className="review-chip text-xs">
                {reviewUnlockAllLevels ? 'ALL UNLOCKED' : 'NORMAL LOCKS'}
              </span>
            </div>
            <h2 className="menu-title">All 30 levels</h2>
            <p className="fine menu-intro">Inspection only. Campaign progress is not written.</p>
            {campaignReviewPlaylist().map((level, index) => {
              const sector = sectorForCampaignLevel(level.id);
              const normallyUnlocked = isLevelNormallyUnlocked(level.id, progress.sectorsCleared);
              const selectable = canSelectLevel(level.id);
              return (
                <button
                  key={level.id}
                  type="button"
                  data-ui="true"
                  disabled={!selectable}
                  className={`sector-card ${selectable ? '' : 'is-locked'}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!selectable) {
                      telemetry.recordEvent('REVIEW', 'level_selection_blocked', { levelId: level.id, index });
                      return;
                    }
                    telemetry.recordEvent('REVIEW', 'level_selected', { levelId: level.id, index });
                    openReviewLevel(index);
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span>
                      {index + 1}. {sector?.name ?? 'Campaign'} · {level.id}
                    </span>
                    {!normallyUnlocked && selectable && (
                      <span className="review-chip text-xs">REVIEW</span>
                    )}
                    {!selectable && (
                      <span className="text-xs text-slate-500">Locked</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {screen === 'playing' && probeOn && (
        <div className="plasma-lab" data-ui="true">
          <div className="ready-kicker">Plasma lab</div>
          <div className="plasma-lab-controls">
            <button type="button" data-ui="true" onClick={(event) => { event.stopPropagation(); engineRef.current?.freezePlasmaTime(); }}>Freeze time</button>
            <button type="button" data-ui="true" onClick={(event) => { event.stopPropagation(); engineRef.current?.moveLabPlayer(-1); }}>Move player up</button>
            <button type="button" data-ui="true" onClick={(event) => { event.stopPropagation(); engineRef.current?.moveLabPlayer(1); }}>Move player down</button>
            <button type="button" data-ui="true" onClick={(event) => { event.stopPropagation(); engineRef.current?.moveLabCamera(-1); }}>Move camera up</button>
            <button type="button" data-ui="true" onClick={(event) => { event.stopPropagation(); engineRef.current?.moveLabCamera(1); }}>Move camera down</button>
            <button type="button" data-ui="true" onClick={(event) => { event.stopPropagation(); engineRef.current?.advancePlasmaTime(); }}>Advance time (dt)</button>
            <button type="button" data-ui="true" onClick={(event) => { event.stopPropagation(); engineRef.current?.playPlasmaPursuit(); }}>Play pursuit</button>
            <button type="button" data-ui="true" onClick={(event) => { event.stopPropagation(); engineRef.current?.resetPlasmaLab(); }}>Reset</button>
          </div>
          <div className="plasma-lab-presets">
            <span className="plasma-lab-label">Presets:</span>
            {[900, 700, 520, 90, 26].map((gap) => (
              <button key={gap} type="button" data-ui="true" onClick={(event) => { event.stopPropagation(); engineRef.current?.inspectPlasma(gap); }}>
                {gap}
              </button>
            ))}
            <button
              type="button"
              data-ui="true"
              className="btn-lab-configured"
              onClick={(event) => {
                event.stopPropagation();
                engineRef.current?.testNewLevelEntrance();
              }}
            >
              TEST NEW LEVEL ENTRANCE
            </button>
          </div>
          <pre ref={plasmaReadoutRef} className="plasma-readout" />
        </div>
      )}

      {playMenu && !calibrationMode && (
        <div className="play-menu" data-ui="true" onClick={(e) => { if (e.target === e.currentTarget) cancelSettings(); }}>
          <div className="play-menu-modal" data-ui="true">
            {/* PERSISTENT HEADER */}
            <div className="play-menu-header">
              <div className="play-menu-title-block">
                <span className="ready-kicker">Settings</span>
                <span className="play-menu-subtitle">
                  {reviewMode ? 'REVIEW MODE' : (activeSector ? activeSector.name : (playlist[levelIdx] ? 'CUSTOM' : 'MAIN MENU'))} · {playlist[levelIdx] ? `L${levelIdx + 1}/${playlist.length || 1}` : 'STANDBY'}
                </span>
              </div>
              <button
                type="button"
                className="btn-close-x"
                aria-label="Close"
                onClick={cancelSettings}
                data-ui="true"
              >
                ✕
              </button>
            </div>

            {/* SCROLLABLE CONTENT BODY */}
            <div className="play-menu-body">
              {/* PLASMA SECTION */}
              <div className="settings-section plasma-tuning-section" data-ui="true">
                <div className="section-title">PLASMA</div>
                
                {/* Entrance Delay */}
                <div className="tuning-item">
                  <div className="tuning-row-header">
                    <span className="tuning-label">Entrance Delay</span>
                    <span className="tuning-readout">
                      <strong>{stagedPlasma.entranceDelaySeconds.toFixed(2)}</strong> <span className="tuning-unit">seconds</span>
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={5.0}
                    step={0.25}
                    value={stagedPlasma.entranceDelaySeconds}
                    onChange={(e) => setStagedPlasma((prev) => ({ ...prev, entranceDelaySeconds: Number(e.target.value) }))}
                    className="tuning-slider"
                  />
                  <div className="tuning-button-row">
                    <button type="button" className="btn-tuning-step" onClick={() => setStagedPlasma((p) => ({ ...p, entranceDelaySeconds: Math.max(0.5, +(p.entranceDelaySeconds - 0.25).toFixed(2)) }))}>-0.25s</button>
                    <button type="button" className="btn-tuning-step" onClick={() => setStagedPlasma((p) => ({ ...p, entranceDelaySeconds: Math.min(5.0, +(p.entranceDelaySeconds + 0.25).toFixed(2)) }))}>+0.25s</button>
                    <button type="button" className="btn-tuning-reset" onClick={() => setStagedPlasma((p) => ({ ...p, entranceDelaySeconds: 2.5 }))}>Reset to Baseline (2.5s)</button>
                  </div>
                </div>

                {/* Vertical Speed */}
                <div className="tuning-item">
                  <div className="tuning-row-header">
                    <span className="tuning-label">Vertical Speed</span>
                    <span className="tuning-readout">
                      <strong>{stagedPlasma.verticalSpeed}</strong> <span className="tuning-unit">units/s</span>
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={80}
                    step={1}
                    value={stagedPlasma.verticalSpeed}
                    onChange={(e) => setStagedPlasma((prev) => ({ ...prev, verticalSpeed: Number(e.target.value) }))}
                    className="tuning-slider"
                  />
                  <div className="tuning-button-row">
                    <button type="button" className="btn-tuning-step" onClick={() => setStagedPlasma((p) => ({ ...p, verticalSpeed: Math.max(10, p.verticalSpeed - 2) }))}>-2</button>
                    <button type="button" className="btn-tuning-step" onClick={() => setStagedPlasma((p) => ({ ...p, verticalSpeed: Math.min(80, p.verticalSpeed + 2) }))}>+2</button>
                    <button type="button" className="btn-tuning-reset" onClick={() => setStagedPlasma((p) => ({ ...p, verticalSpeed: 28 }))}>Reset to Baseline (28)</button>
                  </div>
                </div>
              </div>

              {/* PLASMA REVIEW LAB LAUNCH */}
              <div className="settings-section">
                <button
                  type="button"
                  className="btn-secondary w-full"
                  onClick={() => {
                    setProbeOn((p) => !p);
                    setPlayMenu(false);
                    engineRef.current?.setCalibrationFrozen(false);
                  }}
                >
                  {probeOn ? 'Close Plasma Review Lab' : 'Open Plasma Review Lab'}
                </button>
              </div>

              {/* AUDIO */}
              <div className="settings-section">
                <button
                  type="button"
                  className="btn-ghost w-full"
                  onClick={() => setStagedMuted((m) => !m)}
                >
                  {stagedMuted ? 'Audio off (click to unmute)' : 'Audio on (click to mute)'}
                </button>
              </div>

              {/* REVIEW / DEVELOPMENT */}
              <div className="settings-section settings-review" data-ui="true">
                <div className="ready-kicker">Review / development</div>
                <button
                  type="button"
                  className="btn-secondary w-full"
                  onClick={() => {
                    if (reviewMode) {
                      if(initialAdventure||initialWorldPreview||initialConnected||initialScene||campaignJourney){location.href='?';return;}
                      telemetry.recordEvent('REVIEW', 'review_mode_changed', { enabled: false });
                      setReviewMode(false);
                      setReviewList(false);
                      return;
                    }
                    telemetry.recordEvent('REVIEW', 'review_mode_changed', { enabled: true });
                    const levels = campaignReviewPlaylist();
                    const currentId = playlist[levelIdx]?.id;
                    const nextIndex = Math.max(0, levels.findIndex((level) => level.id === currentId));
                    setPlaylist(levels);
                    setLevelIdx(nextIndex === -1 ? 0 : nextIndex);
                    setActiveSector(sectorForCampaignLevel(levels[nextIndex === -1 ? 0 : nextIndex].id));
                    setReviewMode(true);
                  }}
                >
                  Review Mode {reviewMode ? 'On' : 'Off'}
                </button>
                {reviewMode && (
                  <div className="mt-2 flex flex-col gap-2">
                    <label className="flex items-center gap-2 cursor-pointer text-sm text-cyan-200 select-none py-1">
                      <input
                        type="checkbox"
                        checked={reviewUnlockAllLevels}
                        onChange={(e) => {
                          const val = e.target.checked;
                          telemetry.recordEvent('REVIEW', 'review_unlock_changed', { enabled: val });
                          setReviewUnlockAllLevels(val);
                        }}
                        className="rounded border-cyan-500 text-cyan-400 focus:ring-0"
                      />
                      <span>Unlock all levels for review</span>
                    </label>
                    <div className="fine">{playlist[levelIdx]?.id ? (playlist[levelIdx].id + ' · ' + (sectorForCampaignLevel(playlist[levelIdx].id)?.name ?? '')) : 'Standby'}</div>
                    <button type="button" className="btn-ghost" onClick={() => stepReview(-1)}>Previous Level</button>
                    <button type="button" className="btn-ghost" onClick={() => stepReview(1)}>Next Level</button>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => {
                        telemetry.recordEvent('REVIEW', 'level_select_opened');
                        setReviewList(true);
                      }}
                    >
                      Level Select
                    </button>
                  </div>
                )}
              </div>

              {/* DEVELOPMENT TELEMETRY */}
              <div className="settings-section settings-telemetry" data-ui="true">
                <div className="flex items-center justify-between">
                  <div className="ready-kicker">Development Telemetry</div>
                  <span className="text-xs font-mono text-cyan-300">#{telemetry.getSequence()}</span>
                </div>
                <label className="flex items-center gap-2 cursor-pointer text-sm text-cyan-200 select-none py-1 mt-1">
                  <input
                    type="checkbox"
                    checked={telemetryEnabled}
                    onChange={(e) => {
                      const val = e.target.checked;
                      setTelemetryEnabled(val);
                      telemetry.setEnabled(val);
                    }}
                    className="rounded border-cyan-500 text-cyan-400 focus:ring-0"
                  />
                  <span>Development Telemetry: {telemetryEnabled ? 'ON' : 'OFF'}</span>
                </label>
                <div className="flex items-center gap-2 mt-2">
                  <button
                    type="button"
                    className="btn-ghost flex-1 text-xs"
                    onClick={handleCopyDiagnostics}
                  >
                    {copyDiagSuccess ? '✓ Copied JSON' : 'Copy Diagnostics'}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost flex-1 text-xs"
                    onClick={handleDownloadDiagnostics}
                  >
                    Download JSON
                  </button>
                </div>
                {telemetry.getErrors().length > 0 && (
                  <div className="text-xs text-rose-400 mt-1">
                    Captured Errors: {telemetry.getErrors().length}
                  </div>
                )}
              </div>

              {/* TOOLS & ACTIONS */}
              <div className="settings-section flex flex-col gap-2">
                <button
                  type="button"
                  className="btn-secondary"
                  data-calibrate="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPlayMenu(false);
                    enterCalibration();
                  }}
                >
                  Visual calibration
                </button>
                <button
                  type="button"
                  className="btn-ghost text-red-400"
                  onClick={() => {
                    cancelSettings();
                    engineRef.current?.cleanup();
                    setScreen(activeSector ? 'campaign' : 'title');
                  }}
                >
                  Leave level
                </button>
              </div>
            </div>

            {/* PERSISTENT FOOTER */}
            <div className="play-menu-footer">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setStagedPlasma({ entranceDelaySeconds: 2.5, verticalSpeed: 28 })}
              >
                Reset
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={cancelSettings}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={applySettings}
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ CALIBRATION MODE — game stays visible, frozen ═══ */}
      {calibrationMode && (
        <>
          {/* Freeze badge — does not cover ATL center */}
          <div className="absolute pointer-events-none flex">
            <div>
              Calibration Mode · Frozen
            </div>
          </div>

          {/* Collapsed tab */}
          {calCollapsed ? (
            <button
              onClick={() => setCalCollapsed(false)}
              className="absolute"
            >
              Expand Controls
            </button>
          ) : (
            <div className="absolute overflow-y-auto">
              <div className="flex">
                <div>Visual Calibration</div>
                <div className="flex">
                  <button onClick={() => setCalDock('left')}>Left</button>
                  <button onClick={() => setCalDock('bottom')}>Bottom</button>
                  <button onClick={() => setCalDock('right')}>Right</button>
                  <button onClick={() => setCalCollapsed(true)}>Collapse</button>
                </div>
              </div>

              {/* Ambient Target */}
              <div>
                <div>Ambient Target</div>

                {/* Size */}
                <div>
                  <div className="flex">
                    <span>Size</span>
                    <span>{visualCal.ambientTarget.targetNumberScale.toFixed(2)}×</span>
                  </div>
                  <div className="flex">
                    <button type="button"
                      onClick={() => previewVisual({ ambientTarget: { ...visualCal.ambientTarget, targetNumberScale: visualCal.ambientTarget.targetNumberScale - 0.01 } })}>−</button>
                    <input type="range" min={0.5} max={2} step={0.01} className="flex-1"
                      value={visualCal.ambientTarget.targetNumberScale}
                      onChange={(e) => previewVisual({ ambientTarget: { ...visualCal.ambientTarget, targetNumberScale: parseFloat(e.target.value) } })} />
                    <button type="button"
                      onClick={() => previewVisual({ ambientTarget: { ...visualCal.ambientTarget, targetNumberScale: visualCal.ambientTarget.targetNumberScale + 0.01 } })}>+</button>
                  </div>
                </div>

                {/* Y */}
                <div>
                  <div className="flex">
                    <span>Position Y</span>
                    <span>{visualCal.ambientTarget.targetNumberOffsetY} px</span>
                  </div>
                  <div className="flex">
                    <button type="button"
                      onClick={() => previewVisual({ ambientTarget: { ...visualCal.ambientTarget, targetNumberOffsetY: visualCal.ambientTarget.targetNumberOffsetY - 1 } })}>−</button>
                    <input type="range" min={-200} max={200} step={1} className="flex-1"
                      value={visualCal.ambientTarget.targetNumberOffsetY}
                      onChange={(e) => previewVisual({ ambientTarget: { ...visualCal.ambientTarget, targetNumberOffsetY: parseInt(e.target.value, 10) } })} />
                    <button type="button"
                      onClick={() => previewVisual({ ambientTarget: { ...visualCal.ambientTarget, targetNumberOffsetY: visualCal.ambientTarget.targetNumberOffsetY + 1 } })}>+</button>
                  </div>
                </div>

                {/* Opacity */}
                <div>
                  <div className="flex">
                    <span>Opacity</span>
                    <span>{visualCal.ambientTarget.targetNumberOpacity.toFixed(2)}</span>
                  </div>
                  <div className="flex">
                    <button type="button"
                      onClick={() => previewVisual({ ambientTarget: { ...visualCal.ambientTarget, targetNumberOpacity: visualCal.ambientTarget.targetNumberOpacity - 0.01 } })}>−</button>
                    <input type="range" min={0.05} max={1} step={0.01} className="flex-1"
                      value={visualCal.ambientTarget.targetNumberOpacity}
                      onChange={(e) => previewVisual({ ambientTarget: { ...visualCal.ambientTarget, targetNumberOpacity: parseFloat(e.target.value) } })} />
                    <button type="button"
                      onClick={() => previewVisual({ ambientTarget: { ...visualCal.ambientTarget, targetNumberOpacity: visualCal.ambientTarget.targetNumberOpacity + 0.01 } })}>+</button>
                  </div>
                </div>
              </div>

              {/* Goal Indicator */}
              <div>
                <div>Goal Indicator</div>

                <div>
                  <div className="flex">
                    <span>Size</span>
                    <span>{visualCal.goalIndicator.scale.toFixed(2)}×</span>
                  </div>
                  <div className="flex">
                    <button type="button"
                      onClick={() => previewVisual({ goalIndicator: { ...visualCal.goalIndicator, scale: visualCal.goalIndicator.scale - 0.05 } })}>−</button>
                    <input type="range" min={0.5} max={4} step={0.05} className="flex-1"
                      value={visualCal.goalIndicator.scale}
                      onChange={(e) => previewVisual({ goalIndicator: { ...visualCal.goalIndicator, scale: parseFloat(e.target.value) } })} />
                    <button type="button"
                      onClick={() => previewVisual({ goalIndicator: { ...visualCal.goalIndicator, scale: visualCal.goalIndicator.scale + 0.05 } })}>+</button>
                  </div>
                </div>

                <div>
                  <div className="flex">
                    <span>Position Y</span>
                    <span>{visualCal.goalIndicator.offsetY} px</span>
                  </div>
                  <div className="flex">
                    <button type="button"
                      onClick={() => previewVisual({ goalIndicator: { ...visualCal.goalIndicator, offsetY: visualCal.goalIndicator.offsetY - 1 } })}>−</button>
                    <input type="range" min={-200} max={200} step={1} className="flex-1"
                      value={visualCal.goalIndicator.offsetY}
                      onChange={(e) => previewVisual({ goalIndicator: { ...visualCal.goalIndicator, offsetY: parseInt(e.target.value, 10) } })} />
                    <button type="button"
                      onClick={() => previewVisual({ goalIndicator: { ...visualCal.goalIndicator, offsetY: visualCal.goalIndicator.offsetY + 1 } })}>+</button>
                  </div>
                </div>
              </div>

              {importOpen && (
                <div>
                  <textarea
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    placeholder='Paste visual config JSON…'
                  />
                  <div className="flex">
                    <button onClick={handleImportConfig} className="flex-1">Import Preview</button>
                    <button onClick={() => setImportOpen(false)}>Close</button>
                  </div>
                </div>
              )}

              <div>
                <button onClick={applyCalibration}>Apply</button>
                <button onClick={() => exitCalibration(true)}>Cancel</button>
                <button onClick={handleResetToDefaults}>Reset</button>
              </div>
              <div>
                <button onClick={handleCopyConfig}>
                  {copyDone ? 'Copied!' : 'Copy Config'}
                </button>
                <button onClick={handleDownloadConfig}>Download</button>
              </div>
              <div>
                <button onClick={() => setImportOpen(true)}>Import Config</button>
                <button onClick={handleRestoreProduction}>Restore Production Defaults</button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
