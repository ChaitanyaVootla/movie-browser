/**
 * The ink's picture. Everything wet is drawn into one field, F = 2^(-(d/r)^2) round every body: it is
 * 0.5 on the surface, adds up where bodies come close (so they reach for each other and merge with a neck,
 * like a real liquid) and gives the exact round height back. The last pass lights that height.
 * The field holds F, F * r and F of what hangs in the air (for its shadow on the letters).
 */
const HEAD = `#version 300 es
precision highp float;
`;
/** uView: units at the canvas's top left, and the units it spans. */
const PLACE = `uniform vec4 uView;
vec4 at(vec2 q){vec2 c=(q-uView.xy)/uView.zw;return vec4(c.x*2.-1.,1.-c.y*2.,0,1);}
`;
const NOISE = `float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
`;

export const FULL_VERT = `${HEAD}void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

/** Strands: one tapered capsule per instance. */
export const SEG_VERT = `${HEAD}${PLACE}layout(location=0) in vec3 a;layout(location=1) in vec3 b;out vec2 p;flat out vec3 A;flat out vec3 B;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec2 d=b.xy-a.xy;float l=length(d);vec2 t=l>1e-3?d/l:vec2(1,0);
float g=max(a.z,b.z)*2.5+.6;p=mix(a.xy,b.xy,c.x*.5+.5)+t*c.x*g+vec2(-t.y,t.x)*c.y*g;A=a;B=b;gl_Position=at(p);}`;
export const SEG_FRAG = `${HEAD}in vec2 p;flat in vec3 A;flat in vec3 B;out vec4 o;
void main(){vec2 e=B.xy-A.xy,m=p-A.xy;float h=clamp(dot(m,e)/max(dot(e,e),1e-4),0.,1.);float r=max(mix(A.z,B.z,h),.3);vec2 d=(m-e*h)/r;
float f=exp2(-dot(d,d));o=vec4(f,f*r,f,0);}`;

/** Drops: round at the front, drawn out behind. */
export const BEAD_VERT = `${HEAD}${PLACE}layout(location=0) in vec3 a;layout(location=1) in vec3 b;out vec2 c;flat out vec2 k;
void main(){vec2 s=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float r=a.z/pow(b.z,.3);k=vec2(r,b.z);
c=s*2.5;if(c.x<0.)c.x*=b.z;gl_Position=at(a.xy+b.xy*c.x*r+vec2(-b.y,b.x)*c.y*r);}`;
export const BEAD_FRAG = `${HEAD}in vec2 c;flat in vec2 k;out vec4 o;
void main(){vec2 d=c;if(d.x<0.){d.x/=k.y;d.y*=1.+(k.y-1.)*.55*min(1.,-d.x);}
float f=exp2(-dot(d,d));o=vec4(f,f*k.x,f,0);}`;

/** The ink on the letters: up to its level in the climb map, held in by the letter's edge. */
export const BODY_FRAG = `${HEAD}uniform sampler2D uMap,uLevel;uniform vec4 uView;uniform vec2 uRes;uniform vec3 uPull;uniform float uTime;out vec4 o;
${NOISE}
void main(){vec2 q=uView.xy+vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes*uView.zw;
vec2 m=(q+16.)/vec2(532,161);o=vec4(0);if(m.x<0.||m.x>1.||m.y<0.||m.y>1.)return;
vec2 t=texture(uMap,m).rg;if(t.y<-7.)return;vec4 l=texture(uLevel,vec2(m.x,.5));
vec2 g=q-uPull.xy;
float level=l.x+uPull.z*exp(-dot(g,g)/2600.)*(l.x>-6.?1.:0.);
level+=l.z*15.*(noise(q*vec2(.13,.1)+vec2(0,uTime*5.))-.5);
float a=1.-min((level-t.x)/9.,1.),b=1.-min((t.y+1.5)/8.5,1.);
float f=exp2(-(a*a+b*b));
o=vec4(f,f*6.4,0,0);}`;

export const LIGHT_FRAG = `${HEAD}uniform sampler2D uField,uMap,uLevel,uLogo;uniform vec4 uView;uniform vec2 uRes;uniform float uTime,uFlash;out vec4 o;
${NOISE}
const vec3 VIOLET=vec3(.50,.42,1.);
/** The storm round it, as macro photographs of wet ink show their lamps: a lit cloud up and to the right as in the still, drawn out into a long streak on upright strokes, a hard glint, a dim violet one on the left, dark ground. */
float band(float a,float b,float c,float d,float v){return smoothstep(a,b,v)*(1.-smoothstep(c,d,v));}
vec3 storm(vec3 r){float up=r.y*.5+.5;float c=noise(r.xy*vec2(1.7,2.6)+vec2(3.1,.7));
vec3 s=mix(vec3(.003,.002,.010),vec3(.20,.17,.48),smoothstep(.45,1.,up)*c*c*1.8);
float high=smoothstep(-.75,.35,r.y);
s+=vec3(.46,.43,.92)*band(.26,.48,.62,.86,r.x)*high*.62;
s+=vec3(.95,.93,1.)*band(.47,.52,.57,.63,r.x)*smoothstep(-.35,.5,r.y)*.95;
s+=vec3(.66,.63,1.)*smoothstep(.78,.96,dot(r,vec3(.42,.72,.55)))*.8;
s+=vec3(1.)*smoothstep(.962,.984,dot(r,vec3(.36,.76,.54)))*1.8;
s+=VIOLET*band(-.86,-.70,-.60,-.40,r.x)*high*.42;
s+=vec3(.72,.74,1.)*pow(max(dot(r,vec3(-.62,.56,.55)),0.),5.)*uFlash*1.9;
return s;}
float letter(vec2 q){vec2 u=q/vec2(500,129);return u.x>.001&&u.x<.999?texture(uLogo,u).a:0.;}
void over(vec3 c,float a){o=o*(1.-a)+vec4(c*a,a);}
void main(){vec2 uv=gl_FragCoord.xy/uRes,px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);
float unit=uView.z/uRes.x;vec2 q=uView.xy+px*unit;o=vec4(0);
vec2 lu=q/vec2(500,129);float on=lu.x>0.&&lu.x<1.&&lu.y>0.&&lu.y<1.?texture(uLogo,lu).a:0.;
vec2 m=(q+16.)/vec2(532,161);bool near=m.x>0.&&m.x<1.&&m.y>0.&&m.y<1.;
vec4 l=near?texture(uLevel,vec2(m.x,.5)):vec4(0);
// A struck letter shakes: a pale double of its own edge.
if(l.w>.01){float s=l.w*4.2*sin(uTime*88.);float g=max(letter(q+vec2(s,0)),letter(q-vec2(s*.7,0)));
if(lu.y>0.&&lu.y<1.)over(vec3(.86,.84,1.),g*(1.-on)*.55*l.w);}
vec4 f=texture(uField,uv);
vec2 e=1./uRes;
vec2 d=vec2(texture(uField,uv+vec2(e.x,0)).x-texture(uField,uv-vec2(e.x,0)).x,texture(uField,uv+vec2(0,e.y)).x-texture(uField,uv-vec2(0,e.y)).x)*.5/unit;
if(on>.003){
// The stain it leaves: soaked along the fibres, drawn back with the ink.
vec2 t=texture(uMap,m).rg;
float fibre=noise(q*vec2(.95,.28)+3.)*.55+noise(q*vec2(2.1,1.3))*.3+noise(q*.33)*.4;
float w=l.y-t.x-(fibre-.55)*15.;
float s=smoothstep(-1.,10.,w);
float grain=.62+.55*noise(q*vec2(1.5,.7)+11.);
over(mix(vec3(.34,.27,.50),vec3(.07,.045,.13),s),on*min(1.,smoothstep(-2.5,3.,w)*mix(.34,.80,s)*grain));
// Shadows of what hangs over the paper.
float a=texture(uField,uv+vec2(2.4,3.6)/(uView.zw)).z;
over(vec3(.05,.035,.11),on*smoothstep(.10,.85,a)*.42*(1.-smoothstep(.45,.6,f.x)));}
else over(VIOLET*.55,smoothstep(.05,.5,f.x)*.12);
float slope=length(d);
float edge=clamp((f.x-.5)/max(slope*unit,1e-4)+.5,0.,1.);
if(edge>.002){float r=clamp(f.y/max(f.x,1e-4),.3,30.);
float F=max(f.x,.5);
float z=r*sqrt(max(1.+log2(F),0.));
vec2 g=-d*r*r*.7213/F;
// Broad ink is never quite flat.
vec2 b=vec2(noise(q*.075+vec2(uTime*.07,0)),noise(q*.075+vec2(7.7,uTime*.06)))-.5;
g+=b*z*(.55+l.z*.8);
vec3 n=normalize(vec3(g,z+.001));
vec3 R=vec3(2.*n.z*n.xy,2.*n.z*n.z-1.);
float rim=1.-n.z;
vec3 c=vec3(.006,.004,.011)+storm(R)*mix(.62,1.,rim*rim);
float side=.5+.5*dot(n.xy,vec2(.62,.78));
// Off the letters the dark ground would swallow it: the whole violet sky lies softly over the lobe, strongest where it faces the storm.
float open=max(dot(n,normalize(vec3(.50,.42,.76))),0.);
c+=(vec3(.030,.021,.078)*open*open+vec3(.105,.090,.215)*pow(open,6.)*(.35+.9*noise(q*.09+n.xy*1.4)))*(1.-on);
c+=mix(VIOLET,vec3(.72,.66,1.),side*.6)*pow(rim,1.7)*mix(.52,1.7,side*side)*mix(1.,.2,on);
c+=vec3(.70,.68,.86)*on*pow(rim,3.)*.16;
c+=vec3(.66,.68,1.)*uFlash*pow(rim,2.)*(.5-.5*n.x)*.9;
over(min(c,vec3(1.)),edge);}
vec2 b=min(px,uRes-px)*unit;
o*=smoothstep(0.,16.,min(b.x,b.y+(px.y>uRes.y*.5?12.:0.)));}`;
