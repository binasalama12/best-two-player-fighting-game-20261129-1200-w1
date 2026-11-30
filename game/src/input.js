// Ember Clash — keyboard state for two players on one keyboard.
// Tracks held keys plus "pressed this step" edges, and forgets everything
// when the window loses focus so nobody walks off a cliff on alt-tab.

const KEYMAPS = [
  { left: "KeyA", right: "KeyD", jump: "KeyW", block: "KeyS", jab: "KeyF", kick: "KeyG", special: "KeyH" },
  { left: "ArrowLeft", right: "ArrowRight", jump: "ArrowUp", block: "ArrowDown", jab: "Comma", kick: "Period", special: "Slash" },
];

export function blankInput() {
  return {
    left: false, right: false, jump: false, block: false,
    jab: false, kick: false, special: false,
    jumpPressed: false, jabPressed: false, kickPressed: false, specialPressed: false,
    startPressed: false, mutePressed: false,
  };
}

export class Input {
  constructor() {
    this.down = new Set();
    this.pressed = new Set();
    this.onKeyDown = (ev) => {
      if (!ev.repeat) this.pressed.add(ev.code);
      this.down.add(ev.code);
      if (ev.code.startsWith("Arrow") || ev.code === "Space") ev.preventDefault();
    };
    this.onKeyUp = (ev) => {
      this.down.delete(ev.code);
    };
    this.onBlur = () => {
      this.down.clear();
      this.pressed.clear();
    };
  }

  attach() {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    document.addEventListener("visibilitychange", this.onBlur);
  }

  detach() {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    document.removeEventListener("visibilitychange", this.onBlur);
  }

  // A plain snapshot for one player (0 or 1), in the shape the world eats.
  snapshot(player) {
    const map = KEYMAPS[player];
    const snap = blankInput();
    for (const action of Object.keys(map)) {
      snap[action] = this.down.has(map[action]);
      snap[action + "Pressed"] = this.pressed.has(map[action]);
    }
    snap.startPressed = this.pressed.has("Enter");
    snap.mutePressed = this.pressed.has("KeyM");
    return snap;
  }

  // Edges live for exactly one simulation step.
  endStep() {
    this.pressed.clear();
  }
}
