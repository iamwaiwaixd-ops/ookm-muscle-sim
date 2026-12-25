import { createTranslator } from './i18n.js?v=27';
import { MUSCLES, MUSCLE_MAP, evaluateAllMuscles, normToPercent, classifyPosition } from './muscles.js?v=27';
import { EXERCISES, EXERCISE_MAP, LEGACY_ID_MAP, getExercisesByMuscle, sampleExercisePose } from './exercises.js?v=27';

const TRAINING_LOG_BASE_URL = 'https://iamwaiwaixd-ops.github.io/ookm-training-log/';
import { renderSkeletonScene, STATE_COLORS } from './skeleton.js?v=27';
import { renderMiniView } from './miniview.js?v=27';
import {
  computeResistanceCurve,
  sampleCurveTorque,
  renderResistanceCurveChart,
  isAdjustableCableExercise,
  isStanceAdjustableExercise,
  getDefaultPulleyHeight,
  getDefaultStancePct,
  stancePctToPulleyX3D,
  pulleyHeightToSvgY,
  classifyLiveCurveProfile,
} from './resistanceCurve.js?v=27';

const STORAGE_LANG_KEY = 'ookm_muscle_sim_lang';
const STORAGE_THEME_KEY = 'ookm_muscle_sim_theme';
const safeStorage = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch {} },
};

function readSavedTheme() {
  const saved = safeStorage.get(STORAGE_THEME_KEY);
  return saved === 'original' || saved === 'bold-v3' ? saved : 'bold-v3';
}

const FREE_PRESETS = {
  neutral: { bodyTilt: 0, spine: 0, shoulder: 10, plane: 0, rot: 0, elbow: 12, hip: 4, knee: 6, ankle: 0 },
  overhead: { bodyTilt: 0, spine: -4, shoulder: 170, plane: 0, rot: 0, elbow: 120, hip: 4, knee: 6, ankle: 0 },
  squat: { bodyTilt: 32, spine: 2, shoulder: 45, plane: 0, rot: 0, elbow: 35, hip: 112, knee: 120, ankle: 28 },
  hinge: { bodyTilt: 76, spine: 0, shoulder: 74, plane: 0, rot: 0, elbow: 6, hip: 92, knee: 14, ankle: 4 },
  curl: { bodyTilt: 0, spine: 0, shoulder: 25, plane: 0, rot: 0, elbow: 136, hip: 6, knee: 8, ankle: 0 },
  lateral: { bodyTilt: 0, spine: 0, shoulder: 90, plane: 88, rot: 90, elbow: 15, hip: 4, knee: 6, ankle: 0 },
};

const JOINT_CONFIGS = [
  { key: 'shoulder', labelKey: 'jointShoulder', min: -60, max: 180, step: 1 },
  { key: 'plane', labelKey: 'jointPlane', min: -60, max: 120, step: 1 },
  { key: 'rot', labelKey: 'jointRot', min: -90, max: 120, step: 1 },
  { key: 'elbow', labelKey: 'jointElbow', min: 0, max: 150, step: 1 },
  { key: 'hip', labelKey: 'jointHip', min: -30, max: 135, step: 1 },
  { key: 'knee', labelKey: 'jointKnee', min: 0, max: 140, step: 1 },
  { key: 'ankle', labelKey: 'jointAnkle', min: -85, max: 40, step: 1 },
  { key: 'spine', labelKey: 'jointSpine', min: -20, max: 50, step: 1 },
];

const state = {
  lang: safeStorage.get(STORAGE_LANG_KEY) === 'en' ? 'en' : 'zh',
  theme: readSavedTheme(),
  mode: 'exercise', // 'exercise' | 'free'
  selectedMuscleId: 'chest',
  selectedExerciseId: 'barbell_bench_press',
  chestRegionFilter: 'all', // 'all' | 'upper' | 'mid' | 'lower'
  pulleyHeightOverride: null, // null = exercise default, or 0..100 custom height
  progress: 0.35, // 0 (longest) -> 1 (shortest)
  isPlaying: true,
  animDir: 1, // +1 concentric, -1 eccentric
  dwellTimer: 0,
  speed: 1,
  customPoseOverride: null,
  freePose: { ...FREE_PRESETS.neutral },
  freeFilter: 'all',
  spotlightMuscleId: null,
  showAllMuscles: false,
  showForceVector: true,
  showAngles: true,
  fineTuneOpen: false,
  miniViewOverride: null, // null = auto from exercise, or 'top' | 'front'
  prevNorms: null,
  activeStates: {}, // muscleId -> 'lengthening' | 'shortening' | 'isometric'
  idleResetTimer: null,
  tween: null, // { from, to, start, duration }
  deferredInstallPrompt: null,
  isOfflineReady: false,
};

const t = createTranslator(() => state.lang);

// DOM references populated on init
const dom = {};

function $(id) {
  return document.getElementById(id);
}

function getCurrentExercise() {
  return EXERCISE_MAP[state.selectedExerciseId] || getExercisesByMuscle(state.selectedMuscleId)[0] || EXERCISES[0];
}

function resetExercisePlayback(ex = getCurrentExercise()) {
  const start = typeof ex.startAt === 'number' ? ex.startAt : 0;
  state.progress = start;
  state.animDir = start >= 1 ? -1 : 1;
  state.dwellTimer = 0.45;
  state.prevNorms = null;
}

function getActivePose() {
  if (state.mode === 'free') {
    return state.freePose;
  }
  if (state.customPoseOverride) {
    return state.customPoseOverride;
  }
  return sampleExercisePose(getCurrentExercise(), state.progress);
}

function getTensionBadgeInfo(tp) {
  if (tp === 'lengthened') return { cls: 'tp-lengthened', key: 'tpLengthened' };
  if (tp === 'shortened') return { cls: 'tp-shortened', key: 'tpShortened' };
  return { cls: 'tp-overall', key: 'tpOverall' };
}

function getProfileBadgeInfo(rp) {
  if (rp === 'descending') return { cls: 'rp-descending', key: 'rpDescending' };
  if (rp === 'ascending') return { cls: 'rp-ascending', key: 'rpAscending' };
  return { cls: 'rp-overall', key: 'rpOverall' };
}

function getChestRegionBadgeInfo(cr) {
  if (cr === 'upper') return { cls: 'cr-upper', key: 'chestUpper' };
  if (cr === 'mid') return { cls: 'cr-mid', key: 'chestMid' };
  if (cr === 'lower') return { cls: 'cr-lower', key: 'chestLower' };
  return null;
}

function getMuscleLengthKey(ml) {
  if (ml === 'lengthened') return 'mlLengthened';
  if (ml === 'shortened') return 'mlShortened';
  if (ml === 'machine') return 'mlMachine';
  return 'mlMid';
}
function hardestText(ex) {
  return (ex.hardest_label && ex.hardest_label[state.lang]) || ex.hardest_at || '';
}
function renderDualBadgesHtml(ex) {
  const cr = getChestRegionBadgeInfo(ex.chest_region);
  const crHtml = cr ? `<span class="pos-badge ${cr.cls}">${t(cr.key)}</span>` : '';
  return `<div class="ex-badges">${crHtml}<span class="pos-badge tp-overall">${t('hardestPrefix')}${hardestText(ex)}</span><span class="pos-badge rp-overall">${t('muscleLengthPrefix')}${t(getMuscleLengthKey(ex.muscle_length))}</span></div>`;
}

function getTrainingLogUrl(ex) {
  if (!ex || !ex.wger_id) return TRAINING_LOG_BASE_URL;
  return `${TRAINING_LOG_BASE_URL}?exercise=${encodeURIComponent(ex.wger_id)}`;
}

function resolveInitialExerciseFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = (params.get('exercise') || params.get('ex') || '').trim();
    if (!raw) return null;
    const mappedId = LEGACY_ID_MAP[raw] || raw;
    return EXERCISE_MAP[mappedId] || EXERCISES.find((e) => e.wger_id === raw) || null;
  } catch {
    return null;
  }
}

function getPositionBadgeKey(pos) {
  if (pos === 'shortened') return 'posShortenedBadge';
  if (pos === 'lengthened') return 'posLengthenedBadge';
  if (pos === 'mid_lengthened') return 'posMidLengthenedBadge';
  return 'posMidBadge';
}

function getPositionShortKey(pos) {
  if (pos === 'shortened') return 'posShortened';
  if (pos === 'lengthened') return 'posLengthened';
  if (pos === 'mid_lengthened') return 'posMidLengthened';
  return 'posMid';
}

function getStateLabel(muscleState, short = false) {
  if (muscleState === 'lengthening') return t(short ? 'stateLengtheningShort' : 'stateLengthening');
  if (muscleState === 'shortening') return t(short ? 'stateShorteningShort' : 'stateShortening');
  return t(short ? 'stateIsometricShort' : 'stateIsometric');
}

function getStateIcon(muscleState) {
  if (muscleState === 'lengthening') return '↔';
  if (muscleState === 'shortening') return '→←';
  return '=';
}

/**
 * Evaluate all muscles and update velocity-based lengthening/shortening/isometric states.
 */
function computeMuscleEval(pose, isContinuousAnim = false) {
  const threshold = isContinuousAnim ? 0.00035 : 0.0009;
  const raw = evaluateAllMuscles(pose, state.prevNorms, threshold);

  // Save current norms for next comparison
  const nextNorms = {};
  for (const m of MUSCLES) {
    nextNorms[m.id] = raw[m.id].norm;
    if (isContinuousAnim) {
      if (state.dwellTimer > 0) {
        raw[m.id].state = 'isometric';
      }
      state.activeStates[m.id] = raw[m.id].state;
    } else if (raw[m.id].state !== 'isometric') {
      state.activeStates[m.id] = raw[m.id].state;
    } else if (state.activeStates[m.id]) {
      // Keep sticky movement state briefly while dragging slowly
      raw[m.id].state = state.activeStates[m.id];
    }
  }
  state.prevNorms = nextNorms;
  return raw;
}

function scheduleIdleIsometricReset() {
  clearTimeout(state.idleResetTimer);
  state.idleResetTimer = setTimeout(() => {
    for (const m of MUSCLES) {
      state.activeStates[m.id] = 'isometric';
    }
    renderFrame(false);
  }, 520);
}

function renderStaticText() {
  document.documentElement.lang = state.lang === 'zh' ? 'zh-Hant' : 'en';
  dom.appTitle.textContent = t('appTitle');
  dom.appSubtitle.textContent = t('appSubtitle');
  dom.langToggle.textContent = t('langToggle');
  dom.infoBtn.textContent = t('infoBtn');
  dom.installBtn.textContent = t('installBtn');
  dom.offlineBadge.textContent = t('offlineReady');
  dom.tabExercise.textContent = t('modeExercise');
  dom.tabFree.textContent = t('modeFree');

  dom.lblSelectMuscle.textContent = t('selectMuscle');
  dom.lblSelectExercise.textContent = t('selectExercise');
  dom.freeHint.textContent = t('freeModeHint');

  dom.toggleAllLabel.textContent = t('showAllMuscles');
  dom.toggleForceLabel.textContent = t('showForceVector');
  dom.toggleAnglesLabel.textContent = t('showAngles');

  dom.legendLengthening.textContent = t('stateLengtheningShort');
  dom.legendShortening.textContent = t('stateShorteningShort');
  dom.legendIsometric.textContent = t('stateIsometricShort');

  dom.repProgressLabel.textContent = t('repProgress');
  dom.repLeftLabel.textContent = t('longestPoint');
  dom.repMidLabel.textContent = t('midPoint');
  dom.repRightLabel.textContent = t('shortestPoint');
  dom.rangeVsAbsHint.textContent = t('rangeVsAbsHint');
  if (dom.rcTitle) dom.rcTitle.textContent = t('curveTitle');
  if (dom.pulleyHeightLabel) dom.pulleyHeightLabel.textContent = t('pulleyHeightLabel');
  if (dom.btnPulleyLow) dom.btnPulleyLow.textContent = t('pulleyLow');
  if (dom.btnPulleyMid) dom.btnPulleyMid.textContent = t('pulleyMid');
  if (dom.btnPulleyHigh) dom.btnPulleyHigh.textContent = t('pulleyHigh');
  if (dom.btnPulleyReset) dom.btnPulleyReset.textContent = t('pulleyReset');
  dom.btnJumpLongest.textContent = t('jumpLongest');
  dom.btnJumpMid.textContent = t('jumpMid');
  dom.btnJumpShortest.textContent = t('jumpShortest');
  dom.btnResetExercise.textContent = t('resetToExercise');
  dom.btnResetFree.textContent = t('resetPose');

  dom.teachingTitle.textContent = t('teachingNoteTitle');
  dom.fineTuneSummary.textContent = t('fineTuneJoints');
  dom.freeSlidersTitle.textContent = t('jointSlidersTitle');
  dom.liveMusclesTitle.textContent = t('liveMusclesTitle');
  dom.liveMusclesHint.textContent = t('tapToSpotlight');

  dom.presetNeutral.textContent = t('presetNeutral');
  dom.presetOverhead.textContent = t('presetOverhead');
  dom.presetSquat.textContent = t('presetSquat');
  dom.presetHinge.textContent = t('presetHinge');
  dom.presetCurl.textContent = t('presetCurl');
  dom.presetLateral.textContent = t('presetLateral');

  dom.filterAll.textContent = t('allMusclesFilter');
  dom.filterUpper.textContent = t('upperFilter');
  dom.filterLower.textContent = t('lowerFilter');
  dom.filterCore.textContent = t('coreFilter');

  dom.disclaimerText.textContent = t('disclaimerBanner');
  dom.modalTitle.textContent = t('disclaimerModalTitle');
  dom.modalBody1.textContent = t('disclaimerModalBody1');
  dom.modalBody2.textContent = t('disclaimerModalBody2');
  if (dom.modalTorqueNote) dom.modalTorqueNote.textContent = t('torqueVsTensionNote');
  dom.modalInstallTitle.textContent = t('installHelpTitle');
  dom.modalInstallIOS.textContent = t('installHelpIOS');
  dom.modalInstallAndroid.textContent = t('installHelpAndroid');
  dom.modalClose.textContent = t('close');
  if (dom.settingsBtn) dom.settingsBtn.textContent = t('settingsBtn');
  if (dom.settingsModalTitle) dom.settingsModalTitle.textContent = t('settingsTitle');
  if (dom.themeSectionLabel) dom.themeSectionLabel.textContent = t('themeSectionLabel');
  if (dom.themeNameOriginal) dom.themeNameOriginal.textContent = t('themeNameOriginal');
  if (dom.themeDescBoldV3) dom.themeDescBoldV3.textContent = t('themeDescBoldV3');
  if (dom.themeDescOriginal) dom.themeDescOriginal.textContent = t('themeDescOriginal');
  if (dom.settingsModalClose) dom.settingsModalClose.textContent = t('close');
  if (dom.v3HeroEyebrow) dom.v3HeroEyebrow.textContent = t('appSubtitle');
  if (dom.v3HeroRepLbl) dom.v3HeroRepLbl.textContent = state.lang === 'zh' ? '動作行程' : 'ROM';
}

function applyTheme(nextTheme, persist = true) {
  const valid = nextTheme === 'original' ? 'original' : 'bold-v3';
  state.theme = valid;
  document.documentElement.dataset.theme = valid;
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', valid === 'bold-v3' ? '#060608' : '#0B1324');
  if (persist) safeStorage.set(STORAGE_THEME_KEY, valid);
  if (dom.themeBtnBoldV3) {
    dom.themeBtnBoldV3.classList.toggle('active', valid === 'bold-v3');
    dom.themeBtnBoldV3.setAttribute('aria-checked', String(valid === 'bold-v3'));
  }
  if (dom.themeBtnOriginal) {
    dom.themeBtnOriginal.classList.toggle('active', valid === 'original');
    dom.themeBtnOriginal.setAttribute('aria-checked', String(valid === 'original'));
  }
}

function renderMusclePills() {
  dom.muscleGrid.innerHTML = '';
  for (const m of MUSCLES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `muscle-pill${m.id === state.selectedMuscleId ? ' active' : ''}`;
    btn.dataset.region = m.region;
    btn.innerHTML = `
      <span class="pill-name">${m.name[state.lang]}</span>
      <span class="pill-sub">${state.lang === 'zh' ? m.name.en : m.name.zh}</span>
    `;
    btn.addEventListener('click', () => {
      state.selectedMuscleId = m.id;
      const exList = getExercisesByMuscle(m.id);
      if (exList.length) {
        state.selectedExerciseId = exList[0].id;
      }
      state.customPoseOverride = null;
      state.miniViewOverride = null;
      state.pulleyHeightOverride = null;
      resetExercisePlayback(getCurrentExercise());
      renderMusclePills();
      renderExerciseCards();
      renderTeachingCard();
      syncSlidersToPose();
      renderFrame(false);
    });
    dom.muscleGrid.appendChild(btn);
  }
}

function getVisibleExercisesForCurrentMuscle() {
  const list = getExercisesByMuscle(state.selectedMuscleId);
  if (state.selectedMuscleId !== 'chest') return list;
  if (state.chestRegionFilter === 'all') return list;
  return list.filter((e) => e.chest_region === state.chestRegionFilter);
}

function renderExerciseCards() {
  const list = getVisibleExercisesForCurrentMuscle();
  dom.exerciseList.innerHTML = '';

  if (state.selectedMuscleId === 'chest') {
    const bar = document.createElement('div');
    bar.className = 'chest-subfilter-bar';
    const opts = [
      { key: 'all', labelKey: 'chestAll' },
      { key: 'upper', labelKey: 'chestUpper' },
      { key: 'mid', labelKey: 'chestMid' },
      { key: 'lower', labelKey: 'chestLower' },
    ];
    for (const opt of opts) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chest-sub-pill${state.chestRegionFilter === opt.key ? ' active' : ''}`;
      btn.dataset.chestRegion = opt.key;
      btn.textContent = t(opt.labelKey);
      btn.addEventListener('click', () => {
        state.chestRegionFilter = opt.key;
        const nextList = getVisibleExercisesForCurrentMuscle();
        if (nextList.length && !nextList.some((e) => e.id === state.selectedExerciseId)) {
          state.selectedExerciseId = nextList[0].id;
          state.customPoseOverride = null;
          state.miniViewOverride = null;
          resetExercisePlayback(nextList[0]);
        }
        renderExerciseCards();
        renderTeachingCard();
        syncSlidersToPose();
        renderFrame(false);
      });
      bar.appendChild(btn);
    }
    dom.exerciseList.appendChild(bar);
  }

  for (const ex of list) {
    const card = document.createElement('div');
    card.role = 'button';
    card.tabIndex = 0;
    card.className = `exercise-card${ex.id === state.selectedExerciseId ? ' active' : ''}`;
    card.dataset.exerciseId = ex.id;
    const selectThis = () => {
      state.selectedExerciseId = ex.id;
      state.customPoseOverride = null;
      state.miniViewOverride = null;
      state.pulleyHeightOverride = null;
      resetExercisePlayback(ex);
      renderExerciseCards();
      renderTeachingCard();
      syncSlidersToPose();
      renderFrame(false);
    };
    card.innerHTML = `
      <div class="ex-card-top">
        <span class="ex-name">${ex.name[state.lang]}</span>
        ${renderDualBadgesHtml(ex)}
      </div>
      <div class="ex-card-foot">
        <span class="ex-sub">${state.lang === 'zh' ? ex.name.en : ex.name.zh}</span>
        <a class="card-log-link" href="${getTrainingLogUrl(ex)}" target="_blank" rel="noopener">${t('openTrainingLog')}</a>
      </div>
    `;
    card.addEventListener('click', (e) => {
      if (e.target.closest('.card-log-link')) {
        e.stopPropagation();
        return;
      }
      selectThis();
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectThis();
      }
    });
    dom.exerciseList.appendChild(card);
  }
}

function renderTeachingCard() {
  const ex = getCurrentExercise();
  const note = ex.notes[state.lang];
  const muscle = MUSCLE_MAP[ex.muscleId];

  dom.teachingHeaderBadges.innerHTML = renderDualBadgesHtml(ex);
  dom.teachingExName.textContent = `${muscle.name[state.lang]} · ${ex.name[state.lang]}`;
  if (dom.btnTrainingLog) {
    dom.btnTrainingLog.href = getTrainingLogUrl(ex);
    dom.btnTrainingLog.textContent = t('openTrainingLog');
  }
  dom.teachingSummary.textContent = note.summary;
  if (dom.torqueNoteBanner) {
    if (ex.torqueNote && ex.torqueNote[state.lang]) {
      dom.torqueNoteBanner.textContent = ex.torqueNote[state.lang];
      dom.torqueNoteBanner.hidden = false;
    } else if (ex.forceType === 'cable') {
      dom.torqueNoteBanner.textContent = t('torqueVsTensionNote');
      dom.torqueNoteBanner.hidden = false;
    } else {
      dom.torqueNoteBanner.hidden = true;
    }
  }

  dom.teachingMeta.innerHTML = `
    <div class="meta-row"><span class="meta-k">${t('peakZoneLabel')}</span><span class="meta-v">${note.peak}</span></div>
    <div class="meta-row"><span class="meta-k">${t('longestLabel')}</span><span class="meta-v">${note.longest}</span></div>
    <div class="meta-row"><span class="meta-k">${t('shortestLabel')}</span><span class="meta-v">${note.shortest}</span></div>
    <div class="meta-row"><span class="meta-k">${t('cueLabel')}</span><span class="meta-v">${note.cue}</span></div>
  `;

  if (ex.planeNote) {
    dom.planeNoteBanner.textContent = t(ex.planeNote);
    dom.planeNoteBanner.hidden = false;
  } else {
    dom.planeNoteBanner.hidden = true;
  }

  // Update peak zone visual highlight bar on the rep slider
  const [pStart, pEnd] = ex.peakRange;
  dom.peakRangeBar.style.left = `${(pStart * 100).toFixed(1)}%`;
  dom.peakRangeBar.style.width = `${((pEnd - pStart) * 100).toFixed(1)}%`;

  // Sync Bold v3 Hero Band verbatim (hidden in Original theme)
  if (dom.v3HeroMuscleEn) dom.v3HeroMuscleEn.textContent = muscle.name.en;
  if (dom.v3HeroMuscleZh) dom.v3HeroMuscleZh.textContent = muscle.name[state.lang];
  if (dom.v3HeroExName) dom.v3HeroExName.textContent = ex.name[state.lang];
  if (dom.v3HeroSummary) dom.v3HeroSummary.textContent = note.summary;
  if (dom.v3HeroLogLink) {
    dom.v3HeroLogLink.href = getTrainingLogUrl(ex);
    dom.v3HeroLogLink.textContent = t('openTrainingLog');
  }
  if (dom.v3HeroTags) {
    const cr = getChestRegionBadgeInfo(ex.chest_region);
    dom.v3HeroTags.textContent = [cr ? t(cr.key) : null, `${t('hardestPrefix')}${hardestText(ex)}`, `${t('muscleLengthPrefix')}${t(getMuscleLengthKey(ex.muscle_length))}`].filter(Boolean).join(' · ');
  }
}

function buildJointSliders(container, targetMode) {
  container.innerHTML = '';
  for (const cfg of JOINT_CONFIGS) {
    const row = document.createElement('div');
    row.className = 'slider-row';
    row.innerHTML = `
      <div class="slider-header">
        <label for="${targetMode}-${cfg.key}">${t(cfg.labelKey)}</label>
        <span class="slider-val" id="${targetMode}-${cfg.key}-val">0°</span>
      </div>
      <input type="range" id="${targetMode}-${cfg.key}" min="${cfg.min}" max="${cfg.max}" step="${cfg.step}" value="0" />
    `;
    const input = row.querySelector('input');
    input.addEventListener('input', () => {
      const val = Number(input.value);
      if (targetMode === 'free') {
        state.freePose[cfg.key] = val;
      } else {
        state.isPlaying = false;
        state.tween = null;
        if (!state.customPoseOverride) {
          state.customPoseOverride = { ...sampleExercisePose(getCurrentExercise(), state.progress) };
        }
        state.customPoseOverride[cfg.key] = val;
        updatePlayButton();
      }
      $(`${targetMode}-${cfg.key}-val`).textContent = `${Math.round(val)}°`;
      renderFrame(false);
      scheduleIdleIsometricReset();
    });
    container.appendChild(row);
  }
}

function setSliderGroup(prefix, pose) {
  for (const cfg of JOINT_CONFIGS) {
    const input = $(`${prefix}-${cfg.key}`);
    const valEl = $(`${prefix}-${cfg.key}-val`);
    if (!input || !valEl) continue;
    const v = Math.round(pose[cfg.key] || 0);
    // Skip redundant writes so an actively dragged thumb is never fought
    if (input.value !== String(v)) input.value = String(v);
    valEl.textContent = `${v}°`;
  }
}

function getExercisePose() {
  return state.customPoseOverride || sampleExercisePose(getCurrentExercise(), state.progress);
}

function syncSlidersToPose() {
  // Always sync BOTH groups from their true poses (fixes stale values at rep endpoints)
  setSliderGroup('ex', getExercisePose());
  setSliderGroup('free', state.freePose);
  const pct = Math.round(state.progress * 100);
  if (dom.repSlider.value !== String(pct)) dom.repSlider.value = String(pct);
  dom.repPctVal.textContent = `${pct}%`;
  dom.btnResetExercise.hidden = !state.customPoseOverride;
  dom.modifiedPill.hidden = !state.customPoseOverride;
}

function updatePlayButton() {
  const html = state.isPlaying
    ? `<span class="icon">❚❚</span> ${t('pause')}`
    : `<span class="icon">▶</span> ${t('play')}`;
  dom.btnPlay.innerHTML = html;
  dom.btnPlay.classList.toggle('playing', state.isPlaying);
  if (dom.v3HeroPlayBtn) {
    dom.v3HeroPlayBtn.innerHTML = `${html} →`;
  }
}

function updateModeVisibility() {
  const isEx = state.mode === 'exercise';
  dom.tabExercise.classList.toggle('active', isEx);
  dom.tabFree.classList.toggle('active', !isEx);
  dom.exerciseSelectors.hidden = !isEx;
  dom.exerciseControls.hidden = !isEx;
  dom.teachingSection.hidden = !isEx;
  dom.freeControls.hidden = isEx;
  dom.freeMuscleSection.hidden = isEx;
  dom.toggleAllWrap.hidden = !isEx;
  dom.toggleForceWrap.hidden = !isEx;
  if (!isEx) {
    dom.planeNoteBanner.hidden = true;
  } else {
    renderTeachingCard();
  }
  syncSlidersToPose();
}

function renderFreeMuscleCards(muscleEval) {
  dom.freeMuscleGrid.innerHTML = '';
  const visible = MUSCLES.filter((m) => state.freeFilter === 'all' || m.region === state.freeFilter);

  for (const m of visible) {
    const ev = muscleEval[m.id];
    const isSpot = state.spotlightMuscleId === m.id;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `muscle-stat-card state-${ev.state}${isSpot ? ' spotlight' : ''}`;
    card.innerHTML = `
      <div class="ms-top">
        <span class="ms-name">${m.name[state.lang]}</span>
        <span class="ms-pct">${ev.pct}%</span>
      </div>
      <div class="ms-bar-track">
        <div class="ms-bar-fill state-${ev.state}" style="width:${(ev.norm * 100).toFixed(0)}%"></div>
      </div>
      <div class="ms-bottom">
        <span class="ms-state-tag state-${ev.state}">${getStateIcon(ev.state)} ${getStateLabel(ev.state, true)}</span>
        <span class="ms-zone">${t('absZonePrefix')}${t(getPositionShortKey(ev.zone))}</span>
      </div>
    `;
    card.addEventListener('click', () => {
      state.spotlightMuscleId = state.spotlightMuscleId === m.id ? null : m.id;
      renderFrame(false);
    });
    dom.freeMuscleGrid.appendChild(card);
  }
}

/**
 * Render one complete frame: muscle math, SVG skeleton, live HUD badges, and live readouts.
 */
function renderFrame(isContinuousAnim = false) {
  const pose = getActivePose();
  const exercise = state.mode === 'exercise' ? getCurrentExercise() : null;
  const muscleEval = computeMuscleEval(pose, isContinuousAnim);

  let isPeakTension = false;
  if (exercise && !state.customPoseOverride) {
    const [pStart, pEnd] = exercise.peakRange;
    isPeakTension = state.progress >= pStart && state.progress <= pEnd;
  }

  // Render SVG scene
  const isStanceEx = !!(state.mode === 'exercise' && exercise && isStanceAdjustableExercise(exercise));
  const customPulleyH = (state.mode === 'exercise' && exercise && isAdjustableCableExercise(exercise))
    ? state.pulleyHeightOverride
    : null;
  const customPulleyY = (!isStanceEx && typeof customPulleyH === 'number') ? pulleyHeightToSvgY(customPulleyH) : null;
  const customPulleyX = (isStanceEx && typeof customPulleyH === 'number') ? (260 + (customPulleyH / 100) * 90) : null;

  renderSkeletonScene(dom.svgStage, {
    pose,
    muscleEval,
    mode: state.mode,
    exercise,
    targetMuscleId: state.mode === 'exercise' ? state.selectedMuscleId : null,
    spotlightMuscleId: state.mode === 'free' ? state.spotlightMuscleId : null,
    freeFilter: state.freeFilter,
    showAllMuscles: state.showAllMuscles,
    showForceVector: state.showForceVector,
    showAngles: state.showAngles,
    isPeakTension,
    customPulleyY,
    customPulleyX,
    foreshortenLabel: t('foreshortened'),
    onSelectMuscle: (mId) => {
      if (state.mode === 'free') {
        state.spotlightMuscleId = state.spotlightMuscleId === mId ? null : mId;
        renderFrame(false);
      }
    },
  });

  // Update stage live HUD badge
  const focusId = state.mode === 'exercise' ? state.selectedMuscleId : state.spotlightMuscleId;
  if (focusId && muscleEval[focusId]) {
    const m = MUSCLE_MAP[focusId];
    const ev = muscleEval[focusId];
    dom.hudMuscleName.textContent = m.name[state.lang];
    dom.hudStatePill.className = `hud-state-pill state-${ev.state}`;
    dom.hudStatePill.textContent = `${getStateIcon(ev.state)} ${getStateLabel(ev.state, true)}`;
    dom.hudLengthVal.textContent = `${ev.pct}% · ${t('absZonePrefix')}${t(getPositionShortKey(ev.zone))}`;
    dom.hudLengthBar.style.width = `${(ev.norm * 100).toFixed(0)}%`;
    dom.hudLengthBar.className = `hud-length-fill state-${ev.state}`;
    if (state.mode === 'exercise' && exercise) {
      const nA = m.computeNorm(sampleExercisePose(exercise, 0));
      const nB = m.computeNorm(sampleExercisePose(exercise, 1));
      const minN = Math.max(0, Math.min(nA, nB));
      const maxN = Math.min(1, Math.max(nA, nB));
      dom.hudExBracket.style.left = `${(minN * 100).toFixed(1)}%`;
      dom.hudExBracket.style.width = `${Math.max(4, (maxN - minN) * 100).toFixed(1)}%`;
      dom.hudExBracket.hidden = false;
    } else {
      dom.hudExBracket.hidden = true;
    }
    dom.stageHud.hidden = false;
  } else {
    // Free mode with no spotlight: summarize actively moving muscles
    dom.hudExBracket.hidden = true;
    const moving = MUSCLES.filter((m) => muscleEval[m.id].state !== 'isometric');
    dom.hudMuscleName.textContent =
      moving.length > 0
        ? moving.slice(0, 3).map((m) => m.name[state.lang]).join(' · ')
        : t('modeFree');
    const primaryState = moving[0] ? muscleEval[moving[0].id].state : 'isometric';
    dom.hudStatePill.className = `hud-state-pill state-${primaryState}`;
    dom.hudStatePill.textContent = `${getStateIcon(primaryState)} ${getStateLabel(primaryState, true)}`;
    dom.hudLengthVal.textContent = moving.length > 0 ? `${moving.length} ${state.lang === 'zh' ? '組肌群變化中' : 'muscles changing'}` : t('tapToSpotlight');
    dom.hudLengthBar.style.width = '50%';
    dom.hudLengthBar.className = `hud-length-fill state-${primaryState}`;
    dom.stageHud.hidden = false;
  }

  // Peak tension floating pill
  dom.peakTensionPill.hidden = !(state.mode === 'exercise' && isPeakTension);
  dom.peakTensionPill.textContent = t('peakTensionActive');

  // Force vector caption
  if (state.mode === 'exercise' && state.showForceVector && exercise) {
    dom.forceLegendBadge.hidden = false;
    dom.forceLegendBadge.className = `force-badge force-${exercise.forceType}`;
    dom.forceLegendBadge.textContent = exercise.forceType === 'cable' ? `↗ ${t('forceCable')}` : `↓ ${t('forceGravity')}`;
  } else {
    dom.forceLegendBadge.hidden = true;
  }

  // Sync every slider / readout with the pose actually rendered this frame
  syncSlidersToPose();
  if (state.mode === 'exercise' && exercise && dom.pulleySliderBlock) {
    const adjustable = isAdjustableCableExercise(exercise);
    dom.pulleySliderBlock.hidden = !adjustable;
    if (adjustable) {
      if (dom.pulleyHeightLabel) dom.pulleyHeightLabel.textContent = isStanceEx ? t('stanceLabel') : t('pulleyHeightLabel');
      if (dom.btnPulleyLow) dom.btnPulleyLow.textContent = isStanceEx ? t('stanceForward') : t('pulleyLow');
      if (dom.btnPulleyMid) dom.btnPulleyMid.textContent = isStanceEx ? t('stanceMid') : t('pulleyMid');
      if (dom.btnPulleyHigh) dom.btnPulleyHigh.textContent = isStanceEx ? t('stanceBack') : t('pulleyHigh');
      const defH = isStanceEx ? getDefaultStancePct() : getDefaultPulleyHeight(exercise);
      const curH = typeof customPulleyH === 'number' ? customPulleyH : defH;
      dom.pulleySlider.value = String(Math.round(curH));
      const lowLbl = isStanceEx ? t('stanceForward') : t('pulleyLow');
      const midLbl = isStanceEx ? t('stanceMid') : t('pulleyMid');
      const highLbl = isStanceEx ? t('stanceBack') : t('pulleyHigh');
      const zoneLabel = curH <= 33 ? lowLbl : curH >= 67 ? highLbl : midLbl;
      dom.pulleyHeightVal.textContent = typeof customPulleyH === 'number'
        ? `${zoneLabel} (${Math.round(curH)}%)`
        : `${t('pulleyDefault')} · ${zoneLabel}`;
      dom.btnPulleyReset.hidden = typeof customPulleyH !== 'number';
      if (dom.btnPulleyLow) dom.btnPulleyLow.classList.toggle('active', typeof customPulleyH === 'number' && curH <= 25);
      if (dom.btnPulleyMid) dom.btnPulleyMid.classList.toggle('active', typeof customPulleyH === 'number' && curH > 25 && curH < 75);
      if (dom.btnPulleyHigh) dom.btnPulleyHigh.classList.toggle('active', typeof customPulleyH === 'number' && curH >= 75);
    }
  }
  if (state.mode === 'exercise' && exercise && dom.resistanceCurveSvg) {
    const curve = computeResistanceCurve(exercise, 40, customPulleyH);
    const curTorque = Math.round(sampleCurveTorque(curve, state.progress));
    if (dom.rcLiveVal) {
      dom.rcLiveVal.textContent = `${t('curveTorqueNow')} ${curTorque}% · ${t('curvePeakPrefix')}${curve.peakPct}%`;
    }
    if (state.theme === 'bold-v3') {
      const evFocus = focusId && muscleEval[focusId];
      if (evFocus && dom.v3HeroLenPct) dom.v3HeroLenPct.textContent = String(evFocus.pct);
      if (evFocus && dom.v3HeroLenZone) dom.v3HeroLenZone.textContent = `${t('absZonePrefix')}${t(getPositionShortKey(evFocus.zone))}`;
      if (dom.v3HeroTorquePct) dom.v3HeroTorquePct.textContent = String(curTorque);
      if (dom.v3HeroTorqueSub) dom.v3HeroTorqueSub.textContent = `${t('curveTorqueNow')} · ${t('curvePeakPrefix')}${curve.peakPct}%`;
      if (dom.v3HeroRepPct) dom.v3HeroRepPct.textContent = String(Math.round(state.progress * 100));
    }
    if (dom.pulleyLiveProfile) {
      if (typeof customPulleyH === 'number') {
        const effRp = classifyLiveCurveProfile(curve);
        const effInfo = getProfileBadgeInfo(effRp);
        dom.pulleyLiveProfile.textContent = `→ ${t(effInfo.key)}`;
        dom.pulleyLiveProfile.hidden = false;
      } else {
        dom.pulleyLiveProfile.hidden = true;
      }
    }
    const chartKey = `${exercise.id}|${customPulleyH}|${state.lang}|${Math.round(state.progress * 50)}`;
    if (chartKey !== renderFrame._chartKey) {
      renderFrame._chartKey = chartKey;
      renderResistanceCurveChart(dom.resistanceCurveSvg, exercise, state.progress, {
        peakPrefix: t('curvePeakPrefix'),
        xStart: t('curveXStart'),
        xMid: '50%',
        xEnd: t('curveXEnd'),
      }, customPulleyH);
    }
  }
  if (state.mode === 'free') {
    renderFreeMuscleCards(muscleEval);
  }

  // Top / front mini diagram for horizontal- and frontal-plane movements
  const autoView = state.mode === 'exercise' ? (exercise && exercise.planeView) || null : 'front';
  const view = autoView ? state.miniViewOverride || autoView : null;
  if (view) {
    const focus = state.mode === 'exercise' ? state.selectedMuscleId : state.spotlightMuscleId;
    const st = focus && muscleEval[focus] ? muscleEval[focus].state : 'isometric';
    const pulleyDistCm = (isStanceEx && typeof customPulleyH === 'number') ? stancePctToPulleyX3D(customPulleyH) : 95;
    const { angle } = renderMiniView(dom.miniView, {
      pose,
      view,
      armColor: STATE_COLORS[st].fill,
      crossedCables: !!(exercise && exercise.crossedCables),
      pulleyDistCm,
      singleArmOverheadFront: !!(exercise && exercise.id === 'single_arm_cable_pulldown'),
      worldAligned: !!(exercise && exercise.anchor === 'bench_incline'),
    });
    dom.miniViewToggle.textContent = `${t(view === 'top' ? 'miniTop' : 'miniFront')} ${t('miniSwitch')}`;
    dom.miniViewVal.textContent = `${t(view === 'top' ? 'miniHoriz' : 'miniAbd')} ${angle}°`;
    dom.miniViewWrap.hidden = false;
  } else {
    dom.miniViewWrap.hidden = true;
  }
}

function tweenProgressTo(targetProgress) {
  state.isPlaying = false;
  state.customPoseOverride = null;
  updatePlayButton();
  state.tween = {
    from: state.progress,
    to: targetProgress,
    start: performance.now(),
    duration: 420,
  };
}

let lastTick = performance.now();
let lastRenderAt = 0;
// v25: keep the main thread responsive during playback on WebKit (iOS Chrome).
// Each animated frame's style/layout/paint can cost far more than the frame
// budget there, so a fixed 30fps cap still left zero idle time and taps were
// never dispatched (even Pause). Two guards, no change to the motion itself:
//  1) input priority: any touch/pointer down suspends rendering briefly so the
//     tap's click is handled immediately;
//  2) adaptive budget: measure the real cost of a rendered frame (gap until the
//     next rAF) and wait at least that long again before the next render, so
//     the main thread is idle >= ~50% of the time.
let inputHoldUntil = 0;
let prevRafAt = 0;
let renderedLastRaf = false;
let frameCost = 0;
const holdForInput = () => { inputHoldUntil = performance.now() + 350; };
document.addEventListener('pointerdown', holdForInput, { capture: true, passive: true });
document.addEventListener('touchstart', holdForInput, { capture: true, passive: true });
function animLoop(now) {
  requestAnimationFrame(animLoop);
  if (renderedLastRaf && prevRafAt) {
    const cost = now - prevRafAt;
    frameCost = frameCost ? frameCost * 0.7 + cost * 0.3 : cost;
  }
  prevRafAt = now;
  renderedLastRaf = false;
  if (now < inputHoldUntil) {
    lastTick = now; // resume without a jump after the hold
    return;
  }
  // Cap rendering at ~30fps, and further when frames are expensive.
  if (now - lastRenderAt < Math.max(33, frameCost * 2)) return;
  lastRenderAt = now;
  renderedLastRaf = true;
  // dt cap raised from 0.08s so wall-clock playback speed is unchanged when the
  // adaptive budget spaces renders out on slow devices.
  const dt = Math.min((now - lastTick) / 1000, 0.25);
  lastTick = now;

  if (state.mode === 'exercise' && state.tween) {
    const elapsed = now - state.tween.start;
    const p = Math.min(1, elapsed / state.tween.duration);
    // Ease in-out cubic
    const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    state.progress = state.tween.from + (state.tween.to - state.tween.from) * ease;
    renderFrame(true);
    if (p >= 1) {
      state.tween = null;
      scheduleIdleIsometricReset();
    }
  } else if (state.mode === 'exercise' && state.isPlaying && !state.customPoseOverride) {
    if (state.dwellTimer > 0) {
      state.dwellTimer -= dt;
      renderFrame(true);
    } else {
      const rate = 0.36 * state.speed; // full sweep in ~2.8s at 1x
      state.progress += state.animDir * rate * dt;
      if (state.progress >= 1) {
        state.progress = 1;
        state.animDir = -1;
        state.dwellTimer = 0.55; // isometric pause at shortest peak
      } else if (state.progress <= 0) {
        state.progress = 0;
        state.animDir = 1;
        state.dwellTimer = 0.55; // isometric pause at lengthened peak
      }
      renderFrame(true);
    }
  }
}

function setupPWA() {
  if ('serviceWorker' in navigator) {
    let swReloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (swReloaded) return;
      swReloaded = true;
      window.location.reload();
    });
    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((registration) => {
        registration.update().catch(() => {});
        if (registration.waiting) registration.waiting.postMessage({ type: 'SKIP_WAITING' });
        registration.addEventListener('updatefound', () => {
          const worker = registration.installing;
          if (worker) worker.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) {
              worker.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        });
        state.isOfflineReady = true;
        dom.offlineBadge.hidden = false;
      })
      .catch(() => {
        // Silent fallback on non-HTTPS / local file protocol
      });
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredInstallPrompt = e;
    dom.installBtn.hidden = false;
  });

  window.addEventListener('appinstalled', () => {
    state.deferredInstallPrompt = null;
    dom.installBtn.hidden = true;
  });

  dom.installBtn?.addEventListener('click', async () => {
    if (!state.deferredInstallPrompt) return;
    state.deferredInstallPrompt.prompt();
    await state.deferredInstallPrompt.userChoice;
    state.deferredInstallPrompt = null;
    dom.installBtn.hidden = true;
  });
}

function bindEvents() {
  dom.langToggle?.addEventListener('click', () => {
    state.lang = state.lang === 'zh' ? 'en' : 'zh';
    safeStorage.set(STORAGE_LANG_KEY, state.lang);
    resetExercisePlayback(getCurrentExercise());
  renderStaticText();
    renderMusclePills();
    renderExerciseCards();
    renderTeachingCard();
    buildJointSliders(dom.exSlidersContainer, 'ex');
    buildJointSliders(dom.freeSlidersContainer, 'free');
    syncSlidersToPose();
    updatePlayButton();
    renderFrame(false);
  });

  dom.tabExercise?.addEventListener('click', () => {
    state.mode = 'exercise';
    state.prevNorms = null;
    updateModeVisibility();
    renderFrame(false);
  });

  dom.tabFree?.addEventListener('click', () => {
    state.mode = 'free';
    state.isPlaying = false;
    state.tween = null;
    state.prevNorms = null;
    for (const m of MUSCLES) state.activeStates[m.id] = 'isometric';
    updatePlayButton();
    updateModeVisibility();
    renderFrame(false);
  });

  dom.btnPlay?.addEventListener('click', () => {
    if (state.customPoseOverride) {
      state.customPoseOverride = null;
      syncSlidersToPose();
    }
    state.tween = null;
    state.isPlaying = !state.isPlaying;
    updatePlayButton();
    if (!state.isPlaying) {
      for (const m of MUSCLES) state.activeStates[m.id] = 'isometric';
      renderFrame(false);
    }
  });

  dom.btnSpeed?.addEventListener('click', () => {
    const speeds = [0.5, 1, 1.5];
    const nextIdx = (speeds.indexOf(state.speed) + 1) % speeds.length;
    state.speed = speeds[nextIdx];
    dom.btnSpeed.textContent = `${state.speed}x`;
  });

  dom.repSlider?.addEventListener('input', () => {
    state.isPlaying = false;
    state.tween = null;
    state.customPoseOverride = null;
    state.progress = Number(dom.repSlider.value) / 100;
    updatePlayButton();
    dom.btnResetExercise.hidden = true;
    dom.modifiedPill.hidden = true;
    renderFrame(false);
    scheduleIdleIsometricReset();
  });

  dom.btnJumpLongest?.addEventListener('click', () => tweenProgressTo(0));
  dom.btnJumpMid?.addEventListener('click', () => tweenProgressTo(0.5));
  dom.btnJumpShortest?.addEventListener('click', () => tweenProgressTo(1));

  if (dom.pulleySlider) {
    dom.pulleySlider?.addEventListener('input', () => {
      state.pulleyHeightOverride = Number(dom.pulleySlider.value);
      renderFrame(false);
    });
  }
  [dom.btnPulleyLow, dom.btnPulleyMid, dom.btnPulleyHigh].forEach((btn) => {
    if (!btn) return;
    btn.addEventListener('click', () => {
      state.pulleyHeightOverride = Number(btn.dataset.pulleyPreset);
      renderFrame(false);
    });
  });
  if (dom.btnPulleyReset) {
    dom.btnPulleyReset?.addEventListener('click', () => {
      state.pulleyHeightOverride = null;
      renderFrame(false);
    });
  }

  dom.btnResetExercise?.addEventListener('click', () => {
    state.customPoseOverride = null;
    resetExercisePlayback(getCurrentExercise());
    syncSlidersToPose();
    renderFrame(false);
  });

  dom.fineTuneDetails?.addEventListener('toggle', () => {
    state.fineTuneOpen = dom.fineTuneDetails.open;
    if (state.fineTuneOpen) syncSlidersToPose();
  });

  dom.toggleAllMuscles?.addEventListener('change', () => {
    state.showAllMuscles = dom.toggleAllMuscles.checked;
    renderFrame(false);
  });

  dom.toggleForceVector?.addEventListener('change', () => {
    state.showForceVector = dom.toggleForceVector.checked;
    renderFrame(false);
  });

  dom.toggleAngles?.addEventListener('change', () => {
    state.showAngles = dom.toggleAngles.checked;
    renderFrame(false);
  });

  // Free mode presets & filters
  const applyFreePreset = (presetKey) => {
    state.freePose = { ...FREE_PRESETS[presetKey] };
    syncSlidersToPose();
    renderFrame(false);
    scheduleIdleIsometricReset();
  };
  dom.presetNeutral?.addEventListener('click', () => applyFreePreset('neutral'));
  dom.presetOverhead?.addEventListener('click', () => applyFreePreset('overhead'));
  dom.presetSquat?.addEventListener('click', () => applyFreePreset('squat'));
  dom.presetHinge?.addEventListener('click', () => applyFreePreset('hinge'));
  dom.presetCurl?.addEventListener('click', () => applyFreePreset('curl'));
  dom.presetLateral?.addEventListener('click', () => applyFreePreset('lateral'));
  dom.miniViewToggle?.addEventListener('click', () => {
    const ex = state.mode === 'exercise' ? getCurrentExercise() : null;
    const current = state.miniViewOverride || (ex && ex.planeView) || 'front';
    state.miniViewOverride = current === 'top' ? 'front' : 'top';
    renderFrame(false);
  });
  dom.btnResetFree?.addEventListener('click', () => {
    state.spotlightMuscleId = null;
    applyFreePreset('neutral');
  });

  const setFilter = (f) => {
    state.freeFilter = f;
    [
      ['all', dom.filterAll],
      ['upper', dom.filterUpper],
      ['lower', dom.filterLower],
      ['core', dom.filterCore],
    ].forEach(([key, el]) => el.classList.toggle('active', key === f));
    renderFrame(false);
  };
  dom.filterAll?.addEventListener('click', () => setFilter('all'));
  dom.filterUpper?.addEventListener('click', () => setFilter('upper'));
  dom.filterLower?.addEventListener('click', () => setFilter('lower'));
  dom.filterCore?.addEventListener('click', () => setFilter('core'));

  // Info / Disclaimer modal
  dom.infoBtn?.addEventListener('click', () => {
    dom.infoModal.hidden = false;
  });
  dom.modalClose?.addEventListener('click', () => {
    dom.infoModal.hidden = true;
  });
  dom.infoModal?.addEventListener('click', (e) => {
    if (e.target === dom.infoModal) dom.infoModal.hidden = true;
  });

  // Theme Settings modal (Bold v3 / Original, instant switch & persisted)
  dom.settingsBtn?.addEventListener('click', () => {
    applyTheme(state.theme, false);
    if (dom.settingsModal) dom.settingsModal.hidden = false;
  });
  dom.settingsModalClose?.addEventListener('click', () => {
    if (dom.settingsModal) dom.settingsModal.hidden = true;
  });
  dom.settingsModal?.addEventListener('click', (e) => {
    if (e.target === dom.settingsModal) dom.settingsModal.hidden = true;
  });
  dom.themeBtnBoldV3?.addEventListener('click', () => {
    applyTheme('bold-v3', true);
    renderFrame(false);
  });
  dom.themeBtnOriginal?.addEventListener('click', () => {
    applyTheme('original', true);
  });
  dom.v3HeroPlayBtn?.addEventListener('click', () => {
    dom.btnPlay?.click();
  });
}

function init() {
  const ids = [
    'appTitle', 'appSubtitle', 'langToggle', 'settingsBtn', 'infoBtn', 'installBtn', 'offlineBadge',
    'tabExercise', 'tabFree',
    'boldV3Hero', 'v3HeroEyebrow', 'v3HeroMuscleEn', 'v3HeroMuscleZh', 'v3HeroExName', 'v3HeroSummary',
    'v3HeroPlayBtn', 'v3HeroLogLink', 'v3HeroLenPct', 'v3HeroLenZone', 'v3HeroTorquePct', 'v3HeroTorqueSub',
    'v3HeroRepPct', 'v3HeroRepLbl', 'v3HeroTags',
    'settingsModal', 'settingsModalTitle', 'themeSectionLabel', 'themeBtnBoldV3', 'themeBtnOriginal',
    'themeNameOriginal', 'themeDescBoldV3', 'themeDescOriginal', 'settingsModalClose',
    'exerciseSelectors', 'lblSelectMuscle', 'muscleGrid', 'lblSelectExercise', 'exerciseList',
    'svgStage', 'stageHud', 'hudMuscleName', 'hudStatePill', 'hudLengthVal', 'hudLengthBar', 'hudExBracket',
    'peakTensionPill', 'forceLegendBadge', 'planeNoteBanner',
    'toggleAllWrap', 'toggleAllMuscles', 'toggleAllLabel',
    'toggleForceWrap', 'toggleForceVector', 'toggleForceLabel',
    'toggleAngles', 'toggleAnglesLabel',
    'legendLengthening', 'legendShortening', 'legendIsometric',
    'exerciseControls', 'btnPlay', 'btnSpeed', 'repProgressLabel', 'repPctVal', 'repSlider',
    'peakRangeBar', 'repLeftLabel', 'repMidLabel', 'repRightLabel', 'rangeVsAbsHint',
    'pulleySliderBlock', 'pulleyHeightLabel', 'pulleyLiveProfile', 'pulleyHeightVal', 'btnPulleyReset',
    'btnPulleyLow', 'btnPulleyMid', 'btnPulleyHigh', 'pulleySlider',
    'resistanceCurveBlock', 'rcTitle', 'rcLiveVal', 'resistanceCurveSvg',
    'btnJumpLongest', 'btnJumpMid', 'btnJumpShortest', 'btnResetExercise', 'modifiedPill',
    'fineTuneDetails', 'fineTuneSummary', 'exSlidersContainer',
    'teachingSection', 'teachingTitle', 'teachingHeaderBadges', 'teachingExName', 'btnTrainingLog', 'teachingSummary', 'torqueNoteBanner', 'teachingMeta',
    'freeControls', 'freeHint', 'freeSlidersTitle', 'btnResetFree', 'freeSlidersContainer',
    'presetNeutral', 'presetOverhead', 'presetSquat', 'presetHinge', 'presetCurl', 'presetLateral',
    'miniViewWrap', 'miniViewToggle', 'miniView', 'miniViewVal',
    'freeMuscleSection', 'liveMusclesTitle', 'liveMusclesHint',
    'filterAll', 'filterUpper', 'filterLower', 'filterCore', 'freeMuscleGrid',
    'disclaimerText', 'infoModal', 'modalTitle', 'modalBody1', 'modalBody2', 'modalTorqueNote',
    'modalInstallTitle', 'modalInstallIOS', 'modalInstallAndroid', 'modalClose',
  ];
  for (const id of ids) dom[id] = $(id);
  applyTheme(state.theme, false);

  const deepLinked = resolveInitialExerciseFromUrl();
  if (deepLinked) {
    state.selectedMuscleId = deepLinked.muscleId;
    state.selectedExerciseId = deepLinked.id;
    state.mode = 'exercise';
  }
  try {
    const qs = new URLSearchParams(window.location.search);
    const pParam = qs.get('stance') ?? qs.get('pulley');
    if (pParam !== null && pParam !== '' && Number.isFinite(Number(pParam))) {
      state.pulleyHeightOverride = Math.max(0, Math.min(100, Number(pParam)));
    }
  } catch {}

  // Bind controls first: a render error must never leave every button dead
  // (mobile Chrome with a stale/mixed cache hit exactly that failure).
  try { bindEvents(); } catch (err) { console.error(err); }
  try { setupPWA(); } catch (err) { console.error(err); }
  for (const step of [
    () => resetExercisePlayback(getCurrentExercise()),
    renderStaticText,
    renderMusclePills,
    renderExerciseCards,
    renderTeachingCard,
    () => buildJointSliders(dom.exSlidersContainer, 'ex'),
    () => buildJointSliders(dom.freeSlidersContainer, 'free'),
    updatePlayButton,
    updateModeVisibility,
    () => renderFrame(false),
  ]) {
    try { step(); } catch (err) { console.error(err); }
  }
  requestAnimationFrame(animLoop);
  window.__ookmBooted = true;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
