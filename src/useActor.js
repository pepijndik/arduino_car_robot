// What the robot on the screen does and says. It copies the real robot when
// there is one, and plays the part on its own when there is not.
import { useCallback, useEffect, useRef, useState } from 'react';
import { FALLEN, POSES } from './RobotFigure';
import { MOVES, says } from './robots';

export function useActor(robot) {
  const { status, online, known, stop } = robot;
  const [act, setAct] = useState({});            // { move, frame, say, emotion }
  const [halts, setHalts] = useState(0);         // how often STOP was pressed
  const timer = useRef(null), moving = useRef(false);
  moving.current = !!status.moving;
  useEffect(() => () => clearTimeout(timer.current), []);

  const quiet = useCallback(() => { clearTimeout(timer.current); setAct({}); }, []);

  const tell = useCallback((say, ms = 2400) => {
    clearTimeout(timer.current);
    setAct({ say });
    timer.current = setTimeout(() => setAct({}), ms);
  }, []);

  // Swing the arms of the picture until the real robot is done, 15 seconds at most.
  const perform = useCallback((move, { ms = 2600, say = MOVES[move].say } = {}) => {
    clearTimeout(timer.current);
    const start = Date.now();
    const next = (frame) => {
      const t = Date.now() - start;
      if (t > ms && (!moving.current || t > 15000)) { setAct({}); return; }
      setAct({ move, frame: frame % POSES[move].length, say });
      timer.current = setTimeout(() => next(frame + 1), 380);
    };
    next(0);
  }, []);

  const halt = useCallback(() => { stop(); setHalts((n) => n + 1); tell('Ik sta stil.', 1500); }, [stop, tell]);

  const away = online === false, fallen = !!status.fallen;
  const mood = status.fw ? status.emotion : 0;
  return {
    perform, tell, quiet, halt, halts,
    move: act.move,
    pose: fallen ? FALLEN : act.move === undefined ? null : POSES[act.move][act.frame],
    emotion: away ? 5 : fallen ? 9 : act.move === 1 ? 1 : mood,
    mood,
    look: status.see ? status.x / 100 : 0,
    say: away ? (robot.searching ? 'Ik zoek de robot...' : 'Ik slaap nog. Zet de robot aan.')
      : fallen ? says(status)
        : act.say || (known ? says(status) : 'Even wakker worden...'),
    away, fallen,
  };
}
