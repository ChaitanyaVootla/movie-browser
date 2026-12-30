/** Ink scroll: the paper with its cloth edge, the ink in it and the roll at its end. Drawn like the picture: two tones, an ink edge, soft light. */
export const PAPER_VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

export const PAPER_FRAG = `#version 300 es
precision highp float;
uniform vec2 uSize;
uniform float uPx,uRoll,uR,uMid,uClimb,uHalf,uWave,uPhase,uInkTop,uInkHigh,uInkWide,uTurn,uPhone;
uniform sampler2D uInk;
out vec4 o;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.55+noise(p*2.1+7.)*.28+noise(p*4.3+3.)*.17;}
float cover(float d){return clamp(.5-d*uPx,0.,1.);}
vec4 over(vec4 a,vec4 b){return a+b*(1.-a.a);}
const vec3 LINE=vec3(.045,.03,.05);
// Indigo cloth with a gold weave of our own: small hooks that chase each other.
vec3 cloth(vec2 p,float cell){
  vec2 q=p/cell;float row=floor(q.y);q.x+=mod(row,2.)*.5;vec2 f=fract(q)-.5;
  float r=length(f*vec2(1.,1.15)),a=atan(f.y,f.x);
  float hook=abs(r-.27+.05*a/3.14),w=.055+fwidth(q.y)*.6;
  float gold=(1.-smoothstep(w,w+fwidth(q.y)*1.3,hook))*smoothstep(-2.6,-2.2,a);
  gold=max(gold,1.-smoothstep(.05,.05+fwidth(q.y)*1.3,r));
  return mix(vec3(.055,.09,.27),vec3(.8,.56,.19),gold*.85);
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,uSize.y*uPx-gl_FragCoord.y)/uPx;
  float k=clamp(p.x/max(uRoll,60.),0.,1.);
  // The paper hangs in slow folds; a gust runs through them.
  float gust=uWave*k*(sin(p.x*.0155-uPhase)+.4*sin(p.x*.034-uPhase*1.7));
  float slope=uWave*k*(cos(p.x*.0155-uPhase)+.55*cos(p.x*.034-uPhase*1.7));
  float rest=.62*sin(p.x*.0088+1.1)+.38*sin(p.x*.021+.4);
  float y=p.y-(uMid-p.x*uClimb)-gust*5.;
  float edge=uHalf+1.1*(noise(vec2(p.x*.06,3.+step(0.,y)*9.))-.5);
  float d=max(abs(y)-edge,p.x-uRoll);
  vec4 c=vec4(0);
  // Its shadow on what lies behind.
  float sh=max(abs(y-13.)-edge+4.,p.x-uRoll);
  vec2 g=vec2(p.x-uRoll+uClimb*y,p.y-(uMid-uRoll*uClimb)-gust*5.);
  float rs=length(vec2(max(abs(g.x-8.)-uR*.5,0.),max(abs(g.y-12.)-uHalf-uR*.3,0.)));
  c=vec4(0,0,0,max(.42*(1.-smoothstep(-6.,20.,sh)),.5*(1.-smoothstep(uR*.3,uR*1.35,rs))));
  if(d<2.){
    float light=rest*.72-slope*.85;
    vec3 paper=mix(vec3(.86,.74,.54),vec3(.965,.895,.745),smoothstep(-.75,.35,light+.25*(fbm(p*.012)-.5)));
    paper=mix(paper,vec3(1.,.955,.84),smoothstep(.42,.5,light)*.6);
    // Fibres and age.
    paper*=.965+.05*fbm(p*vec2(.35,.9))+.028*step(.82,noise(p*vec2(.16,1.3)+3.));
    float old=smoothstep(uHalf*.55,uHalf,abs(y)+18.*(fbm(p*.03)-.5));
    paper=mix(paper,paper*vec3(.93,.83,.66),old*.75);
    // The ink, a little wider where the paper drinks it, gone grain by grain.
    vec2 q=vec2(p.x,p.y-gust*5.)+(vec2(noise(p*.3),noise(p*.3+9.))-.5)*1.5;
    vec2 at=vec2(q.x/uInkWide,(q.y-uInkTop)/uInkHigh);
    vec4 t=at.x<1.&&at.y>0.&&at.y<1.?texture(uInk,at):vec4(0);
    float grain=.14+.6*(noise(p*.9)*.6+noise(p*.23)*.4);
    float ink=smoothstep(grain-.07,grain+.07,t.r),soak=smoothstep(.02,.4,t.r)*.32;
    vec3 black=mix(vec3(.055,.05,.085),vec3(.16,.15,.22),.55*fbm(p*.09+2.)*fbm(p*vec2(.5,.12)));
    paper=mix(paper,vec3(.42,.38,.38),soak*(1.-ink));
    paper=mix(paper,black,ink*.97);
    float seal=smoothstep(grain-.07,grain+.07,t.g);
    paper=mix(paper,vec3(.78,.09,.05),seal*(.82+.16*noise(p*.4)));
    // The cloth it is mounted on, with a gold thread.
    float band=uPhone>.5?6.:clamp(uHalf*.12,9.,17.),in_=uHalf-abs(y);
    vec3 mount=cloth(vec2(p.x,y),band*.94)*(.72+.42*smoothstep(-.6,.5,light));
    paper=mix(mount,paper,smoothstep(band-.4,band+.4,in_));
    paper=mix(paper,vec3(.86,.62,.24),(1.-smoothstep(.5,1.2,abs(in_-band-1.8)))*.95);
    paper=mix(paper,LINE,(1.-smoothstep(.5,1.3,abs(in_-band)))*.8);
    paper=mix(paper,LINE,smoothstep(-2.1,-1.1,-in_)*.95);
    // The roll shades the paper beside it.
    float by=uRoll-uR-p.x;
    paper*=1.-.62*exp(-max(by,0.)/(uR*.42))*step(-uR*2.,by);
    c=over(vec4(paper,1.)*cover(max(abs(y)-edge,p.x-uRoll)),c);
  }
  // The roll: the scroll's back wound up, on a lacquer rod.
  float a=g.x/uR;
  float knob=uR*.52,end=uHalf+uR*.95;
  float bulge=knob*(1.+.22*smoothstep(uHalf+uR*.42,uHalf+uR*.7,abs(g.y))-.5*smoothstep(end-uR*.16,end,abs(g.y)));
  float rod=max(abs(g.x)-bulge,abs(g.y)-end);
  if(rod<1.5){
    float b=g.x/knob;
    vec3 v=mix(vec3(.2,.02,.02),vec3(.66,.08,.04),smoothstep(.75,-.35,b));
    v=mix(v,vec3(1.,.55,.38),smoothstep(.13,.05,abs(b+.42)));
    float ring=abs(abs(g.y)-uHalf-uR*.3);
    vec3 gold=mix(vec3(.5,.28,.05),vec3(1.,.82,.36),smoothstep(.7,-.5,b));
    v=mix(v,gold,1.-smoothstep(uR*.085,uR*.085+1./uPx,ring));
    v=mix(v,LINE,(1.-smoothstep(.4,1.2,abs(ring-uR*.1)))*.8);
    v=mix(v,LINE,smoothstep(-1.9,-1.,rod));
    c=over(vec4(v,1.)*cover(rod),c);
  }
  float body=max(abs(g.x)-uR,abs(g.y)-uHalf-1.5);
  if(body<1.5){
    float s=asin(clamp(a,-1.,1.));
    vec3 v=cloth(vec2(s*uR+uTurn,g.y),uPhone>.5?8.:uR*.5);
    float rim=uHalf-abs(g.y);
    v=mix(vec3(.84,.6,.24),v,smoothstep(3.4,4.4,abs(rim-7.)));
    // Light from the upper left: a dark side with a hard line, a sheen, some light back from the glowing picture.
    float tone=smoothstep(.36,.3,a+.05*sin(g.y*.05));
    v*=mix(.42,1.05,tone)*mix(.72,1.,smoothstep(-1.,-.72,a));
    v+=vec3(.5,.56,.72)*smoothstep(.12,.03,abs(a+.4))*.34;
    v+=vec3(.95,.45,.05)*smoothstep(.7,1.,a)*.5;
    v=mix(v,LINE,smoothstep(-2.1,-1.1,body));
    c=over(vec4(v,1.)*cover(body),c);
  }
  o=c;
}`;
