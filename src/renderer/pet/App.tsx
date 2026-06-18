import { useState, useEffect, useRef, useCallback } from 'react';
import petSleep from './pet-sleep.png';
import petSleepAwake from './pet-sleep-awake.png';
import petPlayA from './pet-play-a.png';
import petPlayB from './pet-play-b.png';
import { usePetState } from './hooks/usePetState';
import './styles/pet.css';

// Working desk-card frames: typing micro-loop (type*) + stand-up/walk/sit-back
// arc (walk*). Loaded via glob so adding/removing frames needs no code change.
const typeGlob = import.meta.glob('./work/type*.png', { eager: true, import: 'default' });
const walkGlob = import.meta.glob('./work/walk*.png', { eager: true, import: 'default' });
const TYPE_FRAMES = Object.keys(typeGlob).sort().map((k) => typeGlob[k] as string);
const WALK_FRAMES = Object.keys(walkGlob).sort().map((k) => walkGlob[k] as string);

// --- Click bubble lines ---
const GREETINGS = [
  '你好啊~',
  '什么事呀？',
  '在的在的！',
  '嘿嘿，别戳啦~',
  '嗯哼？怎么啦',
];

const GUIDES = [
  '想聊天的话，双击我打开聊天面板吧！',
  '双击我，咱们好好聊聊~',
  '小提示：双击就能和我对话哦！',
];

const SLEEP_LINES = ['唔…谁在吵我…💤', '呼…呼…让我再睡会儿', 'zzZ…别戳啦~'];
const NAP_LINES = ['午休中，小声点哦~😪', '眯一会儿…困死了', '让我打个盹儿…'];
const PLAY_LINES = ['在刷手机呢🎮', '嘿嘿，这个好好玩~', '哈哈哈，看到个段子', '玩会儿手机放松下📱'];
const WALK_LINES = ['👆时候才下班…好累', '伸个懒腰~活动一下🦵', '坐久了腿都麻了😩', '让我起来走走…', '写不动了，摸会儿鱼🎣', '起来喝杯水先☕', '颈椎要断了，扭一扭💫'];

const CLICK_MOVE_THRESHOLD = 4;
const DOUBLE_CLICK_MS = 280;
const WALK_INTERVAL_MS = 30 * 60 * 1000; // 30 min

export default function App() {
  const petState = usePetState();

  const [bubble, setBubble] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [clicked, setClicked] = useState(false);
  const [startled, setStartled] = useState(false);
  const [awake, setAwake] = useState(false);
  const [frame, setFrame] = useState(TYPE_FRAMES[0]);
  const [walking, setWalking] = useState(false);

  // --- Refs for stable timer access ---
  const stateRef = useRef(petState);
  useEffect(() => { stateRef.current = petState; }, [petState]);

  const bubbleTimer = useRef<number | null>(null);
  const clickCount = useRef(0);
  const clickResetTimer = useRef<number | null>(null);
  const sleepClicks = useRef(0);
  const sleepRevertTimer = useRef<number | null>(null);
  const sleepResetTimer = useRef<number | null>(null);

  const hovering = useRef(false);
  const drag = useRef({ active: false, moved: 0, lastX: 0, lastY: 0 });
  const lastClickTime = useRef(0);
  const singleTimer = useRef<number | null>(null);

  // --- Show bubble helper ---
  const showBubble = useCallback((text: string) => {
    setBubble(text);
    if (bubbleTimer.current) window.clearTimeout(bubbleTimer.current);
    bubbleTimer.current = window.setTimeout(() => setBubble(null), 2800);
  }, []);

  // ═══════════════════════════════════════════════════════════════
  // Frame animation — driven by daily petState
  // ═══════════════════════════════════════════════════════════════
  useEffect(() => {
    // ----- Sleeping / Napping (still frame) -----
    if (petState === 'sleeping' || petState === 'napping') {
      setFrame(awake ? petSleepAwake : petSleep);
      return;
    }

    setAwake(false);
    sleepClicks.current = 0;

    // ----- Playing (two-frame phone blink) -----
    if (petState === 'playing') {
      let cancelled = false;
      let timer = 0 as unknown as number;

      const schedule = () => {
        if (cancelled) return;
        setFrame(petPlayB);  // eyes squeeze shut
        timer = window.setTimeout(() => {
          if (cancelled) return;
          setFrame(petPlayA);
          timer = window.setTimeout(schedule, 5000 + Math.random() * 3000);
        }, 120);
      };

      setFrame(petPlayA);
      timer = window.setTimeout(schedule, 5000 + Math.random() * 3000);
      return () => { cancelled = true; window.clearTimeout(timer); };
    }

    // ----- Working: desk typing loop + periodic stand-up walk break -----
    if (petState === 'working') {
      let cancelled = false;
      const timers = new Set<number>();

      const after = (fn: () => void, ms: number) => {
        const id = window.setTimeout(() => { timers.delete(id); if (!cancelled) fn(); }, ms);
        timers.add(id);
      };

      let typing = true;
      let ti = 0;

      // ── Typing micro-loop (cycle type frames) ──
      const typeTick = () => {
        if (cancelled || !typing) return;
        ti = (ti + 1) % TYPE_FRAMES.length;
        setFrame(TYPE_FRAMES[ti]);
        after(typeTick, 110);
      };

      // ── Walk break: play the stand-up → walk → sit-back arc once ──
      const playWalkBreak = () => {
        typing = false;
        setWalking(true);
        let wi = 0;
        const walkTick = () => {
          if (cancelled) return;
          if (wi >= WALK_FRAMES.length) {
            // Arc ends back at the desk → resume typing
            setWalking(false);
            typing = true;
            ti = 0;
            setFrame(TYPE_FRAMES[0]);
            after(typeTick, 250);
            scheduleBreak();
            return;
          }
          setFrame(WALK_FRAMES[wi]);
          wi++;
          after(walkTick, 80);
        };
        walkTick();
      };

      const scheduleBreak = () => {
        after(() => { if (!cancelled) playWalkBreak(); }, WALK_INTERVAL_MS);
      };

      // Kick off
      setWalking(false);
      typing = true;
      ti = 0;
      setFrame(TYPE_FRAMES[0]);
      after(typeTick, 200);
      scheduleBreak();

      return () => {
        cancelled = true;
        timers.forEach(id => window.clearTimeout(id));
        setWalking(false);
      };
    }
  }, [petState, awake]);

  // ═══════════════════════════════════════════════════════════════
  // Single click — bubble text per current state
  // ═══════════════════════════════════════════════════════════════
  const onSingleClick = useCallback(() => {
    const state = stateRef.current;

    if (state === 'sleeping' || state === 'napping') {
      setStartled(true);
      window.setTimeout(() => setStartled(false), 600);

      sleepClicks.current += 1;
      if (sleepClicks.current >= 3) {
        setAwake(true);
        showBubble('好啦好啦…我醒了…😤');
        if (sleepResetTimer.current) window.clearTimeout(sleepResetTimer.current);
        if (sleepRevertTimer.current) window.clearTimeout(sleepRevertTimer.current);
        sleepRevertTimer.current = window.setTimeout(() => {
          setAwake(false);
          sleepClicks.current = 0;
        }, 3500);
      } else {
        const lines = state === 'sleeping' ? SLEEP_LINES : NAP_LINES;
        showBubble(lines[Math.floor(Math.random() * lines.length)]);
        if (sleepResetTimer.current) window.clearTimeout(sleepResetTimer.current);
        sleepResetTimer.current = window.setTimeout(() => { sleepClicks.current = 0; }, 6000);
      }
      return;
    }

    setClicked(true);
    window.setTimeout(() => setClicked(false), 500);

    if (state === 'playing') {
      showBubble(PLAY_LINES[Math.floor(Math.random() * PLAY_LINES.length)]);
      return;
    }

    // Working: if walking use WALK_LINES, else GREETINGS + periodic GUIDE
    if (walking) {
      showBubble(WALK_LINES[Math.floor(Math.random() * WALK_LINES.length)]);
    } else {
      clickCount.current += 1;
      if (clickCount.current % 3 === 0) {
        showBubble(GUIDES[Math.floor(Math.random() * GUIDES.length)]);
      } else {
        showBubble(GREETINGS[Math.floor(Math.random() * GREETINGS.length)]);
      }
      if (clickResetTimer.current) window.clearTimeout(clickResetTimer.current);
      clickResetTimer.current = window.setTimeout(() => { clickCount.current = 0; }, 6000);
    }
  }, [showBubble, walking]);

  // ═══════════════════════════════════════════════════════════════
  // Hover / drag / double-click
  // ═══════════════════════════════════════════════════════════════
  const handleMouseEnter = useCallback(() => {
    hovering.current = true;
    window.petAPI.setMouseIgnore(false);
  }, []);

  const handleMouseLeave = useCallback(() => {
    hovering.current = false;
    if (!drag.current.active) window.petAPI.setMouseIgnore(true);
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return;
    drag.current = { active: true, moved: 0, lastX: e.screenX, lastY: e.screenY };
    setDragging(true);
  }, []);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const d = drag.current;
      if (!d.active) return;
      const dx = e.screenX - d.lastX, dy = e.screenY - d.lastY;
      if (dx !== 0 || dy !== 0) {
        d.moved += Math.abs(dx) + Math.abs(dy);
        d.lastX = e.screenX; d.lastY = e.screenY;
        window.petAPI.moveWindow(dx, dy);
      }
    };

    const onUp = () => {
      const d = drag.current;
      if (!d.active) return;
      d.active = false;
      setDragging(false);
      window.petAPI.setMouseIgnore(!hovering.current);

      if (d.moved < CLICK_MOVE_THRESHOLD) {
        const now = Date.now();
        if (now - lastClickTime.current < DOUBLE_CLICK_MS) {
          lastClickTime.current = 0;
          if (singleTimer.current) { window.clearTimeout(singleTimer.current); singleTimer.current = null; }
          window.petAPI.openChatPanel();
        } else {
          lastClickTime.current = now;
          if (singleTimer.current) window.clearTimeout(singleTimer.current);
          singleTimer.current = window.setTimeout(() => { onSingleClick(); singleTimer.current = null; }, DOUBLE_CLICK_MS);
        }
      }
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
  }, [onSingleClick]);

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    window.petAPI.showContextMenu();
  }, []);

  // ═══════════════════════════════════════════════════════════════
  // Render
  // ═══════════════════════════════════════════════════════════════
  const isAsleep = petState === 'sleeping' || petState === 'napping';
  const showZ = isAsleep && !awake;

  return (
    <div className="pet-container">
      <div className={`speech-bubble pet-${petState} ${bubble ? 'visible' : ''}`}>{bubble}</div>
      {showZ && (
        <div className="sleep-z" aria-hidden="true">
          <span className="z z1">z</span>
          <span className="z z2">z</span>
          <span className="z z3">Z</span>
        </div>
      )}
      <div
        className={`pet-character pet-${petState} ${dragging ? 'dragging' : ''} ${clicked ? 'clicked' : ''} ${startled ? 'startled' : ''}`}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onMouseDown={handleMouseDown}
        onContextMenu={handleContextMenu}
      >
        <div className="pet-breathe">
          <div className="pet-card">
            <img className="pet-img" src={frame} alt="桌面宠物" draggable={false} />
          </div>
        </div>
      </div>
    </div>
  );
}
