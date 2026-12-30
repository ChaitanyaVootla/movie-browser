/** The wood at night. Hundreds of butterflies are its only lamps: their light is first gathered in a small picture, everything else is lit by that. */
import { FRAG } from "../ring-mail/gl";

const LIT = `${FRAG}
uniform sampler2D uLight;
uniform float uPx, uAll;   // uAll: the whole wood shines
uniform vec4 uPulse;       // a ring of light that runs through every vein: from where, how far, how strong
vec2 pageAt(){return vec2(gl_FragCoord.x,uArea.w*uPx-gl_FragCoord.y)/uPx+uArea.xy;}
vec3 lightAt(vec2 p){return textureLod(uLight,vec2(p.x-uArea.x,uArea.w-p.y+uArea.y)/uArea.zw,0.).rgb;}
float pulseAt(vec2 p){float d=(length(p-uPulse.xy)-uPulse.z)/70.;return uPulse.w*exp(-d*d);}
`;

export const SPLAT_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aHow;
uniform vec4 uArea; uniform float uReach; out vec2 vQ; flat out float vL;
void main(){vQ=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;vL=max(0.,aHow.y-.3)*2.1;vec2 c=(aAt.xy+vQ*uReach*(.5+aAt.z*.05)-uArea.xy)/uArea.zw*2.-1.;gl_Position=vec4(c.x,-c.y,0.,1.);}`;
export const SPLAT_FRAG = `#version 300 es
precision highp float;
in vec2 vQ; flat in float vL; out vec4 outColor;
void main(){float d=dot(vQ,vQ),g=max(0.,1.-d);outColor=vec4(vec3(.030,.20,.40)*vL*(g*g*.085+.42*exp(-d*30.)),0.);}`;

export const WOOD_FRAG = `${LIT}
uniform vec4 uTrunk[2]; // middle, half width, foot, how dark
uniform vec2 uEnd;
void main(){
  vec2 p=pageAt(),room=roomAt(p); float x0=uStillAt.x,w=uStillAt.z,low=uStillAt.y+uStillAt.w,ink=inkAt(p),pu=pulseAt(p); vec3 L=lightAt(p); float lum=dot(L,vec3(.2,.5,.3));
  // The still's own mist and firs go on to the left, into the night.
  // Folded to and fro before it reaches her, so nobody stands there twice on a wide page.
  float d=p.x-x0-6.,fold=w*.40; vec2 b=vec2(x0+6.+(d<0.?fold-abs(mod(-d,2.*fold)-fold):d),min(p.y,low-2.)); vec3 c=stillAt(b,1.+3.5*smoothstep(x0+80.,x0-120.,p.x))*mix(vec3(.16,.26,.33),vec3(1.),smoothstep(x0-60.,x0+.44*w,p.x));
  c*=1.-smoothstep(low-90.,low,p.y); c+=L*.30*(.75+.5*noise(p*.011+3.)); c+=vec3(.02,.12,.13)*pu*.35; c+=vec3(.010,.060,.075)*uAll*(.4+noise(p*.009))*smoothstep(x0+.5*w,x0+.1*w,p.x);
  float solid=0.;
  for(int k=ZERO;k<2;k++){
    vec4 T=uTrunk[k]; float up=p.y-T.z,cx=T.x+up*(k==0?-.05:.04)+T.y*.16*sin(p.y*.0085+T.x),fl=exp(min(0.,up)/(T.y*1.1)),side=p.x-cx;
    float hw=T.y*(1.+.07*sin(p.y*.016+T.x))+T.y*(.85+.45*sin(side*.045+T.x))*fl+3.*(noise(vec2(p.y*.09,step(0.,side)*9.))-.5),s=side/hw;
    if(abs(s)<1.&&up<T.y*(.35+.4*noise(vec2(p.x*.03,T.x)))){
      vec2 u=vec2(asin(s)*hw*.95+T.x*3.+26.*noise(vec2(p.y*.008,T.x)),p.y); vec4 r1=relief(u*vec2(1.,.24),190.),r2=relief(u*vec2(1.,.42)+50.,74.),r3=relief(u*vec2(1.,.8)+90.,30.);
      float fis=noise(vec2(u.x*.085+2.5*noise(u*vec2(.02,.012)),u.y*.013)),deepC=smoothstep(.34,.62,fis+.16*r2.x),plate=smoothstep(.02,.42,r1.w)*(.35+.65*smoothstep(0.,.4,r2.w))*(.12+.88*deepC);
      vec3 n=normalize(vec3(s*1.25-r1.y*.75-r2.y*.45-r3.y*.2,-(r1.z*.35+r2.z*.35+r3.z*.2),sqrt(1.-s*s)+.22)); n=normalize(n+vec3((fis-noise(vec2(u.x*.085+.25+2.5*noise(u*vec2(.02,.012)),u.y*.013)))*3.2,0.,0.)); vec3 al=mix(vec3(.014,.012,.011),vec3(.17,.13,.10),plate)*(.7+.5*r2.x+.3*r3.x);
      float moss=smoothstep(.10,.55,noise(u*vec2(.022,.012)+7.)*.9+.35*r1.x-.30*s-.35+.55*fl),fuzz=noise(vec2(u.x*.30,u.y*.13))+.6*noise(u*vec2(.42,.30)+9.); al=mix(al,vec3(.030,.066,.028)*(.35+.75*fuzz),moss); n=normalize(n+vec3(0.,-.25,0.)*moss+(fuzz-.8)*.22*moss);
      vec2 g=vec2(dot(lightAt(p+vec2(14.,0.))-lightAt(p-vec2(14.,0.)),vec3(.5)),dot(lightAt(p+vec2(0.,14.))-lightAt(p-vec2(0.,14.)),vec3(.5)))/(lum+.02);
      float face=.55+.45*n.z+.9*dot(n.xy,clamp(g,-1.,1.)); vec3 k1=al*(vec3(.30,.42,.47)*(.10+.95*max(0.,dot(n,normalize(vec3(.82,-.35,.30)))))*T.w+L*max(0.,face)*3.6);
      // Light runs in the cracks of the bark, wakened by them.
      float vein=(1.-smoothstep(.0,.13,r1.w))*(1.-.7*moss)*smoothstep(.62,.40,fis); k1+=vec3(.05,.62,.70)*vein*(.035+lum*.75+pu*1.1+uAll*.8)*T.w; k1+=vec3(.10,.55,.30)*moss*pow(fuzz*.62,2.)*.22*(lum*.9+pu+.9*uAll); k1+=al*vec3(.35,1.2,1.5)*uAll*(.35+.65*max(0.,n.z))*T.w;
      float m=smoothstep(1.,1.-1.6/(hw*uPx),abs(s)); c=mix(c,k1,m); solid=max(solid,m);
    }
  }
  c*=mix(.34,1.,smoothstep(-8.,130.,room.x)); c*=1.-.5*smoothstep(18.,-4.,inkAt(p-vec2(-2.,5.)));
  float a=max(1.-smoothstep(uEnd.x,uEnd.y,p.x),solid)*mix(1.,smoothstep(8.,60.,room.y),1.-solid);
  // The title: pale metal from the ship that brought them, lit by what sits on it.
  vec4 lg=logoAt(p); float gx=inkAt(p+vec2(1.,0.))-ink,gy=inkAt(p+vec2(0.,1.))-ink,ed=smoothstep(-3.,-.3,ink); vec4 r=relief(p*1.2,110.);
  vec3 metal=vec3(.40,.52,.56)*(.86+.22*r.x)*(1.+ed*clamp(gx*.5-gy*.8,-1.,1.)*.5)+L/(1.+L*1.2)*1.0+vec3(.05,.3,.32)*pu; c=mix(c,metal,lg.a); a=max(a,lg.a);
  vec4 o=show(c,a); vec3 air=L*.30*(1.-a)*smoothstep(6.,60.,room.y); outColor=vec4(o.rgb+pow(max(air,0.),vec3(.75))*.8,o.a);
}`;

export const PLANT_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aU; layout(location=3) in float aFar;
uniform vec4 uArea; uniform float uT, uWind;
out vec3 vN; out vec4 vU; out vec2 vP; out float vFar;
void main(){
  vec3 p=aP; float t=aU.w<1.?aU.z:0.; p.x+=uWind*t*t*9.*sin(uT*1.7+aU.w*30.+p.x*.01); p.y+=uWind*t*t*4.*sin(uT*2.3+aU.w*50.);
  vec2 s=vec2(p.x,p.y*.985+p.z*.17); vN=aN;vU=aU;vP=s;vFar=aFar; vec2 c=(s-uArea.xy)/uArea.zw*2.-1.; gl_Position=vec4(c.x,-c.y,clamp(aFar*.8-.2-p.z/1500.,-.98,.98),1.);
}`;
export const PLANT_FRAG = `${LIT}
in vec3 vN; in vec4 vU; in vec2 vP; in float vFar;
void main(){
  vec2 p=pageAt(),room=roomAt(p); vec3 L=lightAt(p),n=normalize(vN),c; float lum=dot(L,vec3(.2,.5,.3)),pu=pulseAt(p); if(n.z<0.) n=-n;
  float mistL=max(0.,dot(n,normalize(vec3(.75,-.55,.2)))),wake=lum*1.0+pu*1.3+uAll*1.0;
  float a=vU.w<1.?smoothstep(.01,.17,vU.z):1.;
  if(vU.w<1.){
    // One leaflet: lobed edge, its middle rib, light that falls on it and light that comes through.
    float u=abs(vU.x),v=vU.y,seed=vU.w,lobe=abs(sin(v*18.85)),leaf=v<0.?1.:(1.-v*v)*(.66+.34*lobe)*min(1.,v*7.+.45),e=leaf-u,w=fwidth(e)*.8+vFar*.55; if(v>=0.) a*=smoothstep(-w*.4,w,e);
    vec3 al=mix(vec3(.014,.046,.030),vec3(.060,.115,.038),clamp(.25+.6*fract(seed*7.)+.35*vU.z-.2,0.,1.))*(v<0.?.55:mix(.62,1.,lobe)*(1.-.35*smoothstep(.20,.0,u)));
    float deep_=.10+.90*smoothstep(.05,.85,vU.z),through=max(0.,.55-.45*n.z);
    c=al*(vec3(.30,.42,.46)*(.12+1.3*mistL)+L*(1.7+3.4*max(0.,n.z)))*deep_; c+=al*vec3(.8,1.5,.55)*(L*3.2*through+vec3(.16,.22,.20)*through)*deep_*(v<0.?0.:.4+.6*v);
    c+=vec3(.10,.16,.18)*(lum*1.4+.05)*pow(max(0.,dot(n,normalize(vec3(.35,-.55,.75)))),14.)*deep_;
    c+=mix(vec3(.03,.50,.50),vec3(.12,.30,.85),step(.6,seed))*(v<0.?.5:smoothstep(.22,.05,u)*(1.-v))*wake*.30*deep_; c+=al*vec3(.35,1.5,1.7)*uAll*deep_*(.25+.75*max(0.,dot(n,normalize(vec3(-.4,-.6,.6)))));
  } else {
    float q=vU.y; vec4 r=relief(vP*2.,60.);
    if(vU.x>0.){float gill=.5+.5*sin(vU.z*60.); c=vec3(.06,.62,.55)*(.5+.5*gill)*(.30+wake*1.1)*(.45+.55*q);}
    else {vec3 al=mix(vec3(.17,.10,.055),vec3(.34,.27,.19),smoothstep(.75,.98,q))*(.7+.3*sin(q*26.))*(.8+.4*r.x); c=al*(vec3(.30,.42,.46)*(.15+.9*mistL)+L*(3.5+3.*n.z)); c+=vec3(.05,.5,.45)*smoothstep(.90,1.,q)*(.22+wake);}
  }
  c=mix(c,vec3(.009,.018,.021)+L*.12,min(1.,vFar*2.1)); c*=mix(.30,1.,smoothstep(-10.,120.,room.x));
  outColor=show(c,a*(1.-.35*vFar)*smoothstep(8.,40.,room.y)*(vU.w<1.?1.:smoothstep(.02,.34,vU.y)));
}`;

/** A butterfly: two wings that turn on its body. Place, size, heading; how open, light, lean on the bark, seed. */
export const FLY_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aHow;
uniform vec4 uArea; out vec2 vQ; out vec3 vN; flat out vec4 vHow; flat out float vR; flat out float vSide;
void main(){
  int i=gl_VertexID%6; float side=gl_VertexID<6?-1.:1.; vec2 k=vec2((i==1||i==4||i==5)?1.:0.,(i==2||i==3||i==5)?1.:-1.);
  float o=aHow.x,c=cos(o),s=sin(o); vec3 p=vec3(side*k.x*c,k.y,k.x*s),n=vec3(-side*s,0.,c);
  float cx=cos(.5),sx=sin(.5); p=vec3(p.x,p.y*cx+p.z*sx,p.z*cx-p.y*sx); n=vec3(n.x,n.y*cx+n.z*sx,n.z*cx-n.y*sx);
  float l=aHow.z,cl=cos(l),sl=sin(l); p=vec3(p.x*cl+p.z*sl,p.y,p.z*cl-p.x*sl); n=vec3(n.x*cl+n.z*sl,n.y,n.z*cl-n.x*sl);
  float a=aAt.w,ca=cos(a),sa=sin(a); vec2 q=vec2(p.x*ca+p.y*sa,p.x*sa-p.y*ca)*(1.+p.z*.12)*aAt.z;
  vQ=k; vN=n; vHow=aHow; vR=aAt.z; vSide=side; vec2 e=(aAt.xy+q-uArea.xy)/uArea.zw*2.-1.; gl_Position=vec4(e.x,-e.y,0.,1.);
}`;
export const FLY_FRAG = `${LIT}
in vec2 vQ; in vec3 vN; flat in vec4 vHow; flat in float vR; flat in float vSide;
float both(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return max(a,b)+h*h*k*.25;}
void main(){
  vec2 q=vQ,page=pageAt(),room=roomAt(page); float big=smoothstep(9.,17.,vR*uPx),r=length(q),an=atan(q.y,q.x+.05),pw=(fwidth(q.x)+fwidth(q.y))*.6;
  // Front wing: straight leading edge, a pointed tip, a slightly hollow margin; hind wing round and scalloped.
  float m=dot(q,vec2(.984,.179))-.86+.05*max(0.,1.-pow((q.y-.22)/.26,2.)),fore=both(both(m,dot(q,vec2(-.37,.93))-.20,.13),dot(q,vec2(.219,-.976))-.02,.10),hind=(length((q-vec2(.34,-.35))/vec2(.40,.45))-1.)*.42+.016*sin(an*23.)*big;
  float a1=smoothstep(pw*.6,-pw,fore),a2=smoothstep(pw*.6,-pw,hind),body=smoothstep(.085+pw,.085-pw*.3,q.x*(1.+.8*abs(q.y)))*smoothstep(.44,.34,abs(q.y+.02)),a=max(max(a1,a2),body); if(a<.02) discard;
  float in_=a1>.5?-fore:-hind,up=vN.z,sheen=pow(abs(up),2.2),l=vHow.y; vec3 L=lightAt(page),lit=vec3(l)+L*.9;
  vec3 c=mix(vec3(.006,.045,.42),vec3(.05,.50,.98),smoothstep(.12,.66,r+.10*sin(an*3.+vHow.w*6.)))*(.22+1.05*sheen);
  float vein=smoothstep(.085+pw,.02,abs(sin(an*6.5+.35))*r)*smoothstep(.22,.4,r)*big,rim=smoothstep(.20,.06,in_+.03*sin(an*15.)*big)*smoothstep(.20,.48,r);
  c=mix(c,c*.25,vein*.7); c=mix(c,vec3(.004,.008,.020)+c*.04,rim*.95); c*=mix(.35,1.,a1>.5?1.:smoothstep(0.,.13,fore));
  c+=vec3(.55,.78,.95)*smoothstep(.034,.016,abs(in_-.075))*smoothstep(.3,.9,sin(an*19.))*big*rim*.5;
  // Below they are brown, with rings like eyes: hardly any light.
  if(up<0.){float ring=length(q-vec2(.42,-.40)),r2=length(q-vec2(.50,.22)); vec3 b=mix(vec3(.17,.115,.070),vec3(.075,.050,.034),.5+.5*sin(r*21.+q.y*3.)); b=mix(b,vec3(.012,.010,.012),smoothstep(.13,.11,ring)+smoothstep(.09,.07,r2)); b=mix(b,vec3(.45,.36,.16),smoothstep(.03,.01,abs(ring-.125))+smoothstep(.03,.01,abs(r2-.085))); c=mix(b,b*.3,rim*.6)*(.35+.65*abs(up))+vec3(.01,.05,.10)*l; lit=vec3(.10+.25*l)+L*1.7;}
  c=mix(c*lit*1.25,vec3(.008,.010,.016)+L*.07,body);
  outColor=show(c,a*smoothstep(5.,26.,room.y)*mix(.55,1.,smoothstep(-2.,26.,room.x)));
}`;
