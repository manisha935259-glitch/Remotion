import React,{useEffect,useState} from 'react';
import {AbsoluteFill, Img, staticFile, useCurrentFrame, delayRender, continueRender, cancelRender} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as THREE from 'three';
import {getEngine,getVariant} from '../../fx-source/src/fx';
const W=1280,H=720, Y='#ffd54d', PAPER='#f4f0e4', NAVY='#101d2b';
const camera=(id:string,children:React.ReactNode,frame:number,direction='up')=>{const engine=getEngine(id)!;const v=getVariant(`${id}-00000`);return engine.render({params:{...v.params,caption:'',panDirection:direction},frame,durationInFrames:90,width:W,height:H,children});};
const overlay=(id:string,children:React.ReactNode,frame:number,opacity=.22)=>{const engine=getEngine(id)!;const v=getVariant(`${id}-00000`);return engine.render({params:{...v.params,palette:'mono',opacity},frame,durationInFrames:90,width:W,height:H,children});};
const mask=(id:string,children:React.ReactNode,frame:number)=>{const v=getVariant(`${id}-00000`);return getEngine(id)!.render({params:v.params,frame,durationInFrames:90,width:W,height:H,children});};
const fade=(children:React.ReactNode)=>{const v=getVariant('fade-00000');return getEngine('fade')!.render({params:v.params,frame:89,durationInFrames:90,width:W,height:H,children});};
const Photo:React.FC<{file:string;position?:string}>=({file,position='center'})=><Img src={staticFile(`stills/${file}`)} style={{width:'100%',height:'100%',objectFit:'cover',objectPosition:position}}/>;
const Captions=['Sochiye zara.','Ek chitthi.','Jo humne andhere mein phenk di thi.','Is ummeed mein,','ki shayad kabhi, kahin, koi use padhega.','Use gaye, unchaas saal ho chuke hain.','Aur aaj bhi, wo chitthi, humein jawab bhej rahi hai.','Aaj, uska har sandesh hum tak pahunchne mein, poora ek din lagta hai.','Uska naam hai, Voyager One.'];
const Keywords=['Sochiye','chitthi','andhere','ummeed','padhega','unchaas','jawab','din','Voyager One'];
const Caption:React.FC<{shot:number}>=({shot})=>{const text=Captions[shot-1],word=Keywords[shot-1],i=text.indexOf(word);return i<0?<>{text}</>:<>{text.slice(0,i)}<span style={{color:Y}}>{word}</span>{text.slice(i+word.length)}</>;};
const Model:React.FC<{small?:boolean}>=({small=false})=>{
 const [model,setModel]=useState<THREE.Object3D|null>(null);const [handle]=useState(()=>delayRender('Voyager model'));
 useEffect(()=>{new GLTFLoader().load(staticFile('stills/voyager.glb'),g=>{const box=new THREE.Box3().setFromObject(g.scene);const center=box.getCenter(new THREE.Vector3());const size=box.getSize(new THREE.Vector3());if(small){g.scene.position.sub(center);}else{g.scene.position.set(0,-1.5,0);}const outer=new THREE.Group();outer.add(g.scene);outer.scale.setScalar((small?5:24)/Math.max(size.x,size.y,size.z));outer.rotation.set(.25,-.65,.15);setModel(outer);continueRender(handle);},undefined,e=>cancelRender(e));},[handle]);
 return <div style={{position:'absolute',left:small?520:230,top:small?200:-45,width:small?240:1050,height:small?240:660}}>{model&&<ThreeCanvas width={small?240:1050} height={small?240:660} camera={{position:[0,0,8],fov:38}}><ambientLight intensity={1.1}/><directionalLight position={[3,6,7]} intensity={3.5}/><directionalLight position={[-4,-1,1]} color="#f8d96b" intensity={1}/><primitive object={model}/></ThreeCanvas>}</div>;
};
const css:React.CSSProperties={position:'absolute',fontFamily:'DejaVu Sans, Arial, sans-serif',fontWeight:900,color:PAPER};
export const Still:React.FC<{shot:number}>=({shot})=>{
 const f=useCurrentFrame(); let art:React.ReactNode;
 if(shot===1) art=<><AbsoluteFill style={{background:'#030509'}}><Photo file="stars.jpg"/></AbsoluteFill><AbsoluteFill style={{background:'rgba(0,0,0,.8)'}}/>{camera('pushIn',<Model small/>,f)}</>;
 if(shot===2) art=<><AbsoluteFill style={{background:'#181b1c'}}/><div style={{position:'absolute',width:1000,height:1000,left:110,top:-210,transform:'rotate(-12deg)',filter:'drop-shadow(0 30px 40px #000)'}}><Img src={staticFile('stills/record.png')} style={{width:'100%',height:'100%',objectFit:'fill'}}/></div>{overlay('spotlightSweepOverlay',null,f,.30)}</>;
 if(shot===3) art=<>{camera('verticalPan',<Photo file="launch.jpg" position="center top"/>,f,'up')}<div style={{position:'absolute',inset:0,transform:`translateY(${(f-60)*-.08}px)`}}>{camera('verticalPan',<Photo file="rocket-cutout.png" position="center top"/>,f,'up')}</div><AbsoluteFill style={{background:'linear-gradient(90deg,#05090fcc,transparent 60%)'}}/></>;
 if(shot===4) art=<>{camera('pushIn',<Photo file="hands.jpg"/>,f)}<AbsoluteFill style={{background:'linear-gradient(0deg,#090e16dd,transparent 45%)'}}/></>;
 if(shot===5) art=<><AbsoluteFill style={{background:'#222'}}>{camera('panAndFocus',<Photo file="cover.jpg" position="center"/>,f,'right')}</AbsoluteFill><div style={{position:'absolute',left:680,top:80,width:300,height:250,border:`5px solid ${Y}`,transform:'rotate(-5deg)',opacity:.85}}/></>;
 if(shot===6) art=<><AbsoluteFill style={{background:NAVY}}/><div style={{...css,left:100,top:80,fontSize:175,letterSpacing:-12}}>1977 <span style={{color:Y}}>→</span> 2026</div><div style={{position:'absolute',left:100,right:100,top:340,height:5,background:PAPER}}/><div style={{...css,right:125,top:270,color:Y,fontSize:205,lineHeight:1}}>49</div></>;
 if(shot===7) art=<>{camera('slowDrift',<Photo file="dish.jpg"/>,f,'left')}<AbsoluteFill style={{background:'linear-gradient(0deg,#06121bdc,transparent 55%)'}}/><svg width={W} height={H} style={{position:'absolute'}}><circle cx="615" cy="280" r="100" fill="none" stroke={Y} strokeWidth="4" opacity=".8"/><circle cx="615" cy="280" r="170" fill="none" stroke={Y} strokeWidth="3" opacity=".5"/><circle cx="615" cy="280" r="240" fill="none" stroke={Y} strokeWidth="2" opacity=".3"/></svg></>;
 if(shot===8) art=<><AbsoluteFill style={{background:'#08111c'}}/><div style={{position:'absolute',right:-130,top:-130,width:790,height:790,borderRadius:'50%',overflow:'hidden'}}><Photo file="earth.jpg"/></div><div style={{position:'absolute',left:-420,top:110,width:410,height:350}}><Model small/></div><svg width={W} height={H} style={{position:'absolute'}}><path d="M220 360 C 450 210 700 240 960 335" fill="none" stroke={Y} strokeWidth="6" strokeDasharray="14 12"/><circle cx="650" cy="264" r="14" fill={Y}/></svg><div style={{...css,left:100,top:80,fontSize:64,color:Y}}>1 LIGHT-DAY</div></>;
 if(shot===9) art=<><AbsoluteFill style={{background:'radial-gradient(circle at 65% 35%,#2b3a42,#08111a 65%)'}}/><Model/><div style={{...css,left:85,top:85,fontSize:100,lineHeight:.9,letterSpacing:-4}}>VOYAGER<br/><span style={{color:Y}}>1</span></div></>;
 const base=overlay('grainOverlay',<AbsoluteFill>{art}</AbsoluteFill>,f,.22);
 // Transition/mask are shown at their fully revealed endpoints in stills; motion is not yet rendered.
 const fx=shot===2?mask('circleMask',base,89):shot===3?fade(base):base;
 return <AbsoluteFill style={{background:NAVY,overflow:'hidden'}}>{fx}<div style={{...css,left:70,right:70,bottom:42,fontSize:39,lineHeight:1.17,textAlign:'center',padding:'14px 20px',background:'rgba(4,9,15,.88)',textShadow:'0 2px 4px #000'}}><Caption shot={shot}/></div></AbsoluteFill>;
};
