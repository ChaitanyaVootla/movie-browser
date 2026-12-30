/** One picture in one pass: rail, wheels, straps, the pane with its ribs, its shadow, and the letters it has changed. */
import { RIBS } from "./layout";

export const VERT = `#version 300 es
void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.; gl_Position=vec4(p,0.,1.); }`;

export const FRAG = `#version 300 es
precision highp float;
precision highp sampler2DArray;
#define RIBS ${RIBS}
uniform sampler2DArray uHands;
uniform sampler2D uGrain;
uniform vec4 uView;   // left, top, height, pixels per px
uniform vec4 uInk;    // left, top, board pixels per px, bottom
uniform vec4 uBoard;  // width, height, margin x, margin y
uniform vec4 uPane;   // middle, half width, top, bottom
uniform vec4 uRail;   // top, bottom, stop left, stop right
uniform vec4 uWheel;  // height of the axle, radius, turn, distance from the middle
uniform vec4 uState;  // swing, ring, lamp, size
uniform vec4 uSwept;  // from, to, 1 = the title is ours to draw, right end of the rail
uniform vec3 uRibs[RIBS]; // hand now, hand to come, how far
uniform vec2 uLetters[5]; // right end, hand
out vec4 o;

const vec3 KEY = vec3(.90,.96,.93);

vec4 grain(vec2 p){ return textureLod(uGrain, p/512., 0.); }
float line(float d, float w){ d/=w; return exp(-d*d); }
void over(vec3 c, float a){ o = vec4(mix(o.rgb, c, a), o.a + a*(1.-o.a)); }

// What one hand made of the title at a place of the page; squeezed 'k' times.
vec3 made(float hand, vec2 p, float k){
  vec2 b = (p-uInk.xy)*uInk.z + uBoard.zw;
  float fine = uInk.z/uView.w;
  vec2 far = max(vec2(-b.x, max(-b.y, b.y-uBoard.y)), vec2(b.x-uBoard.x, 0.));
  float lod = log2(max(fine, min(fine*k*.55, fine*1.9))) + max(far.y,0.)*.02;
  vec4 t = textureLod(uHands, vec3(b/uBoard.xy, hand), max(lod,0.));
  // What was made stands out from what it was made on, as white as the letters beside the pane.
  vec3 c = t.rgb*mix(.62,1.22,t.a);
  return c*(1.-smoothstep(-40., 52., far.y))*(1.-.9*smoothstep(0.,60.,far.x));
}

vec4 metal(vec2 p, float light, float rust){
  vec4 g = grain(p*vec2(1.3,2.));
  vec3 c = mix(vec3(.30,.315,.32), vec3(.55,.57,.565), g.a*.55+g.r*.25);
  c = mix(c, vec3(.25,.145,.085)*(.7+.7*g.g), clamp(rust*smoothstep(.42,.72,g.b*.65+g.g*.35),0.,1.));
  return vec4(c*light, 1.);
}

void wheel(vec2 q, float turn){
  float r = uWheel.y, d = length(q);
  if (d > r+2.) return;
  float px = .6/uView.w+.25;
  float a = 1.-smoothstep(r-px, r+px, d);
  float c = cos(turn), s = sin(turn);
  vec2 t = vec2(c*q.x+s*q.y, -s*q.x+c*q.y);
  float ang = atan(q.y,q.x);
  float rim = smoothstep(r*.72,r*.78,d);
  // Turned steel: the light lies in two fans that stand still while the wheel turns.
  float fan = pow(abs(cos(ang+.9)),6.)*.75;
  float light = mix(.42+fan*.55, .55+.5*smoothstep(.2,-1.,q.y/r)+fan*.3, rim);
  light *= 1.-.55*line(d-r*.75, .05*r+.35);
  vec3 m = metal(t*2.+40., light, .8).rgb;
  float seg = 6.2831853/5., k = atan(t.y,t.x);
  k = mod(k+seg*.5, seg)-seg*.5;
  vec2 h = d*vec2(cos(k),sin(k))-vec2(r*.47,0.);
  float hole = 1.-smoothstep(r*.135-px, r*.135+px, length(h));
  m = mix(m, vec3(.015), hole);
  float lip = line(length(h)-r*.16, .05*r+.2);
  m += lip*.14*step(0.,-q.y);
  over(m, a);
}

// A strap from the axle down to the glass, with its bolts. p: from the axle.
void strap(vec2 p, float len){
  float w = 4.6*uState.w, s = uState.w;
  float d = max(abs(p.x)-w, max(-p.y-7.*s, p.y-len));
  d = max(d, length(vec2(p.x, min(p.y,0.)))-7.*s*1.02);
  float px = .5/uView.w+.2;
  float a = 1.-smoothstep(-px,px,d);
  if (a<=0.) return;
  float edge = smoothstep(0., 1.6*s, -d);
  float light = .68+.42*smoothstep(-w,-w*.5,p.x)*(1.-smoothstep(-w*.2,w,p.x)) + .1*(1.-p.y/len);
  light += .35*(1.-edge)*smoothstep(w,-w,p.x) - .25*(1.-edge)*smoothstep(-w,w,p.x);
  vec3 m = metal(p.yx+vec2(uWheel.w,90.), light, .95).rgb;
  for (int i=0;i<3;i++){
    float y = i==0 ? 0. : len - (i==1 ? 6. : 19.)*s;
    vec2 q = p-vec2(0.,y);
    float r = (i==0?3.6:2.7)*s, e = length(q);
    m *= 1.-.55*line(e-r-.6*s, .8*s);
    float cap = 1.-smoothstep(r-px,r+px,e);
    vec3 b = vec3(.50,.51,.50)*(.62-.6*q.y/r-.35*q.x/r);
    b *= 1.-.7*(1.-smoothstep(.25*s,.7*s,abs(q.x*.8+q.y*.6)))*step(e,r*.8);
    m = mix(m, b, cap);
  }
  over(m, a);
}

void main(){
  vec2 p = vec2(gl_FragCoord.x/uView.w, uView.z-gl_FragCoord.y/uView.w) + uView.xy;
  o = vec4(0.);
  float s = uState.w, px = .5/uView.w+.12;

  // The word outside the pane, while it is ours.
  if (uSwept.z>.5 && p.y>uInk.y-34. && p.y<uInk.w+34.){
    float hand = 0.;
    if (p.x>uSwept.x && p.x<uSwept.y){ hand = uLetters[4].y; for (int i=4;i>=0;i--) if (p.x<uLetters[i].x) hand = uLetters[i].y; }
    vec2 b = (p-uInk.xy)*uInk.z + uBoard.zw;
    float lod = max(log2(uInk.z/uView.w),0.);
    float drop = hand<.5 ? 0. : textureLod(uHands, vec3((b-vec2(5.,7.))/uBoard.xy, hand), lod+2.).a;
    vec4 c = textureLod(uHands, vec3(b/uBoard.xy, hand), lod);
    if (hand<.5) c.rgb = vec3(1.);
    o = vec4(0.,0.,0.,drop*.6);
    over(c.rgb, c.a);
  }

  // The pane hangs from its two wheels: it turns round the rail.
  float cs = cos(uState.x), sn = sin(uState.x);
  vec2 hang = vec2(uPane.x, uWheel.x);
  vec2 q = p-hang; q = vec2(cs*q.x+sn*q.y, -sn*q.x+cs*q.y);
  vec2 g = vec2(q.x, q.y+hang.y); // along the pane, and height on the page
  float hw = uPane.y, top = uPane.z, foot = uPane.w, tall = foot-top;
  float slab = 7.*s;

  // Its shadow on what is behind, striped by the ribs.
  vec2 sh = vec2(g.x-12.*s, g.y-3.*s);
  vec2 e = max(vec2(abs(sh.x)-hw, max(top-sh.y, sh.y-foot)), 0.);
  float shade = exp(-dot(e,e)/(110.*s*s))*(1.-smoothstep(2.,9.*s,p.y-foot));
  if (shade>.02 && (g.x>hw || g.y>foot || g.x<-hw || g.y<top)) over(vec3(0.), shade*(.62+.12*cos((sh.x/hw)*3.1416*float(RIBS))));

  // The rail: a flat bar on bolts, worn where the wheels run.
  float mid = .5*(uRail.x+uRail.y), high = uRail.y-uRail.x;
  if (p.y>uRail.x-3. && p.y<uRail.y+9.*s && p.x<uSwept.w+1.){
    float in1 = smoothstep(-px,px,p.y-uRail.x)*smoothstep(-px,px,uRail.y-p.y)*smoothstep(-px,px,uSwept.w-p.x);
    float under = exp(-max(p.y-uRail.y,0.)/(3.2*s))*step(uRail.y,p.y);
    over(vec3(0.), under*.5*step(p.x,uSwept.w));
    if (in1>0.){
      float t = (p.y-uRail.x)/high;
      float lamp = .62+.38*exp(-pow((p.x-uState.z*.25-uPane.x*.75)/(260.*s+120.),2.));
      float light = (.46+.55*(1.-t))*lamp;
      light += .8*lamp*line(t-.06,.09)*(.55+.6*grain(p*vec2(.35,3.)).a);
      light -= .22*smoothstep(.75,1.,t);
      vec3 m = metal(p*vec2(.5,1.6), light, .85*smoothstep(.12,.5,t)).rgb;
      float gap = 148.*s;
      vec2 b = vec2(mod(p.x+gap*.4,gap)-gap*.5, p.y-mid);
      float r = high*.27, d = length(b);
      m *= 1.-.5*line(d-r-.7*s,.8*s);
      m = mix(m, vec3(.42,.43,.42)*(.62-.6*b.y/r-.3*b.x/r), 1.-smoothstep(r-px,r+px,d));
      over(m, in1);
    }
  }
  // Rubber stops.
  for (int i=0;i<2;i++){
    float x = i==0?uRail.z:uRail.w;
    vec2 b = vec2((p.x-x)*(i==0?-1.:1.), p.y-uRail.x+uWheel.y*.62);
    float d = length(max(abs(b-vec2(4.5*s,0.))-vec2(3.*s,uWheel.y*.62-1.5*s),0.))-1.5*s;
    if (d<1.) over(vec3(.055,.056,.058)*(1.+1.6*line(d+1.2*s,.9*s)*step(b.y,0.))+.05*line(b.y+uWheel.y*.4,1.6*s), 1.-smoothstep(-px,px,d));
  }

  // The pane.
  float chipX = hw-g.x, chipY = foot-g.y;
  float bite = 13.*s*(.72+.5*grain(vec2(g.x*1.2-g.y*1.2,60.)*1.4).b);
  float chip = (chipX*.86+chipY*.62)-bite;
  float inside = smoothstep(-px,px,hw-abs(g.x))*smoothstep(-px,px,g.y-top)*smoothstep(-px,px,foot-g.y);
  if (inside>0.){
    vec4 slow = grain(vec2(g.x*.4+20., g.y*.55));
    float f = (g.x+hw+(slow.b-.5)*1.4*s)/(2.*hw)*float(RIBS);
    float id = clamp(floor(f),0.,float(RIBS)-1.);
    float u = (f-id)*2.-1.;
    float rw = hw/float(RIBS);
    float mx = -hw+(2.*id+1.)*rw;
    vec3 rib = uRibs[int(id)];
    float v = (g.y-top)/tall;
    float bend = uState.y*sin(v*3.1416);

    // What stands behind the rib, a little larger and a few px out of line; only its outer fifth squeezes in the rest.
    float e1 = abs(u), brim = max(e1-.8,0.)/.2;
    float sweep = rib.z*2.7-1.35;
    float turned = rib.z<=0. ? 0. : smoothstep(.12,-.12,u-sweep);
    float h1 = mix(rib.x, rib.y, step(.5,turned));
    // Once the word is itself again the ribs leave it alone.
    float own1 = step(.5,h1);
    vec4 own = grain(vec2(id*61.+13.,29.));
    float hit = rw*sign(u)*mix(e1, e1/1.22+1.5*brim*brim, own1);
    vec2 slip = own1*vec2(sin(id*2.4+.6)*1.9, sin(id*3.7+1.)*2.3)*s;
    float src = uPane.x+mx+bend*3.+hit+slip.x;
    float y = p.y+(slow.g-.5)*.8+slip.y, squeeze = .82+9.*brim*own1, fr = .3+1.6*brim;
    vec3 c = vec3(made(h1,vec2(src-fr,y),squeeze).r, made(h1,vec2(src,y),squeeze).g, made(h1,vec2(src+fr,y),squeeze).b);
    float groove = smoothstep(.80,1.,e1);
    c *= (1.10-.14*u*u)*(1.-.55*groove)*vec3(.97,1.,.985);
    float full = dot(c,vec3(.3,.6,.1));

    // The body: milky and green, round in every rib, the side toward the lamp lighter.
    float toward = clamp((uState.z-(uPane.x+mx))/(uView.z*1.6),-1.,1.);
    float round1 = .84+.56*u*toward-.42*u*u;
    vec3 body = mix(vec3(.225,.288,.264), vec3(.150,.196,.180), smoothstep(0.,1.,v))*(.86+.28*slow.b)*round1;

    // A tall soft light stands beyond it to the side; every rib takes in the whole of it, turned round.
    float far = g.x*.62-toward*hw*.26-u*rw*3.4+(v-.4)*26.*s+bend*9.;
    float pool = exp(-pow(far/(48.*s),2.))*smoothstep(-.06,.16,v+own.g*.05)*smoothstep(1.02,.42,v+(own.r-.5)*.16);
    pool *= .72+.5*slow.b;
    body += KEY*pool*.42*(1.-.4*groove);

    // The crest gathers the lamp into a line, uneven from top to bottom, with a wide faint one beside it and a dark flank.
    float shiver = uState.y*(.30*cos((v-.5)*2.6)+.16*sin(v*11.+id*1.7));
    float at = toward*.40+shiver+(slow.g-.5)*.10+(own.r-.5)*.12+(grain(vec2(id*37.+5.,g.y*.22)).b-.5)*.24;
    float along = .30+.70*exp(-pow((v-.24-.12*sin(id*2.1))/.28,2.))+.30*(grain(vec2(id*37.,g.y*1.1)).b-.4);
    along = max(along,.08)*(.74+.5*own.g);
    float key = line(u-at,.085)*along;
    float wide = line(u-at+toward*.20,.27)*along;
    float flank = abs(toward)*line(u+sign(toward)*(.62-.1*shiver),.17);
    c *= 1.-.22*flank; body *= 1.-.62*flank;
    c += body*(1.-.72*full) + KEY*(key*.80+wide*.17)*(1.-.35*full);
    c += KEY*line(u+toward*.86,.05)*(.10+.16*slow.a)*along;

    // Beside the picture it takes on its colours: skin above, yellow below, and nothing one could name.
    float near = smoothstep(270.*s,10.*s,uSwept.w-(uPane.x+mx+rw*u*3.));
    vec3 warm = mix(vec3(.50,.29,.18),vec3(.50,.40,.09),smoothstep(.45,.85,v+(slow.b-.5)*.5));
    c += warm*near*near*(.34+.55*smoothstep(.35,.75,grain(vec2(id*23.+u*9.,g.y*.35)).b))*(1.-.6*groove)*(1.-full);
    if (rib.z>0.) c += KEY*line(u-sweep,.16)*.34;

    // The groove: a dark seam, and a thread of light on its lit shoulder.
    c *= 1.-.62*line(e1-1.,.085);
    c += KEY*line(u+sign(toward)*.90,.035)*.09*(.4+slow.a);

    // Dust in the grooves, grease on the crests: one sees them where the light falls on them.
    float shine = clamp(pool*1.5+wide*.6,0.,1.);
    vec4 fine = grain(g*uView.w*.9+vec2(uPane.y,3.));
    float dust = smoothstep(.72,.98,e1)*smoothstep(.35,.95,fine.g*.35+slow.b*.6+.25*v);
    c += vec3(.30,.31,.28)*dust*(.18+shine);
    c += vec3(.13,.14,.125)*smoothstep(.70,1.,fine.r)*(shine+.25*v*v);

    // Seeds and bubbles, drawn out along the ribs.
    vec2 cell = floor(vec2(g.x/19.,g.y/31.)/s);
    vec4 z = grain(cell*vec2(23.,41.)+7.);
    if (z.r>.60){
      vec2 b = g/s-(cell+.25+.5*vec2(z.g,z.b))*vec2(19.,31.);
      float r = .55+3.2*(z.r-.60);
      float d = length(b*vec2(1.,.48))-r;
      c += KEY*(.34*line(d,.42)*smoothstep(.6,-.9,b.y/r)+.28*line(length(b-vec2(-.3,-.9)*r),.4))-.10*line(d+.2,.5)*step(0.,b.y);
    }

    // Somebody has touched it: only the crests took the print.
    vec2 t = (g-vec2(hw*.06,top+tall*.19))/s; t = vec2(.94*t.x+.34*t.y,-.34*t.x+.94*t.y);
    float oval = 1.-smoothstep(.72,1.04,length(t/vec2(10.5,14.5)));
    if (oval>0.){
      float ridge = .5+.5*sin(length(vec2(t.x,t.y*.72+3.)+vec2(0.,(slow.g-.5)*5.))*3.05);
      c += vec3(.34,.36,.34)*oval*smoothstep(.45,.75,ridge)*(1.-smoothstep(.55,.9,e1))*(.35+.65*fine.g)*(.25+shine);
    }

    // The edges: green, thick, ground by hand.
    float eb = foot-g.y, et = g.y-top, el = g.x+hw;
    vec3 green = vec3(.20,.46,.37);
    float lower = 1.-smoothstep(4.2*s,5.2*s,eb);
    c = mix(c, green*(.35+.55*slow.a)*(.8+.35*sin(g.x*.09/s+2.))+.25*body, .9*lower);
    c += vec3(.62,.86,.78)*(line(eb-4.8*s,.8*s)*.8+line(eb-.8*s,.7*s)*.45+line(et-1.*s,.9*s)*.75+line(el-1.*s,.9*s)*.6);
    // A chipped corner: a shell of broken glass, and nothing beyond it.
    if (chip<9.*s){
      float shell = smoothstep(9.*s,7.*s,chip+(slow.g-.5)*5.*s);
      float rings = .5+.5*sin(length(vec2(chipX+9.*s,chipY+7.*s))*1.5/s+slow.g*3.);
      c = mix(c, vec3(.07,.15,.125)+vec3(.45,.56,.52)*pow(rings,4.)*(.1+.9*slow.g), shell*.85);
      c += KEY*.55*line(chip-.9*s,.9*s);
      inside *= smoothstep(-px,px,chip);
    }
    // Letters behind it are hidden whole; where there is only the picture it shines through.
    float title = smoothstep(26.,8.,max(uInk.y-p.y,p.y-uInk.w));
    float a = mix(.90,1.,max(title,max(key,.6*groove)));
    over(c, inside*a);
  }
  // The side of the pane: one sees its thickness.
  float sx = g.x-hw;
  if (sx>-.5 && sx<slab+1. && g.y>top-1. && g.y<foot+1. && chip>-6.*s){
    float in2 = smoothstep(-px,px,sx)*smoothstep(-px,px,slab-sx)*smoothstep(-px,px,g.y-top-sx*.35)*smoothstep(-px,px,foot-sx*.35-g.y)*smoothstep(-px,px,chipY-12.*s);
    float t = sx/slab, n = grain(vec2(sx*2.,g.y*.7)).b, v = (g.y-top)/tall;
    vec3 c = mix(vec3(.03,.115,.09),vec3(.33,.56,.485),line(t-.46,.20)*(.15+1.1*n*(1.-.4*v)));
    c += vec3(.62,.90,.81)*(line(t-.07,.10)*.85+line(t-.90,.10)*.55)*(1.1-.55*v)*(.7+.6*n);
    over(c, in2*.96);
  }

  // What it hangs from.
  for (int i=0;i<2;i++){
    vec2 c = vec2(uPane.x+(i==0?-1.:1.)*uWheel.w, uWheel.x);
    wheel(p-c, uWheel.z+float(i)*.7);
    vec2 a = vec2(q.x-(i==0?-1.:1.)*uWheel.w, q.y);
    strap(a, top-uWheel.x+25.*s);
  }
}`;
