import fs from 'fs'; import path from 'path';
const root='/home/hatch/workspace/spades-multiplayer';
const pkg='com.muddycreekdevelopments.spades';
// MainActivity move
fs.rmSync(`${root}/android/app/src/main/java/com/PitchBud`,{recursive:true,force:true});
const dir=`${root}/android/app/src/main/java/com/muddycreekdevelopments/spades`;
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(`${dir}/MainActivity.java`,`package ${pkg};\n\nimport com.getcapacitor.BridgeActivity;\n\npublic class MainActivity extends BridgeActivity {}\n`);
// replace strings in config files
for(const f of ['android/app/build.gradle','android/app/src/main/res/values/strings.xml','android/app/src/main/assets/capacitor.config.json']){
 let s=fs.readFileSync(`${root}/${f}`,'utf8');
 s=s.replaceAll('com.PitchBud.myapp',pkg).replaceAll('Pitch Bud','Spades')
   .replace('versionCode 2','versionCode 1').replace('versionName "1.0.1"','versionName "1.0.0"');
 fs.writeFileSync(`${root}/${f}`,s);
}
// manifest INTERNET
let m=fs.readFileSync(`${root}/android/app/src/main/AndroidManifest.xml`,'utf8');
m=m.replace('<!-- No INTERNET permission: fully offline, no data collection (Play data-safety). -->',
 '<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />');
fs.writeFileSync(`${root}/android/app/src/main/AndroidManifest.xml`,m);
// mobile UI: bundled copy, API to Render, banner placeholder only (no ad SDK/script)
let html=fs.readFileSync(`${root}/public/index.html`,'utf8');
html=html.replaceAll("'/api/","'https://spades-multiplayer-peao.onrender.com/api/")
 .replaceAll('`/api/','`https://spades-multiplayer-peao.onrender.com/api/')
 .replace('One small banner ad at the bottom — never fullscreen, never over your cards.',
          'Free to play with friends or bots. A small banner slot sits at the bottom — never fullscreen, never over your cards.');
fs.writeFileSync(`${root}/mobile/index.html`,html);
// copy into android assets public (capacitor copy equivalent)
fs.rmSync(`${root}/android/app/src/main/assets/public`,{recursive:true,force:true});
fs.mkdirSync(`${root}/android/app/src/main/assets/public`,{recursive:true});
fs.copyFileSync(`${root}/mobile/index.html`,`${root}/android/app/src/main/assets/public/index.html`);
fs.writeFileSync(`${root}/capacitor.config.ts`,
`import type { CapacitorConfig } from '@capacitor/cli';\nconst config: CapacitorConfig = {\n  appId: '${pkg}',\n  appName: 'Spades',\n  webDir: 'mobile'\n};\nexport default config;\n`);
console.log('setup ok', html.includes('onrender.com/api/create'));
