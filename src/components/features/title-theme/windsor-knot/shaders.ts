/** Suits: the stone of the door goes on under the title, and silk (GLSL). */
export const UNIFORMS = { uLand: "vec2", uTie: "vec4", uFront: "float", uPool: "float" } as const;

export const ROOM = `
vec4 room(vec2 p){
  vec2 g=texture(uRoom,p/uSize).rg;
  // The still's wall, folded over to the left.
  float fold=uStillAt.z*.325;
  vec2 far=p; far.x=p.x>uStillAt.x?p.x:uStillAt.x+fold-abs(mod(uStillAt.x-p.x,2.*fold)-fold);
  float away=max(0.,uStillAt.x-p.x);
  if(uPhone>.5){float end=uStillAt.y+uStillAt.w*.78;away=max(0.,p.y-end);far=vec2(uStillAt.x+fold*.5+(p.x-uSize.x*.5)*.3,p.y>end?end-(p.y-end)*.4:p.y);if(p.y<end)far.x=p.x;}
  vec3 wall=still(far,1.);
  float left=uPhone>.5?smoothstep(uLand.x,uLand.y,p.y):1.-smoothstep(uLand.x,uLand.y,p.x);
  vec4 big=relief(p,540.),fine=relief(p+40.,120.);
  float bump=dot(big.yz*4.+fine.yz*2.,uSun.xy);
  wall*=(1.+.5*bump*smoothstep(0.,160.,away+60.))*(.92+.2*fine.x*big.x);
  // A lamp of the entrance falls on the knot and dies away over the texts.
  float r=length((p-uTie.xy-vec2(-60.,70.)*uTie.z)/vec2(430.,330.)/max(uTie.z,.6));
  float lamp=exp(-r*r);
  vec3 c=wall*(.5+1.15*lamp*uPool)+wall*vec3(1.3,1.,.66)*lamp*.55;
  c*=mix(.46,1.,smoothstep(0.,150.,g.x))*mix(.55,1.,smoothstep(-20.,uSize.x*.3,p.x+uPhone*400.));
  float sh=shadeOn(p),calm=smoothstep(4.,40.,g.y);
  c*=1.-.88*sh;
  float a=max(left,.74*sh*calm);
  if(left<.999) c=mix(c*(1.-.6*sh),c,left);
  // The title stands before the wall.
  float under=logoAt(p-vec2(9.,13.),9.).a;
  c*=1.-.6*under; a=max(a,under*.5);
  vec4 l=logoAt(p,.7);
  float top=logoAt(p+vec2(-1.,-1.4),.9).a;
  vec3 ink=vec3(.90,.905,.92)*mix(1.,.8,smoothstep(0.,1.,(p.y-uInk.y)/uInk.w))+vec3(.16)*(1.-top);
  c=mix(c,ink,l.a); a=max(a,l.a);
  return vec4(c,a);
}`;

export const SKIN = `
float thin(float d,float w,float px){return smoothstep(w+px,max(0.,w-px*.5),abs(d));}
vec4 skin(vec3 at,vec3 n,vec2 look,vec2 uv){
  vec2 p=vec2(gl_FragCoord.x,uHigh-gl_FragCoord.y)/uPx;
  vec3 v=normalize(vec3(uEye.xy-at.xy,uEye.z-at.z)); n*=dot(n,v)<0.?-1.:1.;
  // 0 its face, 1 its back; the edges are cloth folded over.
  float back=step(2.5,look.x)*step(look.x,6.),rim=step(6.,look.x);
  // Along the band and across it, as it lies here.
  vec3 ax=dFdx(at),ay=dFdy(at); vec2 ux=dFdx(uv),uy=dFdy(uv); float px=max(length(ux),length(uy));
  vec3 along=(ax*uy.y-ay*ux.y)*(ux.x*uy.y-uy.x*ux.y<0.?-1.:1.); along=normalize(along+vec3(0.,1e-5,0.)); vec3 across=normalize(cross(n,along)+vec3(1e-5,0.,0.));
  // It is never quite flat: long shallow waves, and fine creases where the knot squeezes it.
  vec4 big=relief(uv*vec2(.45,1.)+7.,190.),fine=relief(uv*vec2(.22,1.5)+31.,80.);
  n=normalize(n+across*(big.z*.9+fine.z*(.35+3.4*look.y))+along*(big.y*.5+fine.y*.3));
  float open=litAt(at+n*3.);
  float nv=max(0.,dot(n,v)),nl=max(0.,dot(n,uSun)),on=(.25*nl+.75*smoothstep(.42,.99,nl))*open;
  vec3 h=normalize(uSun+v);
  // Diagonal twill; the figure is woven into it with the threads the other way round.
  float seen=smoothstep(2.,1.,px);
  float one=.5+.5*sin((uv.x+uv.y)*1.36),two=.5+.5*sin((uv.x-uv.y)*1.36);
  vec2 cell=vec2(21.,18.); vec2 id=uv/cell; id.x+=.5*mod(floor(id.y),2.);
  vec2 q=(fract(id)-.5)*cell; float dm=abs(q.x)*.9+abs(q.y)+(two-.5)*1.3*seen;
  float aa=max(px,.7);
  float fig=max(smoothstep(aa,-aa,abs(dm-4.9)-1.),smoothstep(aa,-aa,dm-1.6))*(1.-back)*(1.-rim);
  float rib=mix(one,two,fig); rib=mix(.5,rib,seen);
  // Thin soft lines of light that follow the threads down the band.
  float wide_=pow(max(0.,dot(n,h)),9.);
  float s1=relief(vec2(uv.x*.075,uv.y*1.25)+vec2(11.,3.),150.).x,s2=relief(vec2(uv.x*.11,uv.y*2.1)+vec2(57.,90.),130.).x;
  float lines=smoothstep(.13,0.,abs(s1-.12))*.8+smoothstep(.10,0.,abs(s2+.16))*.55+smoothstep(.09,0.,abs(s2-.33))*.45;
  float slope=pow(max(0.,1.-abs(dot(across,h))),2.5);
  float sheen=lines*wide_*slope;
  vec3 navy=vec3(.0040,.0092,.039),mid=vec3(.0165,.037,.128),pale=vec3(.13,.215,.45);
  float even=.86+.28*relief(uv*vec2(.5,1.)+60.,260.).x;
  vec3 c=navy*(.34+2.0*on)*even*(.68+.64*rib);
  c+=mid*(.10+.90*on)*wide_*.36*(.6+.8*rib);
  c+=pale*sheen*(.06+.94*open)*.92*(.6+.8*rib);
  c=mix(c,mid*(.18+1.75*on)*(.66+.68*rib)+pale*sheen*open*.7,fig*.6);
  // Its back: two hems that meet in the seam, sewn by hand; at the tip the lining shows between them.
  float tip=uTie.w-uv.x,gap=max(0.,(190.-tip)*.42)*smoothstep(8.,40.,tip);
  float lining=smoothstep(aa,-aa,abs(uv.y)-gap)*step(.5,gap);
  float d=abs(uv.y)-gap; float seam=thin(d,.9,aa),fall=smoothstep(7.,0.,-d)*step(d,0.)*lining,ridge=smoothstep(3.6,1.2,d)*step(0.,d);
  float stitch=thin(abs(uv.y)-2.6,.7,aa)*smoothstep(.62,.72,fract(uv.x/9.))*(1.-lining)*step(gap,.5);
  vec3 plain=navy*(.40+2.1*on)*(.66+.68*rib)+mid*wide_*.2*open+pale*sheen*open*.28;
  vec3 satin=vec3(.030,.050,.120)*(.35+2.0*on)*(.92+.16*sin(uv.x*1.9)*seen)+pale*wide_*.10*open;
  vec3 b=mix(plain,satin*(1.-.6*fall),lining); b*=1.-.75*seam*(1.-lining*.4); b+=mid*ridge*.5*on; b=mix(b,pale*(.1+.7*on),stitch*.7);
  c=mix(c,b,back);
  // The folded edge catches a thin line of light.
  c=mix(c,(navy*1.7+mid*.5)*(.3+1.7*on)+pale*pow(max(0.,dot(n,h)),12.)*.3*open,rim);
  float brim=smoothstep(.94,.985,abs(look.x-4.*back))*(1.-rim); c*=1.-.35*brim; c+=mid*smoothstep(.90,.945,abs(look.x-4.*back))*(1.-brim)*(1.-rim)*.16*on;
  c+=vec3(.02,.045,.12)*pow(1.-nv,3.)*(.3+.7*open);
  c*=1.-.35*look.y;
  c*=mix(.52,1.,open);
  // Behind the letters: they stand before it and throw their shadow on it.
  float below=smoothstep(uFront+4.,uFront-4.,at.z);
  c*=1.-.72*below*logoAt(p-vec2(5.,8.),5.).a;
  // Towards the texts it is calm and dark.
  c*=mix(.4,1.,smoothstep(0.,40.,texture(uRoom,p/uSize).r));
  return vec4(c,1.-below*logoAt(p,.7).a);
}`;

export const BIT_GLSL = `vec4 bit(vec2 q,vec3 look,vec3 n){return vec4(0.);}`;
