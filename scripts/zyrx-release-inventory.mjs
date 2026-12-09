/** Release inventory, not a legal clearance or a runtime code change. */
import {execFileSync} from 'node:child_process';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {root} from './project-toolchain.mjs';
const sha = data => createHash('sha256').update(data).digest('hex');
const tracked = execFileSync('git',['ls-files','-z'],{cwd:root,maxBuffer:16*1024*1024}).toString('utf8').split('\0').filter(Boolean).sort();
const media = [], embedded = [], external = [], sources = [];
const binaryMedia = /\.(?:png|jpe?g|webp|avif|gif|svg|ico|mp3|wav|ogg|m4a|aac|flac|woff2?|ttf|otf|mp4|webm)$/i;
for(const file of tracked){
 if(binaryMedia.test(file)){
  const bytes=readFileSync(path.join(root,file));
  media.push({file,bytes:bytes.length,sha256:sha(bytes),scope:/^(src|public)\//.test(file)?'potential runtime':'not automatically shipped',disposition:'verify origin and redistribution'});
 }
 if(!/^(src\/.*\.(?:ts|tsx|css|js|json)|public\/.*\.(?:html|css|js|json)|index\.html|examples\/.*\.json)$/.test(file))continue;
 const bytes=readFileSync(path.join(root,file)), text=bytes.toString('utf8');
 const data=/data:((?:image|audio|video|font)\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/]+={0,2})/gi;
 let ordinal=0;
 for(const m of text.matchAll(data)){
  const asset=Buffer.from(m[2],'base64');
  embedded.push({file,ordinal:++ordinal,mime:m[1],bytes:asset.length,sha256:sha(asset),scope:file.startsWith('examples/')?'example only':'potential runtime',disposition:'see source provenance register; owner rights confirmation pending'});
 }
 for(const m of text.matchAll(/https?:\/\/[^\s"'<>\\)]+/g)){
  external.push({file,url:m[0],disposition:'literal reference; distinguish runtime request from schema, comment or documentation'});
 }
 if(/^(src\/(?:audio|visual|composer\/scenes)\/|src\/engine\/(?:CharacterPainter|PlatformPainter|CelestialBackground|PlasmaPainter)\.ts|src\/composer\/(?:SanctuaryScene|BlobExpression|CharacterRig)\.ts)/.test(file)){
  sources.push({file,sha256:sha(bytes),disposition:'authored/procedural source; see release provenance register'});
 }
}
const out=path.join(root,'artifacts','zyrx-license');mkdirSync(out,{recursive:true});
writeFileSync(path.join(out,'asset-inventory.json'),JSON.stringify({trackedMedia:media,embeddedMedia:embedded,externalReferences:external,proceduralAndAudioSources:sources},null,2)+'\n');
console.log('ZYRX_ASSET_INVENTORY '+JSON.stringify({trackedMedia:media.length,embeddedMedia:embedded.length,externalReferences:external.length,proceduralAndAudioSources:sources.length}));
