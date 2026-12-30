/** The board: the still's own slate, going on to the left of him, with the title and all that is drawn in chalk on it. */
import type { SurfaceScene } from "../kit/surface";

/** The chalk texture is as fine as the screen, up to a size every phone can hold. */
export function sizeOf(s: Pick<SurfaceScene, "width" | "height">, px: number): { w: number; h: number } {
  const k = Math.min(px, 2600 / s.width, 1500 / s.height);
  return { w: Math.max(1, Math.round(s.width * k)), h: Math.max(1, Math.round(s.height * k)) };
}

/** Where his board begins in the still, share of its width; left of it there is a brick wall, which is not needed here. */
export const EDGE = 0.246;

export const MATERIAL = `
vec4 material(Surface s){
  vec2 p=s.p; vec4 big=relief(p+vec2(90.,200.),560.),fine=relief(p,128.),grit=relief(p*vec2(1.,1.13)+31.,47.);
  vec4 logo=logoAt(p);
  float u=(p.x-uStillAt.x)/uStillAt.z,v=(p.y-uStillAt.y)/uStillAt.w,seam=uStillAt.x+${EDGE}*uStillAt.z;
  // How light it is: his board catches the light of the hall by his head and is blue-black far from it.
  float near=smoothstep(seam-.36*uStillAt.z,seam+.02*uStillAt.z,p.x); near*=near;
  vec3 dark=mix(vec3(.0085,.034,.074),vec3(.0022,.0075,.019),smoothstep(-.05,.9,v+.12*(big.x)));
  vec3 lightest=mix(vec3(.205,.365,.415),vec3(.012,.036,.07),smoothstep(.22,.8,v));
  float low=uPhone*smoothstep(uStillAt.y+uStillAt.w-90.,uStillAt.y+uStillAt.w-4.,p.y);
  vec3 slate=mix(dark,lightest,near*(1.-low));
  // Chalk that was wiped many times: clouds, and the arcs of the arm that wiped.
  vec2 c1=p-vec2(uInk.x+uInk.z*.35,uSize.y*1.5),c2=p-vec2(uInk.x+uInk.z*1.25,-uSize.y*.55);
  float r1=length(c1),r2=length(c2),t1=atan(c1.x,-c1.y),t2=atan(c2.x,c2.y);
  float arcs=smoothstep(.5,.95,nz(vec2(r1/9.,t1*3.))*.4+nz(vec2(r1/34.,t1*2.)+4.)*.7)*smoothstep(.45,.75,nz(vec2(r1/120.,t1*3.2)+1.5));
  arcs+=smoothstep(.5,.95,nz(vec2(r2/8.,t2*3.)+8.)*.4+nz(vec2(r2/29.,t2*2.)+3.)*.7)*smoothstep(.45,.75,nz(vec2(r2/110.,t2*3.6)+7.5));
  float cloud=smoothstep(.3,.8,fb(p/vec2(270.,150.)+vec2(3.,1.)))*(.65+.35*big.x);
  vec4 lies=textureLod(uChalk,vec2(p.x,p.y)/uSize,0.); float dust=textureLod(uChalk,p/uSize,4.2).r;
  // The title takes part: wiped, it is only a trace, and comes back.
  float wiped=smoothstep(-.8,-5.5,s.press+grit.x*1.4); vec2 lu=(p-s.stroke*26.-uInk.xy)/uInk.zw; float smear=textureLod(uLogo,clamp(lu,0.,1.),4.5).a*step(abs(lu.x-.5),.5)*step(abs(lu.y-.5),.5);
  float haze=.12*cloud+.3*arcs*(.35+.65*cloud)+lies.g*1.05+dust*.42+wiped*(.05+.75*smear*(.5+.5*nz(vec2(dot(p,vec2(-s.stroke.y,s.stroke.x))/3.,2.))));
  haze*=.75+.25*fine.x+.22*grit.x;
  slate*=1.+.1*fine.x+.13*grit.x+dot(fine.yz,vec2(.8,-.5))*.35;
  slate+=(vec3(.006,.047,.112)*cloud*cloud*mix(1.,.3,smoothstep(.45,1.05,v))+vec3(.0,.004,.02)*big.x)*(1.-near);
  slate+=vec3(.052,.083,.099)*haze*mix(1.,.45,smoothstep(.5,1.,v))*(.55+.9*(1.-near));
  // Chalk only holds on what stands up in the slate; pressed harder it goes deeper.
  float tooth=nz(p*1.25)*.42+nz(p*vec2(.55,.7)+7.)*.34+(.5+.4*grit.x)*.24,soft=textureLod(uLogo,clamp((p-uInk.xy)/uInk.zw,0.,1.),mix(1.3,-.2,uPhone)+log2(max(1.,float(textureSize(uLogo,0).x)/uInk.z))).a*min(1.,logo.a*3.);
  float ink=soft*(1.-.95*wiped)*(.9+.12*fine.x+.08*big.x);
  float hold=smoothstep(.86,1.16,lies.r*1.02+tooth*.62)*step(.02,lies.r),title=smoothstep(.8,1.12,ink+tooth*.62+.16*uPhone)*step(.02,ink);
  vec3 white=vec3(.8,.87,.89)*(.8+.34*tooth+.1*fine.x);
  float quiet=mix(.42,1.,smoothstep(2.,46.,s.text)),on=max(hold*quiet,title);
  // Texts are easy to read: it is darker there.
  slate*=mix(.4,1.,smoothstep(-10.,110.,s.text+30.*big.x));
  // From here on it is his own board, and he stands before all of it.
  vec3 real=still(p,0.); float onto=smoothstep(seam+.004*uStillAt.z,seam+.055*uStillAt.z,p.x+18.*(cloud-.4))*(1.-low)*step(0.,1.-u);
  vec3 c=mix(slate,real+vec3(.05,.08,.095)*(lies.g+dust*.4)*step(.001,lies.g+dust),onto);
  c=mix(c,white*(1.+uShine),on*mix(.95,.9,onto));
  float him=smoothstep(1.2,-1.6,s.people)*(1.-low); c=mix(c,real,him); c=mix(c,white,title*him);
  float a=mix(1.-smoothstep(uStillAt.x+.52*uStillAt.z,uStillAt.x+.7*uStillAt.z,p.x),1.,uPhone);
  return vec4(c,max(a,max(on,min(1.,lies.g*.8))*(1.-him)));
}`;
