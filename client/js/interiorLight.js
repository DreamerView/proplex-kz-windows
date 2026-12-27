// Свет и контактные тени в миллиметрах сцены. Используем штатное освещение Three.js,
// без дополнительного прохода рендера. Координаты привязаны к стене и к самим стёклам.
function surface(material, key, uniforms, declarations, shading) {
  material.customProgramCacheKey = () => 'wp-natural-' + key;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'varying vec3 wpP; varying vec3 wpN;\n' + shader.vertexShader.replace(
      '#include <project_vertex>', '#include <project_vertex>\nwpP = (modelMatrix * vec4(transformed, 1.0)).xyz; wpN = normalize(mat3(modelMatrix) * normal);');
    shader.fragmentShader = 'varying vec3 wpP; varying vec3 wpN;\n' + declarations + '\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', shading + '\n#include <opaque_fragment>');
  };
}

// Проекция дневного света через листву. Карта уже есть у источника в комнате.
export function finishRoom(T, wall, leaf, x, y, front, recess, standardSill) {
  const strength = {value:1};
  surface(wall, 'wall', {
    wpLight:strength, wpLeaf:{value:leaf}, wpReveal:{value:new T.Vector4(x,y,front,recess)},
    wpLedge:{value:standardSill?1:0}
  }, `
    uniform sampler2D wpLeaf;
    uniform vec4 wpReveal;
    uniform float wpLedge,wpLight;
  `, `
    if (wpLight > 0.0) {
      vec2 d = abs(wpP.xy)-wpReveal.xy;
      float face = smoothstep(0.85,0.99,wpN.z);
      float sx = wpP.x;
      vec2 v = vec2((sx-wpReveal.x)*0.59 + wpP.y*0.47,wpP.y*0.82 - sx*0.32);
      vec2 lightUV = vec2(0.5)+0.30*sin(v/430.0+vec2(-0.24,0.85));
      float light = texture2D(wpLeaf,lightUV).r;
      float border = smoothstep(0.0,140.0,max(d.x,d.y));
      float spread = 1.0-smoothstep(320.0,1150.0,max(d.x,d.y));
      float side = smoothstep(-0.22,0.95,wpP.x/wpReveal.x);
      float windowLight = smoothstep(0.04,0.91,light)*spread*(0.58+side*0.42);
      float ledge = max(0.0,-wpP.y-wpReveal.y-18.0);
      float castShade = wpLedge*(1.0-smoothstep(0.0,100.0,ledge))*smoothstep(-8.0,0.0,-wpP.y-wpReveal.y)
                 *(1.0-smoothstep(27.0,105.0,d.x));
      float grain = fract(52.982*fract(dot(floor(wpP.xy*0.53),vec2(0.06711,0.00583))))-0.5;
      vec3 plaster = outgoingLight*vec3(0.88,0.77,0.70)*(0.83+0.15*border+0.087*grain);
      plaster += vec3(1.0,0.82,0.57)*windowLight*(0.31+0.53*border);
      // Плавный переход от отражённого неба у проёма к тёплому свету комнаты.
      plaster *= mix(vec3(1.0,1.03,1.08),vec3(1.0,0.98,0.96),smoothstep(0.,490.,max(d.x,d.y)));
      plaster *= 1.0-0.57*castShade;
      plaster *= 1.-0.13*smoothstep(125.,370.,d.x);
      float depth = clamp((wpReveal.z-wpP.z)/max(1.0,wpReveal.w),0.0,1.0);
      vec3 plasterEdge = outgoingLight*vec3(1.10,1.07,1.06)*(1.82-0.92*pow(depth,1.8)-0.24*exp(-max(0.,-max(d.x,d.y))/14.)*depth);
      outgoingLight = mix(plasterEdge,plaster,face);
    }
  `);
  return strength;
}

export function finishProfile(T, mat, x, y, hardware=false) {
  surface(mat, hardware?'hardware':'frame', {
    wpExtent:{value:new T.Vector2(Math.max(1,x),Math.max(1,y))},
  }, 'uniform vec2 wpExtent;', `
    float edge = max(0.0,min(wpExtent.x-abs(wpP.x),wpExtent.y-abs(wpP.y)));
    float occlusion = 1.0 - 0.34*exp(-edge/17.0) - 0.12*exp(-edge/75.0);
    float fall = clamp(wpP.y/wpExtent.y,-1.0,1.0);
    float shine = pow(max(0.0,dot(normalize(wpN),normalize(vec3(-0.48,0.62,0.66)))),7.0);
    float bevel = min(1.0,abs(wpN.x)+abs(wpN.y));
    ${hardware?'':`if(wpTrim.y>0.0){
      float t=clamp(wpTrim.x,0.0,1.0);
      float e=min(t,1.0-t);
      float mask=smoothstep(0.0,0.8,wpN.z);
      float curve=1.0-0.14*exp(-e*12.0)-0.19*exp(-e*wpTrim.y*0.50);
      float trimShine=exp(-abs(t-0.16)*17.0);
      outgoingLight *= mix(1.0,curve+0.105*trimShine+0.062*cos(t*3.14159),mask);
    }`}
    outgoingLight *= occlusion*(1.025 - 0.085*fall - 0.28*bevel);
    outgoingLight += vec3(1.0,0.97,0.91)*shine*${hardware?'0.62':'0.34'}*bevel;
  `);
  if(!hardware){
    const compile=mat.onBeforeCompile;
    mat.onBeforeCompile=shader=>{
      compile(shader);
      shader.vertexShader='attribute vec2 wpBand; varying vec2 wpTrim;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nwpTrim=wpBand;');
      shader.fragmentShader='varying vec2 wpTrim;\n'+shader.fragmentShader;
    };
  }
}

// Локальная ширина полки не зависит от ориентации и сохраняется при объединении мешей.
export function profileBand(T, geometry, points) {
  const p=geometry.attributes.position, a=new Float32Array(2*p.count);
  const x=points.map(q=>q[0]),y=points.map(q=>q[1]);
  const minX=Math.min(...x),minY=Math.min(...y);
  const w=Math.max(...x)-minX,h=Math.max(...y)-minY;
  const breadth=Math.max(.01, Math.min(w,h));
  for(let i=0;i<p.count;i++){
    a[i*2]=(w<h?p.getX(i)-minX:p.getY(i)-minY)/breadth;
    a[i*2+1]=breadth;
  }
  geometry.setAttribute('wpBand',new T.BufferAttribute(a,2));
}

// У стекла отражение нарастает под острым углом. Уплотнитель затеняет край пакета.
export function finishPane(material) {
  surface(material,'glass',{},'',`
    if (diffuseColor.a < 0.5) {
      vec2 margins = min(vWpPane,1.0-vWpPane);
      float edge = max(0.0,min(margins.x,margins.y));
      float shade = exp(-edge*88.0);
      float glancing = pow(1.0-clamp(abs(dot(normal,normalize(vViewPosition))),0.0,1.0),4.0);
      // Блик комнаты перемещается с углом обзора, сохраняя прозрачность в центре.
      vec3 reflected = reflect(-normalize(vViewPosition), normal);
      float ceiling = smoothstep(.35,.65,reflected.y);
      float glint = pow(max(0.,dot(reflected,normalize(vec3(-.54,.38,.76)))),18.);
      outgoingLight += vec3(.80,.90,1.)*(.09*ceiling+.16*glint+.12*glancing);
      outgoingLight *= 1.0-0.89*shade;
      diffuseColor.a = min(0.75,diffuseColor.a+0.18*shade+0.44*glancing);
    }
  `);
  const compile = material.onBeforeCompile;
  material.onBeforeCompile = shader => {
    compile(shader);
    shader.vertexShader = 'varying vec2 vWpPane;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWpPane=uv;');
    shader.fragmentShader = 'varying vec2 vWpPane;\n' + shader.fragmentShader;
  };
}

// Мягкая тень прямо под вазой и вдоль стыка подоконника с рамой.
// Положение и радиус берём после проверки места и открытия створки.
export function finishSill(T, mat, base, vase) {
  const pot = new T.Vector3();
  surface(mat,'sill',{wpPot:{value:pot},wpBase:{value:base}},'uniform vec3 wpPot; uniform float wpBase;',`
    float up=smoothstep(0.12,0.98,wpN.y);
    float edge=max(0.,wpP.z-wpBase);
    float ao=0.43*exp(-edge/20.0);
    if (wpPot.z>0.0) {
      vec2 q=(wpP.xz-wpPot.xy)/wpPot.z;
      ao+=0.52*exp(-2.8*dot(q,q));
      q=vec2(q.x+0.36,(q.y-0.34)*0.74);
      ao+=0.17*exp(-dot(q,q));
    }
    outgoingLight *= (1.-up*min(.8,ao))*(.88+.12*smoothstep(-.3,.18,wpN.y));
  `);
  return () => {
    if(vase?.visible) pot.set(vase.position.x,vase.position.z,76*vase.scale.x);
    else pot.z=0;
  };
}
