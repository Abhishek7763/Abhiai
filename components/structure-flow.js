'use client';
import {useEffect,useRef} from 'react';

// Adapted from the original AbhiAI Structure Flow renderer in the September backup.
export default function StructureFlow({light=false}){
 const host=useRef(null),canvas=useRef(null),theme=useRef(light);
 useEffect(()=>{theme.current=light},[light]);
 useEffect(()=>{
  const node=host.current,element=canvas.current;
  if(!node||!element)return;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobile=window.matchMedia('(max-width: 767px)').matches;
  let disposed=false,contextLost=false,frame=0,renderer,geometry,material,observer,scene,camera,particles,last=0;
  const pause=()=>{if(frame){cancelAnimationFrame(frame);frame=0}};
  const tick=(now)=>{
   frame=0;
   if(disposed||contextLost||document.hidden||reduced.matches||!renderer)return;
   const interval=mobile?1000/30:1000/60;
   if(!last||now-last>=interval-2){
    const steps=last?Math.min((now-last)/16.667,3):1;
    last=now;
    particles.rotation.y+=.0008*.85*steps;
    particles.rotation.z+=.0002*.85*steps;
    const isLight=theme.current;
    material.size=isLight?.095:.08;
    material.opacity=isLight?.38:.42;
    material.color.set(isLight?'#4f46e5':0xffffff);
    material.blending=isLight?material.userData.normal:material.userData.additive;
    renderer.render(scene,camera);
   }
   frame=requestAnimationFrame(tick);
  };
  const resume=()=>{pause();last=0;if(!disposed&&!contextLost&&!document.hidden&&!reduced.matches&&renderer)frame=requestAnimationFrame(tick)};
  const resize=()=>{if(!renderer)return;const {width,height}=node.getBoundingClientRect();if(!width||!height)return;camera.aspect=width/height;camera.updateProjectionMatrix();renderer.setSize(width,height,false)};
  const lost=e=>{e.preventDefault();contextLost=true;pause();element.style.visibility='hidden'};
  const restored=()=>{contextLost=false;element.style.visibility='';resize();resume()};
  document.addEventListener('visibilitychange',resume);
  reduced.addEventListener('change',resume);
  element.addEventListener('webglcontextlost',lost);
  element.addEventListener('webglcontextrestored',restored);
  if(!reduced.matches){
   import('three').then(THREE=>{
    if(disposed)return;
    try{
     scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(60,1,.1,1000);camera.position.z=30;camera.position.y=5;
     renderer=new THREE.WebGLRenderer({canvas:element,alpha:true,antialias:!mobile,powerPreference:'low-power'});
     renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,mobile?1.25:2));
     geometry=new THREE.BufferGeometry();const count=mobile?5000:15000,positions=new Float32Array(count*3);
     for(let index=0;index<count;index++){
      const theta=Math.random()*2*Math.PI;Math.random();
      const phi=Math.acos(Math.random()*.8+.2);
      positions[index*3]=25*Math.sin(phi)*Math.cos(theta);
      positions[index*3+1]=25*Math.cos(phi)-20;
      positions[index*3+2]=25*Math.sin(phi)*Math.sin(theta);
     }
     geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
     material=new THREE.PointsMaterial({size:.08,color:0xffffff,transparent:true,opacity:.4,blending:THREE.AdditiveBlending,depthWrite:false});
     material.userData={normal:THREE.NormalBlending,additive:THREE.AdditiveBlending};
     particles=new THREE.Points(geometry,material);scene.add(particles);
     if(typeof ResizeObserver!=='undefined'){observer=new ResizeObserver(resize);observer.observe(node)}
     window.addEventListener('resize',resize);
     resize();resume();
    }catch{pause();element.style.visibility='hidden';geometry?.dispose();material?.dispose();renderer?.dispose();renderer=undefined}
   }).catch(()=>{element.style.visibility='hidden'});
  }
  return()=>{disposed=true;pause();observer?.disconnect();window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',resume);reduced.removeEventListener('change',resume);element.removeEventListener('webglcontextlost',lost);element.removeEventListener('webglcontextrestored',restored);geometry?.dispose();material?.dispose();renderer?.dispose()};
 },[]);
 return <div ref={host} className="structure-flow-restored" aria-hidden="true"><canvas ref={canvas}/></div>
}
