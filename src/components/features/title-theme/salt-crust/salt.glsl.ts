/** Old trails across the plain that the shader's uniform holds. */
export const MOST_TRAILS = 6;

/**
 * A salt plain seen from a height, in low light from behind: a thin white crust in plates, red earth under it. Wherever it
 * is torn (old trails, the hand, the letters) the red lies open and its powder hangs in the air and on the white.
 */
export const MATERIAL = `
const vec3 RED=vec3(.30,.0085,.006);

/** The picture's own salt, carried on past its edge: the same rows, so the same distance, from two places without anybody in them. */
vec3 plain_(vec2 v,float pick,vec2 bend){
  vec2 a,b;
  if(uPhone>.5){
    float down=abs(fract((v.y-1.)*.62)*2.-1.); a=vec2(.02+.33*abs(fract(v.x*.72+.1)*2.-1.),.74+.25*down); b=vec2(.62+.24*abs(fract(v.x*.9+.35)*2.-1.),.76+.23*down);
  } else {
    a=vec2(.004+.35*(1.-abs(fract(-v.x/.70+.5)*2.-1.)),v.y); b=vec2(.62+.24*abs(fract(-v.x/.52+.2)*2.-1.),v.y);
  }
  vec2 at=uStillAt.xy,by=uStillAt.zw;
  return mix(still(at+(a+bend)*by,0.),still(at+(b+bend)*by,0.),pick);
}
/** Css px to the two of them, each for himself, with his feet. */
float them(vec2 p){
  vec2 a=uStillAt.xy,b=uStillAt.zw; float d=1e4;
  for(int i=ZERO;i<2;i++){vec2 m=a+(i==0?vec2(.417,.475):vec2(.560,.585))*b,n=a+(i==0?vec2(.411,.548):vec2(.571,.683))*b,e=n-m; d=min(d,length(p-m-e*clamp(dot(p-m,e)/dot(e,e),0.,1.)));}
  return d-.0165*b.x;
}
vec4 material(Surface s){
  vec2 p=s.p; float k=uK;
  // The plain, one unit = 1 css px at the lower edge. uCam: vanishing point, ground height on the screen, how steeply we look.
  float dy=max(p.y-uCam.y,1.5),z=uCam.z/dy; vec2 w=vec2((p.x-uCam.x)*z,uCam.w*z);
  vec4 big=relief(w,1500.*k),mid=relief(w+vec2(311.,77.),420.*k),fine=relief(p*vec2(1.,1.7)+vec2(40.,9.),150.*k),grit=relief(p*vec2(1.,1.5)+17.,61.*k),air1=relief(p+vec2(uTime*9.,uTime*5.),420.*k),air2=relief(p+vec2(91.-uTime*14.,uTime*11.),130.*k);
  // Over the horizon there is no plain to be uneven.
  float ground=smoothstep(-1.,2.,p.y-uCam.y); big*=ground; mid*=ground;
  vec4 plate=relief(w+vec2(7.,3.),1150.*k);
  vec2 v=(p-uStillAt.xy)/uStillAt.zw;
  float mine=1.-smoothstep(.02,.24,v.x+big.x*.05+mid.x*.05+fine.x*.02); if(uPhone>.5) mine=smoothstep(.62,.98,v.y+mid.x*.08+fine.x*.04);
  float box; {vec2 b=abs(p-uInk.xy-uInk.zw*.5)-uInk.zw*.5; box=length(max(b,0.))+min(max(b.x,b.y),0.)+(big.x*50.+mid.x*26.)*k;}
  float block; {vec2 b=abs(p-uBlock.xy)-uBlock.zw; block=length(max(b,0.))+min(max(b.x,b.y),0.);}

  // Where the crust is gone: x how open, powder: red dust lying on the white beside it.
  float specks=noise(p*uView.z*.62)*.6+noise(p*uView.z*.27+9.)*.4;
  float rough=mid.x*.5+fine.x*.6+grit.x*.35,open=0.,powder=0.,deep=0.,groove=0.; vec2 line=vec2(w.x*.5,w.y*.5);
  for(int i=ZERO;i<${MOST_TRAILS};i++){
    vec4 t=uTrail[i]; if(t.y<=0.) continue;
    if(z>8.5) continue;
    float way=(w.x-t.x-t.z*sin(w.y*.0021+t.x)-t.z*.4*sin(w.y*.006+t.x*3.)),half_=t.y*(1.+.35*mid.x+.25*big.x),e=abs(way)-half_+(rough*7.+(specks-.5)*7.+big.x*5.)*k,side_=clamp(way/half_,-1.,1.);
    float o=smoothstep(1.6*k,-1.6*k,e)*smoothstep(-.95,-.3,big.x+t.w)*smoothstep(8.5,6.,z);
    open=max(open,o); deep=max(deep,o*smoothstep(0.,-half_*.8,e)); groove+=o*side_; line=mix(line,vec2(way,w.y*.09),o);
    powder=max(powder,exp(-max(e,0.)/(t.y*(1.9+1.5*mid.x)))*t.w*smoothstep(8.5,5.,z));
  }
  float torn=-s.press+rough*2.4;
  open=max(open,smoothstep(2.4,4.2,torn)); deep=max(deep,smoothstep(4.,9.,torn));
  powder=max(powder,max(smoothstep(.15,2.6,s.press*(1.+rough))*.95,smoothstep(.2,2.6,-s.press)));
  float near=smoothstep(26.*k,4.*k,s.ink);
  powder*=1.-.8*near*(1.-s.fresh);
  // Powder is many small specks, thick beside the trail and single ones farther out.
  powder=clamp(powder*(.85+.5*fine.x),0.,1.); powder=mix(powder*powder,smoothstep(1.-powder*1.05,1.12-powder*.9,specks),.72);

  // The letters: the crust is broken out of them, clean.
  float cut=s.ink+(fine.x*.35+grit.x*.3)*min(1.,uInk.z/420.),letter=smoothstep(1.2,-.4,cut);
  // The third click: everything is blown off, only the letters keep their salt.
  float front=length((p-uFlood.xy)*vec2(1.,1.25))-uFlood.z+(air1.x*60.+mid.x*30.+air2.x*26.)*k,over=smoothstep(14.*k,-10.*k,front);
  over*=smoothstep(-16.*k,16.*k,uBack-p.x+(mid.x*34.+air2.x*30.+grit.x*18.)*k);
  over*=smoothstep(7.5,3.2,z);
  // Red letters in the white; across an open trail they are the deeper cut, dark; without any salt around they are what is left of it.
  float turned=over;

  // White: the picture's own, with thin red cracks where the crust has dried into plates.
  float crack=smoothstep(.075,.015,plate.a+fine.x*.04)*smoothstep(-.1,.35,big.x+.3*mid.x)*(1.-smoothstep(1.8,4.5,z))*(1.-near);
  float lightness=smoothstep(-.35,1.75,dot(normalize(vec3(-(big.yz*20.+mid.yz*13.+fine.yz*5.),1.)),uSun)/uSun.z);
  vec3 real=still(p,0.),salt=real;
  if(mine>.001){
    vec3 own=plain_(v,smoothstep(-.12,.12,big.x*.6+mid.x*.35+smoothstep(.44,.36,v.y)*(1.-uPhone)),vec2(mid.x,fine.x)*.006);
    float sunny=smoothstep(170.*k,-30.*k,box);
    own=mix(own,still(vec2(uStillAt.x+uStillAt.z*(.3+.2*mid.x),p.y),40.),.72*smoothstep(.34,.17,v.y)*(1.-uPhone));
    float grey=dot(own,vec3(.3,.6,.1)); own=mix(own,vec3(.74,.70,.57)*(.56+.58*smoothstep(.02,.55,grey)),sunny*.78);
    own*=mix(1.15,.66,smoothstep(uStillAt.x,uStillAt.x-uStillAt.z*.62,p.x)*(1.-sunny))*mix(1.,1.12+.10*lightness,sunny);
    salt=mix(real,own,mine);
  }
  salt=mix(salt,RED*(.35+.5*lightness),crack*.8*mine);
  salt=mix(salt,salt*vec3(.80,.085,.06)+vec3(.045,.002,.002),clamp(powder,0.,1.)*.92);

  // Red: loose earth, darker where it is deep, the broken edge of the crust throws a thin shadow into it.
  float soil=dot(normalize(vec3(-(mid.yz*9.+fine.yz*6.+grit.yz*2.2+s.slope*.9),1.)),uSun)/uSun.z;
  vec4 rut=relief(line+vec2(13.,5.),84.*k);
  vec3 earth=mix(vec3(.085,.0022,.0024),vec3(.44,.020,.012),clamp(.34+.30*soil+.42*rut.x+.22*grit.x+.35*(specks-.5)-.30*deep*(1.-letter)-.22*clamp(groove,-1.,1.)*sign(uSun.x)*(1.-letter),0.,1.));
  earth=mix(earth,vec3(.55,.50,.42)*(.6+.6*lightness),smoothstep(.80,.88,specks+.10*fine.x)*(1.-deep)*(1.-letter)*.8); earth=mix(earth,vec3(.27,.006,.006)*(1.+.25*mid.x+.25*grit.x),letter*.75);
  // Edges of the letters: one side in the shadow of the crust, on the other its broken white edge in the light.
  vec2 to=normalize(uSun.xy+vec2(1e-4))*min(2.6,uInk.z*.0048);
  float lip=letter*smoothstep(-1.,1.4,inkAt(p+to)-.5),bright=letter*smoothstep(-.9,1.1,inkAt(p-to*.8)-.5);
  earth*=1.-.72*lip*(1.-turned); earth=mix(earth,vec3(.86,.78,.62)*(.75+.35*grit.x),bright*.5*(1.-turned));
  float wall=clamp(dot(s.slope,uSun.xy),-1.,1.); salt*=1.+.5*wall;
  vec3 pale=vec3(.86,.80,.67)*(.72+.34*lightness)*(1.-.30*letter*smoothstep(-3.5,0.,cut));
  // Out in the picture the red lies on its own ground, with its shadows and wrecks.
  float tone=dot(real,vec3(.3,.6,.1)); earth=mix(earth,mix(vec3(.02,.002,.002),vec3(.62,.035,.02),smoothstep(.0,.62,tone))*(.8+.5*specks),(1.-mine)*over*(1.-letter)*.85);
  earth=mix(earth,vec3(.030,.0012,.0016),letter*open*(1.-over)*.92);
  vec3 c=mix(mix(salt,earth,max(open,letter)),mix(earth,pale,letter),turned);
  // Its front is one roller of powder.
  float roll=exp(-pow((front+18.*k)/(46.*k),2.))*step(.5,uFlood.z)*smoothstep(-.7,.5,air2.x+air1.x)*(1.-letter*.55);
  c=mix(c,vec3(.62,.085,.05)*(.75+.5*air2.x+.35*air1.x),clamp(roll,0.,1.)*.9);

  // Powder in the air above a fresh trail: the mark looked up from its foot, higher and higher.
  float cloud=0.;
  if(uFieldAt.y>.5) for(int i=1+ZERO;i<7;i++){
    float up=float(i)*(7.+dy*.05)*k; vec2 q=p+vec2(air2.x*up*.5,up+air1.x*up*.4);
    if(q.x<uMarks.x||q.y<uMarks.y||q.x>uMarks.z||q.y>uMarks.w) continue;
    cloud=max(cloud,fieldAt(q).y*(1.-float(i)/7.5)*smoothstep(float(i)*.09-.55,.45,air2.x*.55+air1.x*.5+.2));
  }
  cloud*=1.-.85*letter;
  c=mix(c,vec3(.56,.055,.035)*(.55+.75*smoothstep(-.6,.8,air2.x-air2.z*4.)),clamp(cloud*1.25,0.,.92));

  // Dusk lies on the foreground: the texts stand in it.
  float dusk=smoothstep(-34.*k,180.*k,block+big.x*30.*k);
  c*=mix(vec3(.10,.115,.14),vec3(1),mix(dusk,1.,letter*.6));
  // Haze: the picture's own dust goes on over the horizon.
  vec3 sky=still(vec2(max(p.x,uStillAt.x+uStillAt.z*.045),p.y),60.)*(1.+.22*air1.x*mine);
  sky=mix(sky,still(p,0.),smoothstep(.02,.2,v.x));
  sky*=mix(1.,.42,smoothstep(uStillAt.x,uStillAt.x-uStillAt.z*.6,p.x));
  c=mix(c,sky,mine*(1.-ground*smoothstep(-6.,70.*k,p.y-uCam.y)));

  float reach=max(max(open,powder*.9)*ground*step(.0,p.y-uCam.y-4.),max(cloud,max(over*.0,roll)));
  float need=uPhone>.5?0.:smoothstep(60.*k,0.,min(s.ink,block));
  float a=max(max(mine,need*ground),max(reach,max(letter,over*ground)*step(0.,p.y-uCam.y)));
  // They stand in it: around them only what is dark, or one of their two lights, is theirs.
  float theirs=smoothstep(3.,-2.,them(p))*max(smoothstep(.17,.06,tone),max(smoothstep(1.35,1.7,real.r/(real.g+.02)),smoothstep(1.12,1.35,real.b/(real.r+.02))));
  return vec4(c,a*(1.-theirs));
}`;
