import {createRoot} from 'react-dom/client';
import './index.css';
import {isSceneId,loadAuthoredScene} from './composer/SceneCatalog';

const studio = new URLSearchParams(window.location.search).get('levelStudio') === '1';
const composer = new URLSearchParams(window.location.search).get('composer') === '1';
const root=createRoot(document.getElementById('root')!);
async function boot(){
 const route=new URLSearchParams(window.location.search);
 if(route.get('reviewMode')==='1'&&route.get('transport')==='1'){const {default:TransportView}=await import('./transport/TransportView');root.render(<TransportView/>);return;}
 if(route.get('reviewMode')==='1'&&route.get('architectureLab')==='1'){const {default:ArchitectureLab}=await import('./studio/ArchitectureLab');root.render(<ArchitectureLab/>);return;}
 if(route.get('reviewMode')==='1'&&route.get('gravityCourse')==='1'){const {default:GravityTestCourseView}=await import('./studio/GravityTestCourseView');root.render(<GravityTestCourseView/>);return;}
 if(composer){const {default:WorldComposer}=await import('./composer/WorldComposer');root.render(<WorldComposer />);return;}
 if(studio){const {default:LevelStudio}=await import('./studio/LevelStudio');root.render(<LevelStudio />);return;}
 const q=new URLSearchParams(window.location.search),id=q.get('scene');
 const permitted=q.get('reviewMode')==='1'||q.get('experience')==='journey'||q.get('experience')==='adventure';
 // App receives decoded, validated data instead of importing every optional asset.
 const [{default:App},scene]=await Promise.all([import('./App'),permitted&&isSceneId(id)?loadAuthoredScene(id).catch(()=>undefined):Promise.resolve(undefined)]);
 root.render(<App authoredScene={scene}/>);
}
void boot().catch(error=>{console.error('JumpMath startup failed',error);root.render(<main role="alert"><p>JumpMath could not start.</p><button onClick={()=>location.reload()}>Retry</button><a href="?">Open standard game</a></main>);});
