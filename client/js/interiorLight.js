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
    } else {
      float recess = clamp((-wpP.z-25.)/145.,0.,1.);
      outgoingLight *= vec3(.83,.87,.91)*(.57+.55*recess);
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
      float mask=smoothstep(0.0,0.8,abs(wpN.z));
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
// Проекция двора в направлении отражённого луча. Общая для всех стёкол,
// в том числе при повороте отдельной створки. Координаты сцены в мм.
const reflection = `
  uniform sampler2D wpCourt;
  vec3 wpReflection(vec3 ray) {
    vec2 uv = vec2(.46,.49) + vec2(.48,.77) * atan(ray.xy / max(.2,-ray.z) + wpP.xy/6800.);
    vec3 yard = texture2D(wpCourt,clamp(uv,.002,.998),1.15).rgb;
    float horizon = smoothstep(.25,.63,abs(uv.y-.5));
    return mix(yard, vec3(.42,.58,.74), horizon);
  }
`;

export function finishFacade(T, mat, court, leaf, ox, oy, border, garden) {
  surface(mat,'facade-'+garden,{
    wpCourt:court, wpLeaf:{value:leaf}, wpOpening:{value:new T.Vector2(ox+border,oy+border)}
  },reflection+`
    uniform sampler2D wpLeaf;
    uniform vec2 wpOpening;
  `,`
    vec2 d = abs(wpP.xy)-wpOpening;
    float dist = length(max(d,vec2(0.)));
    float joint = 1.-.32*exp(-dist/12.)-.13*exp(-dist/70.);
    vec2 p = wpP.xy*mat2(.82,.38,-.36,.87);
    float sunlit = texture2D(wpLeaf, .5+.32*sin(p/650.+vec2(.9,-.46))).r;
    float canopy = smoothstep(-.6,1.,(wpP.x+.42*wpP.y)/wpOpening.x);
    float grain = fract(52.982*fract(dot(floor(wpP.xy*.7),vec2(.06711,.00583))))-.5;
    outgoingLight *= vec3(.85,.88,.94) * (1.+grain*.072);
    ${garden ? `
      vec3 ray = reflect(normalize(wpP-cameraPosition),normalize(wpN));
      outgoingLight = mix(outgoingLight*.50,wpReflection(ray)*vec3(.62,.78,.90),.68);
    ` : `
      outgoingLight *= mix(vec3(1.,.99,.96),vec3(.48,.54,.63),canopy*(1.-sunlit));
    `}
    outgoingLight *= joint;
  `);
}

export function finishPane(material, court) {
  surface(material,'glass',{wpCourt:court},reflection,`
    if (diffuseColor.a < .65) {
      vec2 margins = min(vWpPane,1.0-vWpPane);
      float shade = exp(-max(0.,min(margins.x,margins.y))*82.);
      vec3 eye = normalize(wpP-cameraPosition);
      vec3 n = normalize(wpN);
      vec3 ray = reflect(eye,n);
      float grazing = pow(1.-clamp(abs(dot(n,eye)),0.,1.),4.);
      float street = smoothstep(-.18,.22,-ray.z);
      float diagonal = ray.x + .34*ray.y;
      float sheen = smoothstep(-.38,-.15,diagonal)*(1.-smoothstep(-.14,-.09,diagonal));
      vec3 inside = outgoingLight*vec3(.68,.82,.96) + vec3(.79,.9,1.)*(.12+.49*sheen+.52*grazing);
      vec3 outside = wpReflection(ray)*vec3(.85,.97,1.08) + .075*outgoingLight;
      outgoingLight = mix(inside,outside,street)*(1.-.80*shade);
      diffuseColor.a = min(.88,diffuseColor.a+.21*shade+.54*grazing+.06*sheen*(1.-street));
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
