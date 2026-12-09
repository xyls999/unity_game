import { AudioManager } from "./audio/AudioManager";
import { CatalogCache } from "./data/CatalogCache";
import type {ArenaView} from './engine2d/ArenaView';
import './theme/act-one.css';
import { GameScreen } from "./screens/GameScreen";
import { MenuScreen } from "./screens/MenuScreen";

async function bootstrap(): Promise<void> {
  const container = document.getElementById("game-container");
  const uiRoot = document.getElementById("ui-root");
  if (!container || !uiRoot) {
    throw new Error("Missing #game-container or #ui-root");
  }

  await Promise.all([CatalogCache.load(), AudioManager.init()]);

  const params=new URLSearchParams(location.search);
  const flat=params.get('render')!=='3d';
  const firstAct=flat||params.get('legacy')!=='1';

  const arena3d:ArenaView = flat ? new (await import('./engine2d/CanvasArena')).CanvasArena(container)
    : new (await import('./engine3d/Dungeon3DScene')).Dungeon3DScene(container);
  let activeScreen: "menu" | "game" = "menu";

  (window as unknown as { game?: unknown }).game = (await import('./net/ColyseusClient')).GameClient;

  let menuScreen: MenuScreen;
  let gameScreen: GameScreen;

  menuScreen = new MenuScreen(uiRoot, arena3d, () => {
    activeScreen = "game";
    gameScreen.mount();
  },firstAct);

  gameScreen = new GameScreen(uiRoot, arena3d, () => {
    activeScreen = "menu";
    void menuScreen.mount();
  },firstAct);

  window.addEventListener('resize',()=>arena3d.resize());
  window.addEventListener('pointerdown',()=>AudioManager.unlock(),{passive:true});
  window.addEventListener('keydown',()=>AudioManager.unlock());

  await menuScreen.mount();

  let lastTime = performance.now();
  const loop = (now: number) => {
    const dtSec = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (activeScreen === "game") {
      gameScreen.update(now, dtSec);
    }
    arena3d.update(dtSec);

    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

void bootstrap();
