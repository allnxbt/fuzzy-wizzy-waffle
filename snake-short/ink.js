// "Ink" post-process: flat colour pass + black outlines found by edge-detecting depth and normals.
// This is what makes a 3D scene read as hand-drawn line art (same idea as Blender Freestyle / line-art).
import * as THREE from 'three';

export function createInk(renderer, W, H, { thickness = 2.2, color = '#1b1b1f', depthK = 900, normalK = .55, ps2 = 0 } = {}) {
  const depthTex = new THREE.DepthTexture(W, H); depthTex.type = THREE.FloatType;
  const normalRT = new THREE.WebGLRenderTarget(W, H, { depthTexture: depthTex, samples: 0 });
  const colorRT = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType });
  const normalMat = new THREE.MeshNormalMaterial();
  const quadScene = new THREE.Scene(), quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tColor: { value: colorRT.texture }, tNormal: { value: normalRT.texture }, tDepth: { value: depthTex },
      texel: { value: new THREE.Vector2(1 / W, 1 / H) }, thick: { value: thickness },
      near: { value: 1 }, far: { value: 2000 }, ink: { value: new THREE.Color(color) },
      depthK: { value: depthK }, normalK: { value: normalK },
      ps2: { value: ps2 }, lowRes: { value: new THREE.Vector2(400, 711) }, frame: { value: 0 },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `
      uniform sampler2D tColor, tNormal, tDepth; uniform vec2 texel; uniform float thick, near, far, depthK, normalK, ps2, frame; uniform vec2 lowRes; uniform vec3 ink;
      varying vec2 vUv;
      vec2 UV;   // sampling position (snapped to the low-res grid in PS2 mode)
      float lin(float d){ float z = d*2.-1.; return (2.*near*far)/(far+near-z*(far-near)); }
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+1.),f.x), f.y); }
      float th(){ return thick * (.65 + .8*noise(UV*vec2(38.,68.))); }   // pen pressure varies along strokes
      vec2 wob(){ return (vec2(noise(UV*90.), noise(UV*90.+7.))-.5)*texel*1.6; }
      float D(vec2 o){ return lin(texture2D(tDepth, UV+wob()+o*texel*th()).r); }
      vec3 N(vec2 o){ return texture2D(tNormal, UV+wob()+o*texel*th()).rgb*2.-1.; }
      void main(){
        // PS2 mode: render at ~448p and upscale with nearest sampling (chunky pixels, chunky ink)
        UV = ps2 > 0. ? (floor(vUv*lowRes)+.5)/lowRes : vUv;
        float d = D(vec2(0));
        float dd = abs(D(vec2(1,0))-d)+abs(D(vec2(-1,0))-d)+abs(D(vec2(0,1))-d)+abs(D(vec2(0,-1))-d);
        vec3 n = N(vec2(0));
        float nd = (1.-dot(n,N(vec2(1,0))))+(1.-dot(n,N(vec2(-1,0))))+(1.-dot(n,N(vec2(0,1))))+(1.-dot(n,N(vec2(0,-1))));
        float edge = max(smoothstep(.5,1.,dd/d*depthK/ 100.), smoothstep(normalK, normalK+.3, nd));
        vec3 c = texture2D(tColor, UV).rgb;
        if (ps2 > 0.) {
          vec2 px = vec2(1.)/lowRes;
          c.r = mix(c.r, texture2D(tColor, UV + vec2(px.x, 0.)).r, .45);             // composite-cable chroma bleed
          c.b = mix(c.b, texture2D(tColor, UV - vec2(px.x, 0.)).b, .45);
          c = mix(c, (c + texture2D(tColor, UV + vec2(px.x,0.)).rgb + texture2D(tColor, UV - vec2(px.x,0.)).rgb)/3., .35);  // soft horizontal blur
        }
        vec3 o = mix(c, ink, edge*.92);
        if (ps2 > 0.) {
          o = pow(o, vec3(1./2.2));                                                    // quantize in display space
          ivec2 p = ivec2(mod(floor(vUv*lowRes), 4.));
          int i = p.x + p.y*4;
          float b = float(i==0?0:i==1?8:i==2?2:i==3?10:i==4?12:i==5?4:i==6?14:i==7?6:i==8?3:i==9?11:i==10?1:i==11?9:i==12?15:i==13?7:i==14?13:5)/16.-.5;
          o = floor(o*31. + b + .5)/31.;                                               // 15-bit colour with ordered dither
          float line = mod(floor(vUv.y*lowRes.y) + frame, 2.);
          o *= 1. - .07*line;                                                          // interlaced field lines
          vec2 v = vUv-.5; o *= 1. - .35*dot(v*vec2(.9,1.), v*vec2(.9,1.));            // CRT vignette
          o = pow(o, vec3(2.2));
        }
        gl_FragColor = vec4(o, 1.);
        #include <colorspace_fragment>
      }`,
    depthTest: false, depthWrite: false,
  });
  quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));

  const fn = function render(scene, camera, hideInNormalPass = [], frameNo = 0) {
    mat.uniforms.frame.value = frameNo % 2;
    mat.uniforms.near.value = camera.near; mat.uniforms.far.value = camera.far;
    // 1) normals + depth (transparent things like glass are skipped so they don't draw outlines)
    const bg = scene.background; scene.background = null;
    scene.overrideMaterial = normalMat;
    const hidden = hideInNormalPass.filter(o => o.visible); hidden.forEach(o => o.visible = false);
    renderer.setRenderTarget(normalRT); renderer.setClearColor(0x8080ff, 1); renderer.clear(); renderer.render(scene, camera);
    hidden.forEach(o => o.visible = true);
    scene.overrideMaterial = null; scene.background = bg;
    // 2) colour
    renderer.setRenderTarget(colorRT); renderer.render(scene, camera);
    // 3) composite
    renderer.setRenderTarget(null); renderer.render(quadScene, quadCam);
  };
  fn.uniforms = mat.uniforms;
  return fn;
}
