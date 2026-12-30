/**
 * The picture's hall goes on behind the title: slanting plates of blue-grey steel, brushed, with dark joints between them, in the red
 * light of the two blades. uTips = both tips; uBeam = whirl, middle and radius of the wheel; uPic = still's left edge, size, phone's fade.
 */
export const WALL_MATERIAL = `
vec2 near(vec2 p,vec2 a,vec2 b,vec2 as){ vec2 d=(b-a)*as,q=(p-a)*as; float t=clamp(dot(q,d)/max(dot(d,d),1.),0.,1.); return vec2(length(q-d*t),t); }
vec4 material(Surface s){
  vec2 p=s.p; float x0=uPic.x,k=uPic.y;
  // The joints lean as the edge in the picture does.
  float q=p.x+.115*p.y-(x0+101.*k),W=236.*k,t=-q/W,id=floor(t),f=fract(t)*W;
  vec4 broad=relief(p*vec2(.5,1.)+vec2(id*300.,40.),520.*k);
  float brush=noise(vec2(p.x*.012+id*9.,p.y*1.15))*.6+noise(vec2(p.x*.05,p.y*.47+id*31.))*.4,wear=noise(p*vec2(.02,.035)+id*7.);
  float tone=mix(.62,1.,step(.5,fract(id*.5)*1.))*(.88+.24*hash(vec2(id,3.)));
  vec3 base=vec3(.125,.142,.205)*tone*(.80+.40*brush)*(.90+.35*broad.x);
  // Joint: a deep line, a lit lip on one side and a soft shade on the other; a finer one inside each plate.
  float side=min(f,W-f),deep=smoothstep(3.2*k,1.2*k,side),lip=smoothstep(2.2*k,.6*k,abs(f-5.2*k)),shade=exp(-max(W-f,0.)/(15.*k));
  float g=abs(f-W*.76),fine=smoothstep(1.7*k,.6*k,g),fineLip=smoothstep(1.4*k,.4*k,abs(f-W*.76-2.6*k));
  // The hall's own light is soft, from the picture's side.
  float hall=mix(.15,.60,smoothstep(x0-520.*k,x0+120.*k,p.x))*mix(1.15,.62,p.y/uSize.y);
  vec3 c=base*hall*(1.-.45*shade);
  // The blades: near them the steel glows, brushed steel draws their light out upward and downward.
  vec2 d1=near(p,uTips.xy,uTips.zw,vec2(1.)),d2=near(p,uTips.xy,uTips.zw,vec2(1.,.30)); float on=1.-.75*uBeam.x;
  float glow=.95*exp(-d1.x/(52.*k))+.42*exp(-d1.x/(170.*k)),streak=exp(-d2.x*d2.x/(2.*pow(34.*k,2.)))*(.25+1.5*brush*brush);
  vec3 red=vec3(1.,.052,.030); c+=red*(base*glow*2.7+streak*(.052+.05*wear)*(1.-.6*deep))*on;
  // As a wheel it shines from its whole disc.
  vec2 w=(p-uBeam.yz)/vec2(uBeam.w,uBeam.w*.62); float r=length(w); c+=red*uBeam.x*(exp(-pow(max(r-.95,0.)/.55,2.))*(.08+.5*brush*tone)*.40+exp(-abs(r-1.)/.11)*.20);
  float lit=glow*on+uBeam.x*exp(-max(r-1.,0.)*1.6); c=mix(c,vec3(.0025,.002,.004),deep*.93); c+=(vec3(.10,.115,.16)*hall+red*lit*.30)*(lip*.75+fineLip*.4); c*=1.-.6*fine;
  // Into the picture, and the page's fade on its left painted over.
  vec3 pic=still(p,0.); float man=smoothstep(2.,40.,s.people); vec3 both=pic+red*(pic*.7+.006)*(glow*on+.5*lit*uBeam.x)*man;
  c=mix(c,both,smoothstep(x0+8.*k,x0+92.*k,p.x+.115*p.y)*(1.-uPhone));
  float calm=mix(.52,1.,smoothstep(-10.,70.*k,s.ink)); c*=mix(calm,1.,.25)*mix(.42,1.,smoothstep(-14.,60.,s.text));
  c*=mix(.10,1.,smoothstep(uSize.y,uSize.y-90.*k,p.y));
  float a=(1.-uPhone)*smoothstep(x0+430.*k,x0+300.*k,p.x)+uPhone*smoothstep(uPic.z,uPic.w,p.y+broad.x*8.);
  return vec4(c,a);
}`;
