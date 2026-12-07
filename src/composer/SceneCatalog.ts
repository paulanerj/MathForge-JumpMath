import type {ScenePackage} from './ScenePackage';
export const SCENE_IDS=['sanctuary','tidal','canopy','observatory','archive','lantern'] as const;
export type SceneId=typeof SCENE_IDS[number];
export const isSceneId=(id:unknown):id is SceneId=>SCENE_IDS.some(s=>s===id);
/** Artwork is fetched only by the selected game or authoring operation. Each
 * loader is a separate lazy module; ordinary play never imports the Composer. */
export async function loadAuthoredScene(id:SceneId):Promise<ScenePackage>{
 switch(id){case 'sanctuary':return (await import('./SanctuaryScene')).sanctuaryScene();
 case 'tidal':return (await import('./scenes/TidalScene')).createScene();
 case 'canopy':return (await import('./scenes/CanopyScene')).createScene();
 case 'observatory':return (await import('./scenes/ObservatoryScene')).createScene();
 case 'archive':return (await import('./scenes/ArchiveScene')).createScene();
 case 'lantern':return (await import('./scenes/LanternScene')).createScene();}
}
