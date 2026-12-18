(() => {
const vertex = `#version 300 es
in vec3 position, normal;
uniform float yaw,pitch;
out vec3 local,surface;
void main(){
  mat3 rotation=mat3(1.,0.,0.,0.,cos(pitch),sin(pitch),0.,-sin(pitch),cos(pitch))*mat3(cos(yaw),0.,-sin(yaw),0.,1.,0.,sin(yaw),0.,cos(yaw));
  local=position;
  vec3 world=rotation*position;
  surface=rotation*normal;
  gl_Position=vec4(world.xy*.856,-world.z*.5,1.0);
}`;
const fragment = `#version 300 es
precision highp float;
precision highp sampler3D;
in vec3 local,surface;
uniform sampler3D grain;
uniform vec3 rich,pale,crust;
uniform float light,seed;
out vec4 pixel;
float field(vec3 point){return texture(grain,point/64.).r;}
float clouds(vec3 point){
  float value=0.,weight=.5;
  for(int octave=0;octave<6;octave++){
    value+=weight*field(point);
    point=point.yzx*2.07+vec3(8.,1.,5.);
    weight*=.51;
  }
  return value;
}
float line(float value,float width){return 1.-smoothstep(0.,width,abs(value));}
void main(){
  vec3 point=local+seed;
  float large=clouds(point*2.3),medium=clouds(point*7.4),fine=clouds(point*28.),grains=field(point*224.);
  vec3 warped=point+vec3(large,medium,fine)*vec3(.34,.18,.045);
  float density=clouds(warped*4.1);
  float layer=local.y+.52*local.x+.14*local.z+.92*(large-.5)+.3*(density-.5)+.06*(fine-.5);
  float strand=clouds(warped*vec3(6.,4.,2.)+vec3(0.,layer*17.,0.));
  float milk=smoothstep(.32,.76,.22*medium+.22*strand+.32*density+.24*large+.16*line(layer-.21,.48));
  float skin=smoothstep(.54,.72,.54*density+.2*large+.16*fine+.1*grains-.18*layer);
  float vein=line(layer-.08,.018)*smoothstep(.30,.62,density)+.52*line(layer-.13,.009)*smoothstep(.38,.54,medium);
  float crack=line(local.x*.85-local.y*.36-.37+.42*(medium-.5)+.084*(fine-.5),.007)*smoothstep(.4,.65,large);
  vec3 base=mix(rich,pale,milk*.85);
  base=mix(base,crust,skin*.81);
  base*=.79+.22*large+.16*medium+.09*(fine-.5)+.044*(grains-.5);
  base*=1.-crack*.75;
  base+=pale*vein*.18;
  vec3 bumps=texture(grain,point*1.2).rgb-.5;
  vec3 detail=texture(grain,point*.24).rgb-.5;
  vec3 norm=normalize(surface+(.008+.036*skin)*bumps+.019*detail);
  vec3 eye=vec3(0.,0.,1.),key=normalize(vec3(.60+light,.79,.32));
  float facing=max(0.,dot(norm,eye)),diffuse=dot(norm,key);
  float rim=pow(1.-facing,2.8);
  float scatter=pow(max(0.,.55+.45*diffuse),1.35);
  vec3 body=base*(.44+.77*scatter+.10*norm.y);
  float through=max(0.,.46+.58*dot(norm,normalize(vec3(.68,.64,-.38))));
  body+=pale*vec3(1.,.93,.79)*through*(.22+.37*milk)*(1.-skin*.41);
  body+=vec3(.15,.20,.24)*max(0.,-norm.x)*(.25+rim);
  vec3 reflected=reflect(-eye,norm);
  float shine=pow(max(0.,dot(reflected,normalize(vec3(.55+light,.85,.15)))),27.);
  float strip=smoothstep(.92,.98,dot(reflected,normalize(vec3(-.86,.31,-.37))));
  float windowLight=smoothstep(.82,.92,reflected.y)*smoothstep(-.79,-.16,reflected.z);
  float star=pow(max(0.,dot(reflected,normalize(vec3(.61+light,.65,-.53)))),163.);
  float polish=(1.0-.79*skin)*(.81+.29*fine);
  body+=polish*(vec3(1.,.96,.87)*(.42*shine+.37*windowLight+.82*star)+vec3(.61,.79,.98)*strip*.21);
  body+=vec3(.97,.93,.82)*rim*(.13+.35*max(diffuse,0.));
  body*=.94+.09*medium;
  // A gentle highlight roll-off retains surface detail in the backlit edge.
  vec3 excess=max(vec3(0.),body-.69);
  body=min(body,vec3(.69))+.31*(1.-exp(-excess*3.22));
  pixel=vec4(body,1.);
}`;
const samples=[
  ['#b04d0d','#ffbb49','#73300e',1.73,.92,.94,.78],
  ['#135144','#d5f6cf','#102d24',5.63,.79,1.04,.74],
  ['#345e75','#dcf6f9','#344450',8.24,1.03,.83,.74],
  ['#692435','#e5a3a4','#451c24',10.58,.94,.84,.82]
];
function mesh(index){
  const [,,,offset,width,height,depth]=samples[index];
  const point=(longitude,latitude)=>{
    const horizontal=Math.cos(latitude),front=horizontal*Math.cos(longitude),side=horizontal*Math.sin(longitude),up=Math.sin(latitude);
    const round=value=>Math.sign(value)*Math.pow(Math.abs(value),index===3?.69:.87);
    const wave=(frequency,phase)=>Math.sin(frequency*(front+.32*up+.46*side)+phase)*Math.cos(frequency*(.68*side-up)+phase)*Math.sin(frequency*(up+.34*front)+offset);
    const radius=1+.12*wave(2.4,offset)+.055*wave(4.6,offset*2)+.018*wave(8.1,1.6)+.004*wave(15.2,offset)+.001*wave(36.4,offset);
    return [radius*width*(round(front)*(1-up*(index===0?.19:.1))+.146*up),radius*height*(round(up)+.078*front),radius*depth*round(side)];
  };
  const positions=[],normals=[],indices=[];
  const bands=104,columns=184;
  const difference=(first,second)=>first.map((value,slot)=>value-second[slot]);
  for(let row=0;row<=bands;row++)for(let col=0;col<=columns;col++){
    const longitude=col*Math.PI*2/columns,latitude=Math.PI*(row/bands-.5);
    const center=point(longitude,latitude);
    const safeLat=Math.min(1.569,Math.max(-1.569,latitude));
    const along=difference(point(longitude+.007,safeLat),point(longitude-.007,safeLat));
    const across=difference(point(longitude,safeLat+.007),point(longitude,safeLat-.007));
    const normal=across.map((_,axis)=>across[(axis+1)%3]*along[(axis+2)%3]-across[(axis+2)%3]*along[(axis+1)%3]);
    const length=Math.hypot(...normal);
    positions.push(...center);normals.push(...normal.map(value=>value/length));
    const start=row*(columns+1)+col;
    if(row<bands&&col<columns)indices.push(start,start+columns+1,start+1,start+1,start+columns+1,start+columns+2);
  }
  return {positions,normals,indices};
}
window.createMineral=canvas=>{
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
  if(!context)return null;
  const program=context.createProgram();
  for(const [type,source] of [[context.VERTEX_SHADER,vertex],[context.FRAGMENT_SHADER,fragment]]){
    const shader=context.createShader(type);
    context.shaderSource(shader,source);context.compileShader(shader);
    if(!context.getShaderParameter(shader,context.COMPILE_STATUS))throw Error(context.getShaderInfoLog(shader));
    context.attachShader(program,shader);
  }
  context.linkProgram(program);
  if(!context.getProgramParameter(program,context.LINK_STATUS))throw Error(context.getProgramInfoLog(program));
  context.useProgram(program);
  const texture=context.createTexture();context.bindTexture(context.TEXTURE_3D,texture);
  const values=new Uint8Array(64**3*4);
  let random=81349;
  for(let index=0;index<values.length;index++){
    random=Math.imul(1664525,random)+1013904223|0;
    values[index]=random>>>24;
  }
  context.texImage3D(context.TEXTURE_3D,0,context.RGBA8,64,64,64,0,context.RGBA,context.UNSIGNED_BYTE,values);
  context.texParameteri(context.TEXTURE_3D,context.TEXTURE_MIN_FILTER,context.LINEAR);
  context.enable(context.DEPTH_TEST);context.enable(context.CULL_FACE);
  const uniforms=Object.fromEntries(['rich','pale','crust','yaw','pitch','light','seed'].map(key=>[key,context.getUniformLocation(program,key)]));
  const shapes=[];
  function createShape(index){
    const {positions,normals,indices}=mesh(index);
    const array=context.createVertexArray();context.bindVertexArray(array);
    for(const [name,data] of [['position',positions],['normal',normals]]){
      context.bindBuffer(context.ARRAY_BUFFER,context.createBuffer());
      context.bufferData(context.ARRAY_BUFFER,new Float32Array(data),context.STATIC_DRAW);
      const location=context.getAttribLocation(program,name);
      context.enableVertexAttribArray(location);context.vertexAttribPointer(location,3,context.FLOAT,false,0,0);
    }
    context.bindBuffer(context.ELEMENT_ARRAY_BUFFER,context.createBuffer());
    context.bufferData(context.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),context.STATIC_DRAW);
    return {array,count:indices.length};
  }
  return (index,yaw=0,pitch=0,light=0)=>{
    const shape=shapes[index]??=createShape(index);
    context.bindVertexArray(shape.array);
    context.viewport(0,0,canvas.width,canvas.height);
    context.clear(context.COLOR_BUFFER_BIT|context.DEPTH_BUFFER_BIT);
    ['rich','pale','crust'].forEach((name,slot)=>context.uniform3fv(uniforms[name],samples[index][slot].slice(1).match(/../g).map(hex=>parseInt(hex,16)/255)));
    context.uniform1f(uniforms.seed,samples[index][3]);context.uniform1f(uniforms.yaw,yaw);
    context.uniform1f(uniforms.pitch,pitch);context.uniform1f(uniforms.light,light);
    context.drawElements(context.TRIANGLES,shape.count,context.UNSIGNED_SHORT,0);
  };
};
})();
