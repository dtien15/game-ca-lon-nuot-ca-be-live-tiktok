// Opens the game screen in its own window with sound allowed from the first frame.
// An ordinary tab waits for a click before it may play audio; a separate Chrome or
// Edge profile started with the autoplay switch does not.
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import path from 'node:path';

export function findBrowser(env=process.env,exists=existsSync){
 const roots=[env.ProgramFiles,env['ProgramFiles(x86)'],env.LOCALAPPDATA].filter(Boolean);
 for(const file of [['Google','Chrome','Application','chrome.exe'],['Microsoft','Edge','Application','msedge.exe']])for(const root of roots){const full=path.join(root,...file);if(exists(full))return full;}
 return null;
}
export const gameArguments=(url,profile)=>[`--app=${url}`,`--user-data-dir=${profile}`,'--autoplay-policy=no-user-gesture-required','--window-size=480,880','--no-first-run','--no-default-browser-check'];

let running=null;
export async function openGame(url,profile){
 const browser=process.platform==='win32'?findBrowser():null;
 if(!browser)return {opened:false};
 if(running&&running.exitCode===null)return {opened:true,already:true};
 const child=spawn(browser,gameArguments(url,profile),{detached:true,stdio:'ignore'});
 await new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject);});
 child.unref();running=child;return {opened:true};
}
