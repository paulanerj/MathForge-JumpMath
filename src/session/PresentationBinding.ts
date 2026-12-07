import type {GameEngine} from '../engine/GameEngine';
import type {WorldConfig} from '../composer/WorldConfig';
import type {ScenePackage} from '../composer/ScenePackage';
/** One entry point for presentation installation, shared by game and preview.
 * Deliberately cannot mutate math, platform geometry or physical pursuit. */
export function installPresentation(engine:GameEngine,world?:WorldConfig,scene?:ScenePackage){
 engine.renderer.setWorld(world);
 engine.renderer.setScenePackage(scene);
}
