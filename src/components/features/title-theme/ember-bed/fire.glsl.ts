/** The bed of coals and the sticks: relief from the baked pictures, light from the sky, the flames and from inside. */
import { HEAD, HOLLOW_GLSL, RECT_VERT } from "./common.glsl";
import { SKIN } from "./relief";

const COALS_FRAG = `${HEAD}
uniform sampler2D uCoals;
uniform vec4 uRect;
uniform vec4 uHeat;    // how hot, how much light the flames give, one coal's place across, how hot that one is
uniform vec2 uDraught; // how far the air has crept over them
in vec2 vAt;
out vec4 o;
${HOLLOW_GLSL}
void main(){
  vec2 u=(vAt-uRect.xy)/uRect.zw;
  vec4 c=texture(uCoals,u);
  float on=smoothstep(.16,.34,c.a),ash=clamp((c.a-.35)/.65,0.,1.);
  vec3 n=vec3(c.rg*2.-1.,0.);n.z=sqrt(max(.05,1.-dot(n.xy,n.xy)));
  vec2 g=(vAt-uFire.xy)/uView.w;
  // Air creeps over the bed: where it passes the coals wake, then sink back under their ash.
  float a=texture(uNoise,g/vec2(210.,120.)-vec2(uDraught.x,uTime*.013)).r,b=texture(uNoise,g/vec2(120.,70.)+vec2(uTime*.021-uDraught.x*.6,.4)).g;
  float wake=smoothstep(.30,.86,a*.62+b*.5);
  float mid=1.-smoothstep(.35,1.05,length(g/vec2(62.,20.)));
  float heat=uHeat.x*(.62+.46*mid)*(.45+.95*wake);
  vec2 d=(g-vec2(uHeat.z,2.))/vec2(12.,7.);
  heat=max(heat,uHeat.w*exp(-dot(d,d)));
  // Mostly from their broken sides and in patches where the ash has fallen off, not along every edge.
  float bare=smoothstep(.42,.74,texture(uNoise,g/vec2(120.,84.)+.3).b+.22*(c.b-.3));
  float inside=heat*(c.b*.50+.66*bare*(1.-.45*ash));
  vec3 face=mix(vec3(.018,.017,.018),vec3(.27,.26,.27),ash);
  float sky=max(0.,dot(n,normalize(vec3(.5,-.62,.5)))),lit=max(0.,dot(n,vec3(-.1,-.5,.86)));
  vec3 col=face*(vec3(.10,.15,.22)*(.25+sky)+vec3(1.,.42,.13)*uHeat.y*lit*(.35+.65*mid)*.42);
  col+=glow(inside)+face*vec3(1.,.2,.03)*heat*.35;
  col=pow(1.-exp(-col*1.3),vec3(1./2.2));
  // Between the lumps one looks into the heat.
  vec3 deep=pow(glow(heat*.62)*.8,vec3(1./2.2));
  float pit=(1.-on)*(1.-smoothstep(.50,.78,hollow(vAt)))*.95;
  float show=1.-lip(vAt);
  o=vec4((col*on+deep*pit)*show,max(on,pit)*show);
}`;

const STICK_VERT = `${HEAD}
layout(location=0) in vec4 aPlace;  // middle, angle, half its length
layout(location=1) in vec4 aBody;   // half its thickness, which skin, how far burnt from the left end and from the right
layout(location=2) in vec4 aState;  // seed, snow on it, how hot its edge is, how much of it is left
out vec2 vUv;out vec2 vAt;
flat out vec4 vBody;flat out vec4 vState;flat out vec2 vAcross;flat out float vHalf;
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  float grow=1.+2./aBody.x;vec2 along=vec2(cos(aPlace.z),sin(aPlace.z)),over=vec2(-along.y,along.x);
  vec2 p=aPlace.xy+along*c.x*(aPlace.w+2.)+over*c.y*aBody.x*grow;
  vUv=vec2(c.x*(aPlace.w+2.)/aPlace.w,c.y*grow);vAt=p;vBody=aBody;vState=aState;vAcross=over;vHalf=aPlace.w;
  gl_Position=vec4(p.x/uView.x*2.-1.,1.-p.y/uView.y*2.,0.,1.);
}`;

const STICK_FRAG = `${HEAD}
uniform sampler2D uSkin;
uniform vec4 uFlames;  // light of the flames, the coals, the sky, how deep the hollow hides
in vec2 vUv;in vec2 vAt;
flat in vec4 vBody;flat in vec4 vState;flat in vec2 vAcross;flat in float vHalf;
out vec4 o;
${HOLLOW_GLSL}
void main(){
  float u=vUv.x*.5+.5,px=vHalf*2.,seed=vState.x;
  vec4 w=texture(uNoise,vec2(u*px/uView.w/130.+seed,seed*3.7));
  float bend=(w.r-.5)*.55,thick=(.74+.42*texture(uNoise,vec2(u*px/uView.w/210.+seed*5.,.7)).g)*mix(1.,.62,smoothstep(.55,1.,abs(vUv.x))*fract(seed*7.));
  float v=(vUv.y-bend)/thick;
  // The char's edge, eaten unevenly.
  float eat=((texture(uNoise,vec2(u*px/uView.w/210.+seed,v*.03+seed*3.)).r-.5)*13.+(texture(uNoise,vec2(u*.03+seed,v*.10+seed)).b-.5)*4.)*uView.w;
  float a=vBody.z*px-u*px+eat,b=vBody.w*px-(1.-u)*px+eat;
  float char_=smoothstep(-1.5,2.,max(a,b));
  float end=(abs(vUv.x)-1.)*vHalf+(w.b-.5)*5.+v*v*2.4*uView.w;
  float soft=1./uView.z;
  float on=(1.-smoothstep(1.-soft*1.2/(vBody.x*thick),1.,abs(v)))*(1.-smoothstep(-soft,soft,end))*vState.w;
  if(on<.01){o=vec4(0.);return;}
  float row=mod(vBody.y+(char_>.5?0.:4.),${SKIN.rows}.);if(char_<=.5)row=4.+mod(vBody.y,2.);
  vec2 s=vec2(u*px/uView.w/118.+seed,(row+.5+clamp(v*.5,-.47,.47))/${SKIN.rows}.);
  vec4 t=texture(uSkin,s);
  vec3 n=normalize(vec3(vAcross*v*1.05+(t.rg-.5)*vec2(1.1,1.1),sqrt(max(.03,1.-v*v))));
  vec3 bark=mix(vec3(.030,.024,.021),vec3(.175,.140,.115),smoothstep(.2,.8,t.a))*(1.-.8*t.b);
  vec3 black=mix(vec3(.010),vec3(.034,.033,.036),t.a);
  float edge=exp(-pow((max(a,b)-1.)/(1.3*uView.w),2.)),behind=smoothstep(1.,9.*uView.w,max(a,b))*exp(-max(0.,max(a,b))/(26.*uView.w));
  // Fine ash where it has burnt longest.
  float ash=char_*smoothstep(.55,.8,t.a+.2*(1.-t.b)-.25*n.y)*smoothstep(6.,40.*uView.w,max(a,b));
  vec3 body=mix(bark,black,smoothstep(-9.*uView.w,-1.,max(a,b)));
  body=mix(body,vec3(.23,.225,.23),ash*.8);
  float sky=max(0.,dot(n,normalize(vec3(.5,-.62,.5))));
  vec2 d=(uFire.xy+vec2(0.,-26.*uView.w)-vAt)/uView.w;float r=length(d);
  float lit=max(0.,dot(n,vec3(d/max(r,1.)*.75,.66)))/(1.+r*r/2600.);
  vec3 col=body*(vec3(.20,.29,.40)*(.18+sky)*uFlames.z*2.+vec3(1.,.42,.13)*uFlames.x*lit*2.4+vec3(1.,.17,.02)*uFlames.y*max(0.,n.y)*.9/(1.+r*r/1600.));
  float crawl=texture(uNoise,vec2(u*px/uView.w/90.-uTime*.04+seed,v*.2+uTime*.03)).r;
  col+=glow(vState.z*(edge*.55+(t.b*.60+.04)*behind*smoothstep(.35,.8,crawl)));
  // Snow still lying on it.
  float cap=(1.-smoothstep(-.5,-.2,v*sign(vAcross.y+.001)+(w.g-.5)*1.3))*vState.y*(1.-char_);
  col=mix(col,vec3(.20,.28,.38)*(.5+sky)*uFlames.z+vec3(1.,.42,.13)*uFlames.x*lit*1.1,cap);
  col=pow(1.-exp(-col*1.3),vec3(1./2.2));
  on*=1.-lip(vAt)*uFlames.w;
  o=vec4(col*on,on);
}`;

export const COALS_PROGRAM = [RECT_VERT, COALS_FRAG] as const;
export const STICK_PROGRAM = [STICK_VERT, STICK_FRAG] as const;
