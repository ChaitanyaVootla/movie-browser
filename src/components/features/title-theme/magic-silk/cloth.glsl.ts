/**
 * How the silk moves, on the graphics card: every point of the sheet is one pixel of a small picture. It hardly stretches,
 * gives way when pushed together (folds), catches the air across its face, lies on the letters behind it and on itself.
 */
import { MOST_HOLDS } from "./sheet";

const HEAD = `#version 300 es
precision highp float;precision highp int;
uniform sampler2D uY,uX,uO;
uniform ivec2 uGrid;
uniform vec2 uCell;
out vec4 o;
bool inside(ivec2 c){return c.x>=0&&c.y>=0&&c.x<uGrid.x&&c.y<uGrid.y;}
`;

/** Where every point would go by itself: its own speed, weight, air. A held one goes with the hand. */
const GUESS = `
uniform vec4 uTime,uAir,uWind,uPuff;
uniform vec3 uPuffV;
uniform vec4 uPleat[${MOST_HOLDS}];
vec4 own(ivec2 c){
  for(int h=0;h<${MOST_HOLDS};h++){
    if(uTo[h].w<.5)break;
    ivec2 d=c-uHold[h].xy;
    bool pleat=uHold[h].w==1;
    if(abs(d.x)<=uHold[h].z&&abs(d.y)<=(pleat?1:uHold[h].z)){
      vec4 f=uPleat[h];
      vec2 e=vec2(d)*uCell*vec2(f.x,.9);
      float z=f.y*uCell.x*(1.+cos(float(d.x)*f.z));
      vec3 to=hand(h)+vec3(e.x,e.y+e.x*f.w-(pleat?z*.14:0.),z);
      // Gathers are drawn together, not there at once.
      return vec4(pleat?mix(texelFetch(uX,c,0).xyz,to,.16):to,0);
    }
  }
  vec3 x=texelFetch(uX,c,0).xyz,v=(x-texelFetch(uO,c,0).xyz)*uTime.y;
  ivec2 m=uGrid-1;
  vec3 u=texelFetch(uX,min(c+ivec2(1,0),m),0).xyz-texelFetch(uX,max(c-ivec2(1,0),ivec2(0)),0).xyz;
  vec3 w=texelFetch(uX,min(c+ivec2(0,1),m),0).xyz-texelFetch(uX,max(c-ivec2(0,1),ivec2(0)),0).xyz;
  vec3 n=cross(u,w);n/=length(n)+1e-6;
  vec3 a=n*(-uAir.z*dot(v-uWind.xyz,n))-uAir.y*v+vec3(0,uAir.x,-uAir.w);
  v+=a*uTime.x;
  vec2 r=x.xy-uPuff.xy;
  v+=uPuffV*exp(-dot(r,r)/(uPuff.z*uPuff.z)*1.6)*uPuff.w;
  float s=length(v);v*=min(1.,uTime.z/max(s,1.));
  return vec4(x+v*uTime.x,1);
}
// The neighbours without the air across their face: over one small step that is a hundredth of a pixel.
vec4 spot(ivec2 q){
  vec4 x=texelFetch(uX,q,0);
  if(x.w<.5)return x;
  vec3 v=(x.xyz-texelFetch(uO,q,0).xyz)*uTime.y;
  v+=(vec3(0,uAir.x,-uAir.w)-uAir.y*v)*uTime.x;
  return vec4(x.xyz+v*min(1.,uTime.z/max(length(v),1.))*uTime.x,1);
}`;
const FOUND = `
vec4 own(ivec2 c){return texelFetch(uY,c,0);}
vec4 spot(ivec2 q){return texelFetch(uY,q,0);}`;

/** Threads, hands, letters, boards. The first time in a step it starts from where the points would go. */
const solve = (from: string) => `${HEAD}
uniform ivec4 uHold[${MOST_HOLDS}];
uniform vec4 uFrom[${MOST_HOLDS}],uTo[${MOST_HOLDS}];
// How hard threads resist being pushed, the boards, how freely it moves, the part of this frame.
uniform vec4 uHow;
uniform sampler2D uRelief;
uniform vec4 uZone;
uniform float uReach;
// Right of .x nothing goes above .y.
uniform vec2 uRoof;
uniform vec4 uFar[6];
vec3 hand(int h){return mix(uFrom[h].xyz,uTo[h].xyz,uHow.w);}
${from}
vec3 y,sum;float load;
void thread(ivec2 c,ivec2 d,float rest,float pull,float push){
  ivec2 q=c+d;if(!inside(q))return;
  vec4 t=spot(q);vec3 e=t.xyz-y;
  float l=length(e)+1e-5,k=l>rest?pull:push;
  sum+=e*((l-rest)/l/(1.+t.w)*k);load+=k;
}
float far(float h){float a=clamp(h*uReach,0.,22.99);int i=int(a);float p=uFar[i>>2][i&3],q=uFar[(i+1)>>2][(i+1)&3];return mix(p,q,fract(a));}
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy);
  vec4 at=own(c);
  if(at.w<.5){o=at;return;}
  y=at.xyz;sum=vec3(0);load=0.;
  float dg=length(uCell),p=uHow.x;
  thread(c,ivec2(1,0),uCell.x,1.,p);thread(c,ivec2(-1,0),uCell.x,1.,p);
  thread(c,ivec2(0,1),uCell.y,1.,p);thread(c,ivec2(0,-1),uCell.y,1.,p);
  thread(c,ivec2(1,1),dg,.5,.12*p);thread(c,ivec2(-1,1),dg,.5,.12*p);
  thread(c,ivec2(1,-1),dg,.5,.12*p);thread(c,ivec2(-1,-1),dg,.5,.12*p);
  thread(c,ivec2(2,0),uCell.x*2.,0.,.2*p);thread(c,ivec2(-2,0),uCell.x*2.,0.,.2*p);
  thread(c,ivec2(0,2),uCell.y*2.,0.,.2*p);thread(c,ivec2(0,-2),uCell.y*2.,0.,.2*p);
  thread(c,ivec2(4,0),uCell.x*4.,1.,0.);thread(c,ivec2(-4,0),uCell.x*4.,1.,0.);
  thread(c,ivec2(0,4),uCell.y*4.,1.,0.);thread(c,ivec2(0,-4),uCell.y*4.,1.,0.);
  y+=sum*(1.7/max(load,1.7));
  // No point is ever further from a hand than the cloth between them is long.
  for(int h=0;h<${MOST_HOLDS};h++){
    if(uTo[h].w<.5)break;
    vec3 e=y-hand(h);float l=length(e),r=length(vec2(c-uHold[h].xy)*uCell)*1.015+1.;
    if(l>r)y-=e*(1.-r/l);
  }
  vec3 x=texelFetch(uX,c,0).xyz;
  vec2 z=(y.xy-uZone.xy)/uZone.zw;
  float ground=(all(greaterThan(z,vec2(0)))&&all(lessThan(z,vec2(1)))?texture(uRelief,z).r:0.)+1.2;
  if(y.z<ground){y.z=min(ground,y.z+4.);y.xy-=(y.xy-x.xy)*.06;}
  if(y.y>uHow.y){y.y=uHow.y;y.x-=(y.x-x.x)*.3;}
  float f=far(y.y);if(y.x>f)y.x+=(f-y.x)*.4;
  if(y.x>uRoof.x&&y.y<uRoof.y)y.y+=(uRoof.y-y.y)*.4;
  // Coming to rest: it moves less and less, and stands.
  o=vec4(mix(x,y,uHow.z),1);
}`;
export const FIRST_FRAGMENT = solve(GUESS);
export const SOLVE_FRAGMENT = solve(FOUND);

/** Layers that lie on each other keep the cloth's own thickness: folds stay full, nothing goes through itself. */
export const LAYERS_FRAGMENT = `${HEAD}
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy);
  vec4 at=texelFetch(uY,c,0);
  if(at.w<.5){o=at;return;}
  float thick=min(uCell.x,uCell.y)*.74,t2=thick*thick;
  vec3 sum=vec3(0);float n=0.;
  for(int j=0;j<uGrid.y;j++)for(int i=0;i<uGrid.x;i++){
    vec4 q=texelFetch(uY,ivec2(i,j),0);vec3 e=at.xyz-q.xyz;float d2=dot(e,e);
    if(d2<t2&&(abs(i-c.x)>2||abs(j-c.y)>2)){
      float d=sqrt(d2)+1e-4;
      sum+=e*vec3(.4,.4,1)*((thick-d)/d/(1.+q.w));n+=1.;
    }
  }
  o=vec4(at.xyz+sum*(.9/max(1.,n*.6)),1);
}`;

/**
 * The points as they are drawn, with one more all round: without the small dents (under three points), so that light
 * runs along whole folds, and laid so that the drawn sheet ends in its own outermost points.
 */
export const EDGE_FRAGMENT = `${HEAD}
vec3 row(int i,int j){
  int m=uGrid.x-1;
  if(i<0)return 2.*texelFetch(uY,ivec2(0,j),0).xyz-texelFetch(uY,ivec2(-i,j),0).xyz;
  if(i>m)return 2.*texelFetch(uY,ivec2(m,j),0).xyz-texelFetch(uY,ivec2(2*m-i,j),0).xyz;
  return texelFetch(uY,ivec2(i,j),0).xyz;
}
vec3 spot(int i,int j){
  int m=uGrid.y-1;
  return j<0?2.*row(i,0)-row(i,-j):j>m?2.*row(i,m)-row(i,2*m-j):row(i,j);
}
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy)-1;
  const float w[3]=float[3](.625,.25,-.0625);
  vec3 p=vec3(0);
  for(int j=-2;j<3;j++)for(int i=-2;i<3;i++)p+=spot(c.x+i,c.y+j)*w[abs(i)]*w[abs(j)];
  o=vec4(p,1);
}`;

export const FULL_VERTEX = `#version 300 es
void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0,1);}`;
