/** Gold: the ground of the still, single coins that take their colour from it, a tail below, the letters. */
import { FRAG, VERT } from "../ring-mail/gl";
import { BEGIN, GOLD, GROUND } from "./ground.glsl";

const LIGHT = `
const vec3 KEY=vec3(.24,-.925,.295);
float litBy(vec3 n){float s=max(0.,dot(n,normalize(KEY+vec3(0.,0.,1.))));return .3+.7*pow(max(0.,dot(n,KEY)),1.4)+1.1*pow(s,16.);}
/** Behind is far: the tail hides what lies behind it, what lies before it hides the tail. */
float deepAt(float y){return .9-1.7*clamp(y/uSize.y,-.03,1.05);}`;

export const COIN_VERT = `${VERT}
uniform int uZero;
layout(location=0) in vec4 aRest; layout(location=1) in vec4 aTurn; layout(location=2) in vec4 aOff;
uniform sampler2D uStill,uCut,uRoom,uRelief;
uniform float uFree; // 1: in the air, before everything
${BEGIN}
${GOLD}
${GROUND}
${LIGHT}
out vec2 vQ; flat out vec3 vN; flat out vec3 vFace; flat out vec3 vSide; flat out vec4 vIs;
float inkAt(vec2 p){vec2 u=((p-uInk.xy)/uInk.z+uCutAt.x)/uCutAt.yz;return textureLod(uCut,u,0.).r*uInk.z+length(p-clamp(p,uInk.xy-uCutAt.x*uInk.z,uInk.xy+uInk.zw+uCutAt.x*uInk.z));}
void main(){
  vec2 p=aRest.xy+aOff.xy;float r=aRest.z,top=aRest.w,seed=aTurn.z;
  vec3 n0=vec3(aTurn.xy,sqrt(max(.02,1.-dot(aTurn.xy,aTurn.xy)))),n=n0;
  float roll=aOff.z,stir=min(1.,roll*.8);
  n.xy+=.62*min(1.,roll)*vec2(sin(roll*2.1+seed*40.),cos(roll*1.7+seed*23.));
  p+=lift(p,top*.55+seed*.45,n);
  n=normalize(n);n.z=max(n.z,.2);n=normalize(n);
  float texts=textureLod(uRoom,p/uSize,0.).r,dim=dimAt(p,texts,inkAt(p-vec2(3.,7.)));
  // What rolls glitters, also where it is dark.
  dim=mix(dim,1.,stir*.4*smoothstep(24.,90.,texts));
  float lod=max(0.,log2(float(textureSize(uStill,0).x)/uStillAt.z/nearOf(aRest.xy)*r*.26));
  vec2 way=vec2(cos(seed*39.),sin(seed*39.)*.6)*r*1.25;
  vec3 a=goldAt(aRest.xy+way*.5,lod),b=goldAt(aRest.xy-way,lod);
  vec3 lum=vec3(.3,.6,.1);
  vec3 own=dot(a,lum)>dot(b,lum)||fract(seed*31.)<.25?a:b;
  // Farther from the picture more of them are of yellow gold.
  vec2 at=farOf(aRest.xy);float far=uPhone>.5?smoothstep(.75,1.05,at.y):smoothstep(.12,-.08,at.x),pale=fract(seed*17.7);
  own=mix(own,dot(own,lum)*mix(vec3(1.5,.92,.13),vec3(1.32,.97,.5),pale*pale),mix(.12,.78,far));
  float l=litBy(n)/litBy(n0);
  float dug=dugAt(aRest.xy+aOff.xy);
  vFace=own*(.5+1.35*fract(seed*53.)*fract(seed*53.)+.5*dot(own,lum))*1.15*dim*clamp(l,.3,3.4)*mix(.4,1.,top)+vec3(1.,.8,.42)*pow(max(0.,dot(n,normalize(KEY+vec3(0.,0.,1.)))),60.)*stir*1.1*dim;
  vFace*=1.-.6*dug*(1.-stir);
  vec3 gold=mix(vec3(.5,.22,.018),vec3(1.05,.62,.15),fract(seed*7.3));
  vFace=mix(vFace,gold*(litBy(n)*.95+.05),uFree);
  vSide=vFace*.42+gold*.02*dim;
  vN=n;vIs=vec4(r,seed,uFree,aOff.w);
  vec2 q=(vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.)*(r*1.3+4.);vQ=q;
  vec2 c=(p+q-uArea.xy)/uArea.zw*2.-1.;gl_Position=vec4(c.x,-c.y,deepAt(aRest.y+aOff.y),1.);
}`;

export const COIN_FRAG = `${FRAG}
in vec2 vQ; flat in vec3 vN; flat in vec3 vFace; flat in vec3 vSide; flat in vec4 vIs;
float across(vec2 a,vec2 b){return dot(a,b)+dot(vN.xy,a)*dot(vN.xy,b)/(vN.z*vN.z);}
void main(){
  float r=vIs.x,seed=vIs.y,big=smoothstep(7.,15.,r);
  // The very near ones are out of focus.
  float soft=.5+smoothstep(15.,26.,r)*3.5;
  vec2 s=-vN.xy*r*.17,q=vQ+s*.5;
  float face=sqrt(across(q,q))/r;
  float t=clamp(across(s,q)/max(1e-4,across(s,s)),0.,1.);
  float d=sqrt(across(q-s*t,q-s*t))/r,aa=fwidth(d)*(.4+soft);
  float cover=smoothstep(1.+aa,1.-aa,d);
  vec2 w=q-s*t-vec2(.5,1.6);
  float sh=.72*smoothstep(1.42,.9,sqrt(across(w,w))/r);
  float al=cover+(1.-cover)*sh;if(al<.01)discard;
  float on=smoothstep(1.+aa,1.-aa,face);
  vec3 P=vec3(q,-dot(vN.xy,q)/vN.z)/r,e=normalize(vec3(vN.z,0.,-vN.x)),g=cross(vN,e);
  float an=atan(dot(P,g),dot(P,e))+seed*6.2832;
  float up=dot(q/max(length(q),1e-3),vec2(.3,-.95));
  // A raised rim, and near to us our own mark: a seven-rayed star or two rings.
  float edge=smoothstep(.86,.98,face)-smoothstep(.64,.74,face)*(1.-smoothstep(.76,.84,face));
  float star=fract(seed*5.)<.55?face-(.36+.13*cos(an*7.)):abs(face-.36)-.1;
  float cut=smoothstep(.09,.0,abs(star))*big;
  vec3 c=vFace*(1.+.16*dot(q,vec2(.3,-.9))/r+edge*up*mix(.22,.7,big)-cut*.34+smoothstep(.02,-.05,star)*.12*big);
  c=mix(vSide*(.8+.4*step(.5,fract(an*7.))*(1.-smoothstep(13.,17.,r))),c,on);
  outColor=show(c*cover/al,al*vIs.w);
}`;

/** The ground: the still itself, going on under the title. */
export const BELOW_VERT = `${VERT}
out vec2 vP;
void main(){vec2 u=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));vP=uArea.xy+u*uArea.zw;gl_Position=vec4(u.x*2.-1.,1.-u.y*2.,.999,1.);}`;
export const BELOW_FRAG = `${FRAG}
${BEGIN}
${GOLD}
${GROUND}
uniform vec4 uEnd; // the page's dark and how high it reaches up
uniform float uLast; // 1: only the fade into the page, over everything
in vec2 vP;
void main(){
  float foot=smoothstep(uEnd.w,0.,uSize.y-vP.y);
  float a=uPhone>.5?smoothstep(uBegin-20.,uBegin+40.,vP.y):1.-smoothstep(uEdge+110.,uEdge+290.,vP.x);
  if(uLast>.5){outColor=vec4(uEnd.rgb,1.)*foot*a;return;}
  vec3 n=vec3(0.,0.,1.);
  vec2 p=vP-lift(vP,.3,n);
  float dug=dugAt(vP);
  vec3 c=goldAt(p,0.)*dimAt(vP,roomAt(vP).x,inkAt(vP-vec2(3.,7.)));
  // Lifted ground turns to the light or away from it; a hollow is dark and warm.
  c*=clamp(1.-n.y*1.5,.45,1.7);
  c=c*(1.-.88*dug)+vec3(.5,.13,.012)*dug*dug*.22*(.4+.6*relief(p,70.).x);
  outColor=show(c,a);
}`;

/** The tail: a long scaled back that comes up through the coins, with thorns along its crest. */
export const TAIL_STEPS = 90;
export const TAIL_VERT = `${VERT}
uniform int uZero;
uniform sampler2D uRelief,uRoom;
${BEGIN}
${GROUND}
${LIGHT}
uniform float uSlide; // how far it has moved along
out vec3 vS; out vec2 vP;
void main(){
  float x=mix(uArea.x,uPath.w,float(gl_VertexID>>1)/${TAIL_STEPS}.),o=outAt(x);
  float r=uTail.w*(.5+.5*smoothstep(0.,uPath.w,x)),mid=pathAt(x)+r*(1.45-2.25*o);
  float v=gl_VertexID%2==0?-2.1:1.;
  vS=vec3(x-uSlide,v,r);vP=vec2(x,mid+v*r);
  vec2 c=(vP-uArea.xy)/uArea.zw*2.-1.;gl_Position=vec4(c.x,-c.y,deepAt(pathAt(x)),1.);
}`;
export const TAIL_FRAG = `${FRAG}
${BEGIN}
${GROUND}
in vec3 vS; in vec2 vP;
uniform float uHeat;
void main(){
  float R=vS.z,v=vS.y,s=vS.x/R;
  float under=vP.y-pathAt(vP.x)-R*.2-relief(vP,40.).x*7.;
  if(under>4.)discard;
  // The thorns of the crest: they lean back, each is a ridge with a bright and a dark side.
  float pitch=.92,k=floor(s/pitch),h=hash(vec2(k,3.));
  float f=(s/pitch-k-.5)*pitch,tall=(.55+.42*h)*1.05,y=(-.8-v)/tall; // 0 at its foot, 1 at its tip
  float bend=f+.34*y*y*tall,wide=.34*pow(max(0.,1.-y),.8);
  float px=fwidth(v)+1e-4;
  float thorn=smoothstep(px,-px,abs(bend)-wide)*step(0.,y)*step(y,1.);
  float body=smoothstep(1.+px,1.-px,abs(v));
  if(thorn+body<.01)discard;
  // Scales: rows that lie over each other, away from the head.
  s+=.11*(noise(vec2(s*1.7,v*2.))-.5);float a=asin(clamp(v,-1.,1.))+.13*(noise(vec2(s*1.3,v*1.6)+7.)-.5),size=.4;
  vec2 g=vec2(s/(size*.72),a/size+.5);
  float col=floor(g.x);
  vec2 q=vec2(g.x-col,fract(g.y+.5*mod(col,2.))-.5);vec2 id=vec2(col,floor(g.y+.5*mod(col,2.)));
  float d=length(vec2(q.x*.92,q.y*1.25));
  if(d>.74){col+=1.;q.x-=1.;float m=g.y+.5*mod(col,2.);q.y=fract(m)-.5;id=vec2(col,floor(m));d=length(vec2(q.x*.92,q.y*1.25));}
  float rnd=hash(id),gap=smoothstep(.52,.76,d);
  vec4 skin=relief(vec2(vS.x,a*R),46.);
  float nz=sqrt(max(.03,1.-min(1.,v*v)));
  vec3 n=vec3(0.,v,nz);
  n.xy+=vec2(q.x*.95+.1,q.y*1.15)*.75+skin.yz*2.2+(rnd-.5)*.22;
  // A keel along each scale.
  n.y+=sign(q.y)*smoothstep(.2,.0,abs(q.y))*.22;
  n=normalize(n);
  vec3 K=normalize(vec3(.3,-.86,.42));
  float diff=max(0.,dot(n,K)),sp=pow(max(0.,dot(n,normalize(K+vec3(0.,0.,1.)))),22.);
  vec3 hide=mix(vec3(.07,.026,.014),vec3(.17,.066,.038),rnd)*(.75+.5*skin.x+.25);
  vec3 c=hide*(.07+1.5*diff*diff)+vec3(.62,.46,.36)*sp*.34*(.6+.6*rnd)+vec3(.5,.4,.34)*pow(1.-nz,3.)*smoothstep(.2,-.9,v)*.35;
  // Gold light from the coins below.
  c+=hide*vec3(2.2,1.3,.4)*smoothstep(-.2,.8,v)*.16;
  c*=.74*(1.-.86*gap);
  // The fire inside shows between the scales.
  float fire=uHeat*pow(gap,2.)*smoothstep(-.1,.75,relief(vec2(vS.x,a*R*.8),210.).x+.35*sin(s*1.1)+.25*v);
  c+=mix(vec3(1.,.13,.006),vec3(1.,.42,.05),fire)*fire*1.2;
  float t=thorn*(1.-step(-.86,v)*.0);
  float side=smoothstep(-.05,.05,-bend/max(wide,.02));
  vec3 horn=mix(vec3(.05,.022,.014),vec3(.36,.19,.12),side*(.45+.55*max(0.,y)))*(.55+.5*relief(vec2(vS.x*2.2,v*R*.7),60.).x+.35);
  horn+=vec3(.55,.42,.33)*pow(max(0.,1.-abs(bend/max(wide,.02)+.25)*3.),2.)*.3;
  horn*=.8*mix(.35,1.,smoothstep(0.,.35,y));
  c=mix(c,horn,t*smoothstep(-.74,-.86,v));
  c*=mix(1.,.3,smoothstep(-R*.7,2.,under));
  outColor=show(c*mix(.7,1.,smoothstep(0.,60.,vP.x)),max(body,thorn)*smoothstep(4.,-1.,under));
}`;

export const LETTER_VERT = `${VERT}
uniform float uLift;
out vec2 vP;
void main(){vec2 u=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vP=uInk.xy-60.+u*(uInk.zw+120.);vec2 c=(vP+vec2(0.,uLift)-uArea.xy)/uArea.zw*2.-1.;gl_Position=vec4(c.x,-c.y,0.,1.);}`;
export const LETTER_FRAG = `${FRAG}
in vec2 vP;
void main(){
  vec4 logo=logoAt(vP);
  float w=max(1.,uInk.z*.003);
  vec2 cut=vec2(inkAt(vP+vec2(w,0.))-inkAt(vP-vec2(w,0.)),inkAt(vP+vec2(0.,w))-inkAt(vP-vec2(0.,w)))/(2.*w);
  float rim=1.-smoothstep(0.,uInk.z*.006,-inkAt(vP));
  vec3 c=logo.rgb/max(logo.a,1e-3);
  vec3 n=normalize(vec3(cut*rim*1.1+relief(vP,120.).yz*1.5,.8));
  c=c*(.8+.5*max(0.,dot(n,vec3(.2,-.78,.6))))+vec3(1.,.8,.45)*pow(max(0.,dot(n,normalize(vec3(.2,-.78,1.6)))),30.)*rim*.35;
  float dark=.66*smoothstep(mix(20.,11.,uPhone),-3.,inkAt(vP-vec2(3.,7.)));
  float al=logo.a+(1.-logo.a)*dark;
  outColor=show(c*logo.a/max(al,1e-3),al);
}`;
