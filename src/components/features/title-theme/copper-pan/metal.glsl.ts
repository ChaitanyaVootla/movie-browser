/** Copper, tin, iron and brass: the pan, its handle and the ring it stands on, with the oil in it. */
import { EVENING, HEAD, MANY, NOISE, SHADE, SHOW } from "./glsl";

export const METAL_FRAGMENT = `${HEAD}
in vec3 vAt;in vec3 vOut;in vec2 vOwn;in vec3 vLocal;in vec3 vTx;in vec3 vTy;flat in float vStuff;flat in vec2 vTile;
uniform vec4 uBlaze;uniform float uTime,uHeat,uGas;
out vec4 o;${NOISE}${SHOW}${EVENING}${SHADE}
#define S smoothstep
/** Marks of the hammer: how each lies tilted and hollow, and how near its edge we are. */
vec3 beaten(vec2 p,float wrap){
  vec2 own=vec2(0.);
  vec2 i=floor(p),f=fract(p),best=vec2(0.);float a=9.,b=9.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 g=vec2(x,y),k=i+g;k.x=mod(k.x,wrap);
    vec2 d=g+.5+(hash2(k)-.5)*.62-f;float l=dot(d,d);
    if(l<a){b=a;a=l;best=d;own=hash2(k+31.)-.5;}else b=min(b,l);
  }
  float e=sqrt(b)-sqrt(a);return vec3((own*.42+best*.34)*S(-.05,.22,e),e);
}
void main(){
  vec3 V=normalize(EYE-vAt);
  mat3 M=mat3(vTx,vTy,cross(vTx,vTy));
  vec3 n=normalize(vOut);
  if(dot(n,V)<-.15)n=-n;
  vec3 plain=n;
  float turn=atan(vLocal.z,vLocal.x),rho=length(vLocal.xz),y=vLocal.y;
  vec3 tx=M*vec3(-sin(turn),0.,cos(turn));
  float cloud=fbm(vec2(turn*3.,y*9.)+4.),fine=noise(vec2(turn*70.,y*70.));
  vec3 tint,dull=vec3(0.);float rough,open=1.,shine=1.;vec3 extra=vec3(0.);
  int k=int(vStuff+.5);
  bool oily=false;
  if(k==0){
    // Beaten by hand, dark with a hundred years of fire from below.
    float rim=step(1.5,vOwn.y);
    vec3 b=beaten(vec2(turn*66./6.2832+.25*noise(vec2(turn*11.,y*9.)),y*10.5+3.),66.);
    n=normalize(n-(tx*b.x+vTy*b.y)*.62*(1.-rim)+(tx*(noise(vec2(turn*9.,y*8.))-.5)+vTy*(noise(vec2(turn*7.,y*9.)+40.)-.5))*.14*(1.-rim));
    float soot=(1.-rim)*S(.2,-.05,y+.22*(cloud-.5));
    tint=mix(vec3(1.,.50,.29),vec3(.99,.62,.42),rim);
    tint*=mix(1.,.8+.3*fine,.6);
    tint=mix(tint,vec3(.40,.15,.12),S(.1,.6,soot)*.75);
    tint=mix(tint,vec3(.055,.034,.032),S(.45,1.,soot));
    tint*=mix(1.,.8,S(.12,.0,b.z)*(1.-rim)*(.3+.7*fine));
    rough=mix(.11,.46,S(.1,.9,soot))+.12*cloud*(1.-rim);
    dull=vec3(.10,.034,.016)*(1.-.6*soot);
  }else if(k==1){
    tint=vec3(.60,.56,.52);rough=.27;
    vec2 at=vLocal.xz;
    float rings=noise(vec2(rho*170.,turn*2.))-.5,scratch=noise(vec2(dot(at,vec2(.8,.6))*150.,dot(at,vec2(-.6,.8))*7.))-.5;
    n=normalize(n+M*vec3(at/(rho+.01),0.).xzy*rings*.1+tx*scratch*.05);
    float worn=S(.52,.68,fbm(at*4.+2.)+.1*rings);
    tint=mix(tint,vec3(.80,.42,.27),worn*.65);
    float fond=S(.42,.75,fbm(at*6.+9.)*.75+.42*exp(-pow((rho-.86)/.07,2.))+.12*S(.5,.9,rho));
    dull=mix(vec3(.05,.035,.025),vec3(.10,.038,.012),fond);
    tint*=1.-.72*fond;rough+=.2*fond;
    open=mix(.3,1.,S(.0,.36,y))*1.;
    if(y<.05){
      // Oil: a thin golden pool that shivers when it is hot, small bubbles where something wet lies in it.
      oily=true;
      float pool=S(.40,.5,fbm(at*2.1+5.)+.18*S(.86,.3,rho));
      vec2 wv=vec2(noise(at*9.+uTime*.9),noise(at*9.+31.-uTime*.8))-.5;
      vec3 up=normalize(M*vec3(0,1,0)+(vTx*wv.x+M[2]*wv.y)*(.05+.16*uHeat));
      n=normalize(mix(n,up,pool*.92));
      rough=mix(rough,.045,pool);
      tint=mix(tint,vec3(.10,.075,.04),pool*.75);
      dull=mix(dull,vec3(.20,.105,.022),pool*.8);
      float near=9.;
      for(int i=0;i<${MANY};i++){
        vec3 d=uDisc[i].xyz-vAt;
        if(d.y<.2)near=min(near,abs(length(d-uAxis[i].xyz*dot(d,uAxis[i].xyz))-uDisc[i].w*.99)+abs(d.y)*.25);
      }
      float froth=S(.075,.0,near)*(.42+.58*uHeat);
      for(int j=0;j<2;j++){
        float z=j==0?30.:52.;vec2 g=at*z+float(j)*17.,id=floor(g);vec2 w=hash2(id);
        float t=fract(uTime*(.35+.9*w.x)+w.y),big=(.18+.27*w.x)*S(0.,.35,t)*S(1.,.93,t);
        vec2 d=(fract(g)-.5-(w-.5)*.4)/max(big,.02);float l=length(d);
        float on=step(w.y*.9+.07,froth)*S(1.,.86,l);
        if(on>0.){
          vec3 ball=normalize(M*vec3(d.x,1.15-l*.6,d.y));
          n=normalize(mix(n,ball,on));rough=mix(rough,.06,on);
          dull=mix(dull,vec3(.34,.19,.055),on*.55);extra+=vec3(.42,.26,.11)*S(.62,.95,l)*S(1.,.93,l)*on;
        }
      }
    }
  }else if(k==3){tint=vec3(.86,.44,.28)*(.75+.4*fine);rough=.26;dull=vec3(.03,.012,.008);}
  else if(k==5){tint=vec3(.85,.56,.19)*(.7+.4*cloud);rough=.24;dull=vec3(.05,.03,.008);}
  else{
    // Iron: forged for the handle, cast for the ring.
    float pit=fbm(vLocal.xz*19.+vLocal.y*13.),grain=noise(vLocal.xz*75.+vLocal.y*60.);
    n=normalize(n+(vTx*(pit-.5)+vTy*(grain-.5))*(k==2?.22:.3));
    tint=k==2?mix(vec3(.21,.19,.18),vec3(.36,.33,.31),S(.45,.7,pit)):vec3(.085,.08,.082);
    rough=k==2?.3+.18*pit:.42;
    dull=mix(vec3(.018,.016,.016),vec3(.085,.034,.015),S(.55,.8,pit)*.55);
  }
  float s=lit(vAt,plain,3.4);
  float ao=(k==1||k==2||k==4)?covered(vAt,plain,-1):1.;
  vec3 key=LAMPLIGHT*3.1;
  vec3 R=reflect(-V,n),H=normalize(V+LAMP);
  float nv=max(0.,dot(n,V)),f=pow(1.-nv,5.);
  vec3 F=tint+(1.-tint)*f*(1.-rough);
  // Inside, what looks low sees the other wall.
  float free=k==1?S(-.05,.42,R.y+(y-.1)):1.;
  vec3 seen=mix(vec3(.19,.14,.115)*(.55+1.1*s),evening(R,rough),free);
  float a=max(.05,rough*.8);
  vec3 col=F*(seen*(.25+.75*ao)+key*s*ggx(max(0.,dot(n,H)),a)*.24);
  col+=dull*(around(n)*(.3+.7*ao)*open+key*s*max(0.,dot(n,LAMP)));
  if(oily)col+=extra*(.25+.9*s)*ao;
  if(k==1)col*=mix(.62,1.,ao);
  // The gas, from below.
  vec2 jet=vec2(length(vAt.xz)-.74,vAt.y-.36);vec3 from=normalize(vec3(-vAt.xz/(length(vAt.xz)+.01)*jet.x,-jet.y).xzy);
  float under=1.6*exp(-length(jet)*5.5)*(.25+.75*max(0.,dot(plain,from)));
  col+=uGas*vec3(.045,.13,.55)*(F*.9+dull*3.+.015)*under*(k==1?0.:1.);
  vec3 b=uBlaze.xyz-vAt;float b2=dot(b,b);
  col+=uBlaze.w*vec3(1.25,.62,.26)*(F*.8+dull)*(.3+max(0.,dot(n,b)/sqrt(b2)))/(.5+b2);
  o=vec4(show(col),1.);
}`;
