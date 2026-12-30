/** Hacksaw Ridge: the wet cliff in the still's smoke, thick wet rope, water (GLSL). Light is the pale sky at the right. */
export const UNIFORMS = {
  uLand: "vec4", uRung: "vec3", uRope: "float", uDawn: "float", uSmoke: "float", uNarrow: "float", uShift: "vec3",
  uLiftA: "vec4", uLiftB: "vec4", uLiftC: "vec4", uLiftD: "vec4", uLiftE: "vec4", uLiftF: "vec4",
} as const;

const SHARED = `
float lane(vec4 a,vec4 b,float u){vec4 i=vec4(0.,1.,2.,3.);float t=clamp(u,0.,1.)*7.;return dot(a,max(vec4(0.),1.-abs(i-t)))+dot(b,max(vec4(0.),1.-abs(i+4.-t)));}
/** The three lines of the title stand on three rungs and go with them: where in the logo this place is. */
vec2 title(vec2 p){
  float u=(p.x-uInk.x)/uInk.z;
  vec3 dy=vec3(lane(uLiftA,uLiftB,u),lane(uLiftC,uLiftD,u),lane(uLiftE,uLiftF,u));
  vec2 over=step(uRung.xy+dy.xy,vec2(p.y));
  float down=mix(dy.x,mix(dy.y,dy.z,over.y),over.x),side=mix(uShift.x,mix(uShift.y,uShift.z,over.y),over.x);
  return p-vec2(side,down);
}
/** How thick the smoke stands here: none far left, all of it where the still begins. */
float smoke(vec2 p){
  float at=uPhone>.5?1.-(p.y-uLand.x)/(uLand.y-uLand.x):(p.x-uLand.x)/(uLand.y-uLand.x);
  // Where the men stand close to the title the rock begins under them, and the smoke is above.
  if(uNarrow>.5) at=max(1.-(p.y-uInk.y+200.)/190.,(p.x-uInk.x-uInk.z-14.)/130.);
  vec2 q=p*vec2(1.,1.5)+vec2(-uSmoke*17.,uSmoke*5.);
  float roll=relief(q,1500.).x*.75+relief(q*1.03+vec2(uSmoke*9.,300.),640.).x*.42;
  return smoothstep(0.,1.,at+roll*.62);
}
/** The still's own sky, also where the page has darkened it. */
vec3 sky(vec2 p){
  float l=uStillAt.x,w=uStillAt.z;
  vec2 q=p;
  if(uPhone>.5) q=vec2(mix(p.x,uStillAt.x+w*.2,.55),min(p.y,uStillAt.y+uStillAt.w*.62));
  else q.x=max(p.x,l+w*.02+abs(l+w*.02-p.x)*.35);
  // As far as the page takes the still back, the smoke goes dark with it.
  float dim=uPhone>.5?mix(1.,.10,smoothstep(uStillAt.y+uStillAt.w*.45,uStillAt.y+uStillAt.w*.86,p.y)):mix(1.,mix(.30,1.,smoothstep(0.,uSize.x*.72,p.x)),uNarrow);
  return still(q,uPhone>.5?10.:4.)*dim;
}
`;

export const ROOM = `${SHARED}
/** The stone face a place belongs to: which way it leans, how far to its edge, a number of its own. */
vec4 facet(vec2 p){
  vec2 i=floor(p),f=fract(p),id=vec2(0.); float a=9.,b=9.;
  for(int k=ZERO;k<9;k++){
    vec2 o=vec2(float(k%3)-1.,float(k/3)-1.); vec2 d=o+vec2(hash(i+o),hash(i+o+57.))*.9-f; float m=dot(d,d);
    if(m<a){b=a;a=m;id=i+o;}else if(m<b) b=m;
  }
  return vec4(hash(id+11.)-.5,hash(id+23.)-.5,sqrt(b)-sqrt(a),hash(id+37.));
}
vec4 room(vec2 p){
  vec2 g=texture(uRoom,p/uSize).rg;
  float s=uPhone>.5?.62:1.; vec2 w=p/s;
  // Rock: faces that broke off along each other, big and small, each leaning its own way; cracks, grain, water that runs down.
  vec4 huge_=relief(w*vec2(1.,.7)+vec2(180.,90.),1150.),mid=relief(w+77.,240.),fine=relief(w+13.,78.),grain=relief(w*1.1+5.,29.);
  vec2 b=w+huge_.yz*vec2(150.,110.)+mid.yz*26.+fine.yz*3.;
  vec2 lean_=vec2(b.x*.94+b.y*.34,b.y*.94-b.x*.34);
  vec4 A=facet(lean_/vec2(150.,215.)+3.),B=facet(lean_/vec2(58.,76.)+19.);
  vec2 slope=huge_.yz*vec2(2.6,1.6)+A.xy*vec2(1.7,1.25)+B.xy*vec2(.85,.75)*(.4+.9*A.w)+mid.yz*.8+fine.yz*.95+grain.yz*.55;
  // Broken edges catch light on one side and are dark on the other.
  float crack=smoothstep(.075,.0,A.z)*.85+smoothstep(.085,.0,B.z)*.42*step(.3,A.w);
  float deep=smoothstep(.5,-.6,huge_.x*.9+mid.x*.3+(A.w-.5)*.9);
  vec3 n=normalize(vec3(-slope,1.));
  float reach=uPhone>.5?.75:mix(.40,1.,smoothstep(-60.,uLand.x+90.,p.x));
  float nl=max(0.,dot(n,uSun)),sheet=max(0.,dot(n,normalize(vec3(uSun.xy*vec2(1.,.7),uSun.z*.55))));
  float wet=smoothstep(-.45,.35,relief(w*vec2(1.9,.16)+400.,420.).x+.35*mid.x);
  vec3 stone=mix(vec3(.140,.140,.122),vec3(.058,.064,.056),wet)*(1.+.45*fine.x+.45*grain.x)*(.8+.4*B.w);
  stone=mix(stone,vec3(.070,.080,.044),.5*smoothstep(.15,.7,relief(w+220.,330.).x)*(1.-wet));
  float sh=shadeOn(p);
  float open=1.-.86*sh;
  float day=1.+1.25*uDawn;
  vec3 c=stone*(.10+(1.5*nl+.7*sheet*sheet)*reach*open*day);
  c+=vec3(.62,.66,.61)*pow(max(0.,dot(n,normalize(uSun+vec3(0.,0.,1.)))),30.)*wet*(.20+.32*uDawn)*reach*open;
  c*=(1.-.72*crack)*(1.-.55*deep);
  // Calm and dark behind the texts, one large soft area.
  float quiet=smoothstep(0.,uPhone>.5?60.:150.,g.x);
  vec2 far=max(vec2(0.),abs(p-uInk.xy-uInk.zw*.5)-uInk.zw*.5);
  c*=mix(.30,1.,quiet)*mix(.62,1.,smoothstep(0.,130.,length(far)));
  float f=smoke(p)*smoothstep(4.,uPhone>.5?40.:120.,g.x)*mix(smoothstep(0.,60.,length(far)),1.,step(.5,uPhone));
  vec3 air=sky(p);
  c=mix(c,air*(1.+.10*uDawn),f);
  // The title: painted letters standing on the rungs.
  vec2 t=title(p);
  float under=logoAt(t-vec2(-7.,9.)*(uInk.z/470.),6.).a;
  c*=1.-.72*under;
  vec4 l=logoAt(t,.6);
  float hi=logoAt(t+vec2(1.1,-1.1),.8).a;
  vec3 ink=l.rgb/max(l.a,.01);
  ink=ink*(1.02+.10*uDawn)+vec3(.12)*(1.-hi);
  // A little of the rope's shadow and wet at their feet.
  ink*=1.-.28*smoothstep(.0,.5,sh);
  c=mix(c,ink,l.a);
  // The page's own ground at the lower edge, and the still where the smoke has become its sky.
  float cover=uPhone>.5?smoothstep(uLand.z,uLand.w,p.y):1.-smoothstep(uLand.z,uLand.w,p.x);
  if(uPhone<.5) cover*=mix(1.,smoothstep(-2.,mix(46.,30.,uNarrow),g.y),max(smoothstep(uLand.x-60.,uLand.x,p.x),uNarrow));
  float foot=smoothstep(uSize.y,uSize.y-90.,p.y);
  c*=mix(.12,1.,foot);
  return vec4(c,max(cover*mix(.0,1.,smoothstep(uSize.y,uSize.y-40.,p.y)),l.a));
}`;

export const SKIN = `${SHARED}
vec4 skin(vec3 at,vec3 along3,vec2 look,vec2 uv){
  vec2 p=vec2(gl_FragCoord.x,uHigh-gl_FragCoord.y)/uPx;
  vec2 g=texture(uRoom,p/uSize).rg;
  vec2 t=normalize(along3.xy),q=vec2(-t.y,t.x);
  float R=look.y,v=look.x,kind=floor(uv.y+.001),way=uv.x/R;
  float PI=3.14159;
  // Three strands wound round each other: at the outline each one bulges.
  float lay=7.4,e=sign(v)*PI*.5;
  float fe=fract(3.*(way/lay+e/(2.*PI)))*2.-1.;
  float edge=.80+.20*sqrt(max(0.,1.-fe*fe*.92));
  float rough=(relief(vec2(uv.x*1.3,uv.y*900.+v*9.),90.).x)*.05;
  edge+=rough;
  float in_=(edge-abs(v))*R;
  // Loose fibres stand off it.
  float hair=smoothstep(.62,.80,noise(vec2(uv.x*.55+v*2.2*sign(v),uv.y*300.+sign(v)*7.)))*smoothstep(1.5,.9,abs(v))*.55;
  float a=max(smoothstep(-.55,.55,in_*uPx*.8),hair*smoothstep(.45,.6,noise(vec2(uv.x*1.9-abs(v)*5.,uv.y*77.))));
  // Water hangs from the rungs, a drop here and there.
  float cell=floor(uv.x/17.),own_=hash(vec2(cell,floor(uv.y*200.))),hangs=step(.5,kind)*step(kind,1.5)*step(.52,own_);
  float br=R*(.19+.17*fract(own_*7.)); vec2 bq=vec2(uv.x-(cell+.3+.4*fract(own_*13.))*17.,v*R-(edge*R+br*.35)); bq.y*=bq.y<0.?.62:1.;
  float bead=hangs*smoothstep(br+.5,br-.5,length(bq));
  a=max(a,bead*.95);
  // The sling: heavy canvas, two seams, creases across.
  float cloth=step(3.5,kind),cy=v*R,ce=R*1.32+relief(vec2(uv.x,uv.y*300.),120.).x*1.1;
  a=mix(a,smoothstep(-.6,.6,(ce-abs(cy))*uPx*.8),cloth);
  if(a<.02) discard;
  float x=clamp(v/edge,-1.,1.),ang=asin(x*.995);
  float turn=way/lay+ang/(2.*PI);
  float f=fract(3.*turn)*2.-1.;
  vec3 T=vec3(t,0.),Q=vec3(q,0.);
  vec3 nc=Q*sin(ang)+vec3(0.,0.,1.)*cos(ang),around=Q*cos(ang)-vec3(0.,0.,1.)*sin(ang);
  vec3 over=normalize(T/lay+around/(2.*PI)),lie=normalize(T/(2.*PI)-around/lay);
  float k=.93*f;
  vec3 n=nc*sqrt(max(.05,1.-k*k))+over*k;
  // Yarns in a strand, and fibres in a yarn.
  float strand=floor(3.*turn),down=(way*.76-ang*.64)*R;
  float yarn=noise(vec2(f*4.5+strand*13.,down*.055)),fibre=noise(vec2(f*13.+strand*31.,down*.16+uv.y*50.));
  n=normalize(n+over*((yarn-.5)*.55+(fibre-.5)*.75));
  float open=mix(litAt(at+vec3(0.,0.,R*cos(ang)+3.)),1.,.62*smoke(p));
  float nl=max(0.,dot(n,uSun)),up=.5-.5*n.y;
  vec3 h=normalize(uSun+vec3(0.,0.,1.));
  float groove=smoothstep(1.,.62,abs(f));
  float soaked=.45+.55*smoothstep(-.4,.4,relief(p*vec2(1.,.6)+uv.y*400.,300.).x);
  vec3 hemp=mix(vec3(.170,.130,.080),vec3(.058,.045,.029),soaked)*(.62+.55*fibre+.25*yarn);
  float day=1.+.75*uDawn;
  float reach=uPhone>.5?.85:mix(.42,1.,smoothstep(0.,uLand.x+40.,p.x));
  vec3 c=hemp*(.10+.13*up+1.75*nl*open*reach*day)*mix(.30,1.,groove);
  c+=vec3(.80,.86,.80)*(pow(max(0.,dot(n,h)),30.)*(.20+.40*soaked)*open+pow(max(0.,dot(normalize(nc+n*.7),h)),90.)*(.35+1.1*soaked)*open+.11*pow(1.-max(0.,nc.z),2.)*smoothstep(-.3,.8,dot(nc,uSun)))*reach*day*groove;
  c*=mix(.42,1.,open);
  vec4 crease=relief(vec2(uv.x*2.3,cy*.7)+40.,85.);
  float weave=sin(uv.x*2.6)*sin(cy*2.6),seam=smoothstep(1.3,.4,abs(abs(cy)-ce+4.))*step(.42,fract(uv.x/5.));
  vec3 cn=normalize(vec3(q*(v*.75)+t*crease.y*1.7+q*crease.z*.7,1.));
  vec3 canvas=vec3(.082,.086,.048)*(1.+.12*weave+.35*crease.x)*(.22+1.6*max(0.,dot(cn,uSun))*day)*mix(1.,.55,seam);
  canvas+=vec3(.5,.54,.5)*pow(max(0.,dot(cn,h)),24.)*.10;
  c=mix(c,canvas*mix(.6,1.,smoothstep(0.,2.5,ce-abs(cy))),cloth);
  float lens=smoothstep(.9,.1,length(bq/br-vec2(.1,.35)))*.55+smoothstep(.42,.12,length(bq/br-vec2(.28,-.35)));
  c=mix(c,vec3(.022,.026,.022)+vec3(.80,.88,.80)*lens*reach*day,bead);
  // Behind the letters it is quiet, and they throw their shadow.
  vec2 ti=title(p); float upright=1.-step(.5,kind);
  vec2 far=max(vec2(0.),abs(p-uInk.xy-uInk.zw*.5)-uInk.zw*.5);
  c*=mix(1.,mix(.40,1.,smoothstep(0.,80.,length(far))),upright);
  c*=1.-.6*logoAt(ti-vec2(-5.,7.)*(uInk.z/470.),5.).a*upright;
  a*=1.-(1.-step(2.5,kind))*logoAt(ti,.6).a;
  c*=mix(.26,1.,smoothstep(0.,uPhone>.5?30.:70.,g.x));
  // The smoke stands also before the rope, thicker the farther out; the line hangs near us.
  float line=step(2.5,kind);
  float veil=smoke(p)*mix(.13,.05,line);
  if(uPhone>.5) veil=mix(.12,.5,smoothstep(uLand.y,uLand.x-60.,p.y))*(1.-.6*line);
  c=mix(c,sky(p),veil*smoothstep(4.,90.,g.x));
  // The two men stand before all of it.
  vec3 pic=still(p,1.6); float pale=dot(pic,vec3(.3,.6,.1));
  float men=smoothstep(3.,-9.,g.y),fringe=smoothstep(16.,4.,g.y)*smoothstep(.33,.22,pale);
  float gone=uPhone*smoothstep(uStillAt.y+uStillAt.w*.62,uStillAt.y+uStillAt.w*.84,p.y);
  a*=1.-max(men,fringe)*(1.-gone);
  c*=mix(.1,1.,smoothstep(uSize.y,uSize.y-90.,p.y)); a*=smoothstep(uSize.y,uSize.y-24.,p.y);
  return vec4(c,a);
}`;

/** Drops: a small lens that is dark at the rim and pale in the middle, drawn out by its fall. */
export const DROP = `
vec4 bit(vec2 q,vec3 look,vec3 n){
  float d=length(q*vec2(look.y,1.));
  float a=smoothstep(1.,.72,d)*look.z;
  float core=smoothstep(.75,.1,length((q-vec2(.06,.25))*vec2(look.y,1.15)));
  vec3 c=mix(vec3(.30,.32,.30),vec3(.90,.94,.90),core);
  return vec4(c*a,a);
}`;
