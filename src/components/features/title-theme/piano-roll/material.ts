/** Most holes a visitor's hand can leave at once. */
export const MOST_HOLES = 56;

/** A roll of old paper with music punched in it, lit from behind by the picture's own low sun, running over a brass rod. */
export const MATERIAL = `
float letter(vec2 p){
  vec2 u=(p-uInk.xy)/uInk.zw,on=step(vec2(0),u)*step(u,vec2(1));
  float a=textureLod(uLogo,u,0.).a*on.x*on.y,k=max(1.,uInk.z*uView.z/float(textureSize(uLogo,0).x));
  return clamp((a-.5)*k+.5,0.,1.);
}
/** The picture; where it ends it goes on as its own mirror. */
vec3 sky(vec2 p,float blur){
  vec2 u=(p-uStillAt.xy)/uStillAt.zw; u.y=mix(u.y,.3+.32*u.y,uPhone);
  // Folded to and fro over the strip of sky before the first horse: no rider comes into the mirror.
  if(u.x<0.){ float d=-u.x*.62,n=floor(d/.13); d-=n*.13; u.x=mod(n,2.)<.5?d:.13-d; u.y+=.035*(n+d/.13); }
  return still(uStillAt.xy+u*uStillAt.zw,blur);
}
/** The evening further west: the pink and gold clouds from the far side of the picture, beside the last horse. \`d\` css px from the sheet's edge. */
vec3 west(vec2 p,float d,float ground,float blur){
  float x=d*.46/uStillAt.z,n=floor(x/.19); x-=n*.19; x=mod(n,2.)<.5?x:.19-x;
  vec2 u=vec2(.8+x,(p.y-uStillAt.y)/uStillAt.w); u.y*=min(1.,.6*uStillAt.w/max(ground-uStillAt.y,1.));
  return still(uStillAt.xy+u*uStillAt.zw,blur);
}
/** Css px to the nearest slot of the music at column c, y along the roll. The roll is a loop: it repeats after uRoll.y. */
float music(float x,float y){
  float g=uGrid.x,t=uGrid.y,c=floor(x/g),many=uGrid.z,dx=abs(x-(c+.5)*g),best=99.;
  float k0=floor(y/t);
  for(int i=ZERO;i<4;i++){
    float k=k0-float(i),q=mod(k,many),bar=floor(q/6.),h=hash(vec2(c+3.,q+17.)),root=floor(hash(vec2(bar,5.))*7.);
    float pc=mod(c+root,12.);
    float voice=c<uGrid.w*.3?.34:c<uGrid.w*.62?.17:.26;
    bool chord=pc<.5||abs(pc-4.)<.5||abs(pc-7.)<.5;
    float on=chord?step(h,voice):step(h,.012);
    float len=c<uGrid.w*.3?t*(.7+2.6*fract(h*71.)):t*(.35+1.3*fract(h*53.)*fract(h*53.));
    // Runs up and down the keys.
    float line=floor(uGrid.w*(.56+.3*sin(q*.42+bar*.7))+(mod(q,2.)*3.));
    if(hash(vec2(bar,31.))>.34&&abs(c-line)<.5){ on=1.; len=t*.55; }
    len=min(len,t*3.2);
    // None is cut in two by the title.
    float a=k*t+3.,lo=mod(a-uInk.y-uInk.w*.5+uRoll.y*.5,uRoll.y)-uRoll.y*.5,hi=lo+len,band=uInk.w*.5+13.;
    if((hi>-band&&lo<band)||hi>uRoll.y-band) on=0.;
    float far=y-clamp(y,a,a+len);
    if(on>.5) best=min(best,length(vec2(dx,far))-uGrid.x*.29);
  }
  return best;
}
/** The hand's own holes. */
float mine(float x,float y,out float much){
  float c=floor(x/uGrid.x),dx=abs(x-(c+.5)*uGrid.x),best=99.; much=0.;
  for(int i=ZERO;i<${MOST_HOLES};i++){
    vec4 h=uHoles[i];
    if(h.w<=0.||abs(h.x-c)>.5) continue;
    float at=mod(y-h.y+uRoll.y*.5,uRoll.y)-uRoll.y*.5,far=at-clamp(at,-h.z,h.z);
    float d=length(vec2(dx,far))-uGrid.x*.31*min(1.,h.w*3.);
    if(d<best){ best=d; much=min(1.,h.w*2.); }
  }
  return best;
}
vec3 brass(vec3 n,vec3 env){
  float up=.5-.5*n.y; vec3 c=vec3(.78,.47,.17)*(.05+.5*pow(up,3.)*env+.9*exp(-pow((n.y+.42)*6.,2.))*env+.25*exp(-pow((n.y-.7)*7.,2.)));
  return c;
}
vec4 material(Surface s){
  vec2 p=s.p; float right=uSheet.x,top=uSheet.y,rod=uSheet.z,edge=uSheet.w,L=uRoll.y;
  vec4 big=relief(p+vec2(0,-uRoll.x),620.),mid=relief(p*vec2(1.,.8)+vec2(41.,-uRoll.x*.8),190.),fibre=relief((p+vec2(0,-uRoll.x))*vec2(1.,2.6)+13.,120.),cloud=relief((p+vec2(9.,-uRoll.x)),260.);
  vec4 fine=relief((p+vec2(0,-uRoll.x))*vec2(3.1,.8)+77.,150.);
  float wave=relief(vec2(p.y*1.3-uRoll.x,40.),400.).x;
  float y=p.y-uRoll.x,mid0=uInk.y+uInk.w*.5;
  // The nearest copy of the title on the roll; in full run it stands still like a spoke of a fast wheel.
  float off=mod(p.y-uRoll.x-mid0+L*.5,L)-L*.5;
  vec2 q=vec2(p.x,mid0+off);
  float far=mod(off-(p.y-mid0)+L*.5,L)-L*.5;
  float body=max(letter(q)*(1.-uStrobe),letter(p)*uStrobe),ink=mix(inkAt(q),s.ink,uStrobe);
  // How far the sheet reaches; its cut edge is not quite straight.
  float side=right+1.2*wave+.5*fibre.x-p.x;
  float tear=edge+uTorn*(9.*big.x+7.*mid.x+3.*fibre.x+14.*sin(p.x*.011+2.));
  float sheet=clamp(side*uView.z+.5,0.,1.)*clamp((p.y-top)*uView.z+.5,0.,1.);
  float whole=uPhone>.5?1.:smoothstep(rod-1.,rod+1.,p.y);
  sheet*=max(clamp((tear-p.y)*uView.z+.5,0.,1.),uPhone>.5?0.:whole);

  // Behind it: the evening, brightest low down where the sun goes under; the land below the rod is dark.
  vec2 to=(p-uSunAt.xy)*vec2(1.,1.25); float sd=length(to);
  float day=uPhone>.5?smoothstep(uInk.y+uInk.w+30.,uInk.y+uInk.w-4.,p.y):1.-smoothstep(rod-8.,rod+16.,p.y);
  vec3 air=sky(p,2.),soft=sky(p,70.);
  vec3 hot=vec3(1.,.66,.27)*(1.5*exp(-sd/70.)+.5*exp(-sd/230.));
  vec3 behind=air*1.05+hot*.8;
  vec3 bare=mix(vec3(.02,.009,.006)+air*.05,behind,day);

  // Holes: music, the hand's own, the title.
  float quiet=smoothstep(uInk.w*.5+9.,uInk.w*.5+15.,mix(abs(off),abs(p.y-mid0),step(.3,uStrobe)))*step(floor(p.x/uGrid.x),uGrid.w-3.5);
  float notes=music(p.x,y); float own; float m=mine(p.x,y,own);
  float blurred=uStrobe;
  float slot=inside(notes)*quiet*mix(1.,.0,blurred);
  float streak=blurred*quiet*smoothstep(.62,.95,hash(vec2(floor(p.x/uGrid.x),4.)))*inside(abs(p.x-(floor(p.x/uGrid.x)+.5)*uGrid.x)-uGrid.x*.27)*(.55+.45*noise(vec2(floor(p.x/uGrid.x)*7.,y*.004)));
  float hand=inside(m)*smoothstep(4.,8.,side)*mix(smoothstep(0.,14.,s.text),1.,day);
  // On the phone the holes among the texts stay dark.
  float seen=mix(1.,smoothstep(4.,16.,s.text)*.8,uPhone);
  slot*=seen;

  // The paper: thin, cloudy when light comes through it, a little wavy, browner towards its edge.
  vec2 bend=big.yz*vec2(13.,20.)+mid.yz*.8+fibre.yz*.28+vec2(0.,.05*cos(p.y*.02))+s.slope*1.1;
  float curl=smoothstep(26.,0.,side);
  bend.x+=curl*.8;
  vec3 n=normalOf(bend);
  float thin=1.+.07*cloud.x+.1*fibre.x+.03*mid.x+.13*fine.x+.05*big.x;
  vec3 stock=vec3(.8,.53,.37);
  float lift_=mix(1.,smoothstep(rod+30.,rod-250.,p.y),1.-uPhone);
  vec3 through=(mix(soft,vec3(dot(soft,vec3(.33))),.3)*vec3(.27,.25,.2)*(.42+.95*lift_)+hot*.12)*stock*thin*mix(.16,1.,day);
  float graze=max(0.,dot(n,normalize(vec3(.75,-.35,.32))));
  vec3 paper=through+stock*vec3(1.,.8,.68)*(.014+.05*graze*mix(.35,1.,smoothstep(right-520.,right,p.x)))*mix(.45,1.,day)*(1.+.08*fibre.x+.08*fine.x);
  // What the holes' light does to the paper round them.
  float near=min(notes+(1.-quiet)*40.,99.);
  vec3 glow=vec3(1.,.55,.22);
  paper+=glow*stock*day*seen*(.12*exp(-max(near,0.)/2.4)*(1.-blurred)+.13*exp(-max(ink,0.)/3.)+.07*exp(-max(ink,0.)/22.));
  paper+=glow*stock*own*.3*exp(-max(m,0.)/3.5);
  // Print: a dotted line that wanders over the keys, a rule at the margin.
  float wander=uGrid.w*uGrid.x*(.5+.17*sin(y*6.2832/L)+.07*sin(y*18.85/L+1.)),dash=step(.42,fract(y/9.));
  paper*=1.-.5*quiet*dash*inside(abs(p.x-wander)-1.)*vec3(.55,1.3,1.4);
  paper*=1.-.35*inside(abs(side-12.)-.5)*step(.3,fract(y/L*36.));
  // Dents of the hand, the rod's pressure and shadow.
  paper*=clamp(1.+s.press*.02,.6,1.3);
  float under=(p.y-rod);
  if(uPhone<.5) paper*=1.-.6*exp(-pow(max(0.,under-3.)/9.,2.))*step(0.,under)-.35*exp(-pow(min(0.,under+4.)/7.,2.))*step(under,0.);
  else paper*=1.-.7*exp(-max(0.,under)/7.);
  // The cut edge has a thickness that catches the sun.
  paper+=vec3(1.,.62,.36)*(.5*smoothstep(1.6,.2,side)+.1*curl*curl)*mix(.12,1.,day)*(.7+.5*fibre.x);
  paper+=vec3(1.,.7,.45)*uTorn*.55*smoothstep(3.5,0.,tear-p.y)*step(p.y,rod);

  vec3 light=mix(bare*bare*1.25+hot*.35,vec3(1.,.86,.7),.12*day);
  vec3 c=mix(paper,light*mix(.12,1.,day),slot);
  c=mix(c,behind*1.1,streak*day*.75);
  c=mix(c,mix(vec3(1.,.5,.2)*.5,vec3(1.,.86,.6),day)*seen,hand*own);
  // The title is cut out: full light, a little cooler far from the sun.
  vec3 fire=mix(vec3(1.,.74,.58),vec3(1.,.95,.8),exp(-sd*sd/90000.))*1.05;
  float there=mix(1.-smoothstep(uInk.y+uInk.w+10.,uInk.y+uInk.w+34.,p.y),1.-smoothstep(uInk.y+uInk.w,uInk.y+uInk.w+10.,p.y),uPhone);
  there*=mix(1.,smoothstep(rod+1.,rod+8.,p.y),uPhone);
  c=mix(c,fire*max(there,.004),body*mix(max(there,.4),there,uPhone));
  c+=vec3(1.,.8,.5)*.1*smoothstep(1.4,0.,abs(ink-.6))*there;

  // Without the sheet the picture's own evening goes on behind it: at the sheet's edge it is the still itself, further left
  // it sinks into a deeper pink and gold. The cut-out letters hang there dark for a moment.
  float gone=right-p.x,over_=max(uPhone,smoothstep(4.,min(400.,right*.68),gone+30.*mid.x)*smoothstep(-2.,46.,s.people));
  vec3 dusk=west(p,gone,uPhone>.5?uInk.y+uInk.w+30.:rod,2.),wide=west(p,gone,uPhone>.5?uInk.y+uInk.w+30.:rod,70.);
  dusk*=min(1.,.42/max(dot(wide,vec3(.3,.5,.2)),.05))*mix(vec3(1.),vec3(.98,.86,.86),smoothstep(120.,560.,gone));
  dusk+=vec3(1.,.46,.14)*(.14*exp(-sd/90.)+.1*exp(-sd/260.));
  // On the phone it is dark again before the first line of text.
  vec3 open=mix(air,dusk,over_); open=mix(open,open*.03+vec3(.02,.009,.006),uPhone*smoothstep(uInk.y+uInk.w-2.,uInk.y+uInk.w+10.,p.y));
  // Dark letters; the few that hang before a dark horse keep the light.
  float before=smoothstep(.2,.09,dot(soft,vec3(.3,.5,.2)))*smoothstep(26.,-6.,s.people)*(1.-uPhone);
  open=mix(open,mix(vec3(.018,.007,.008),vec3(1.,.78,.5),before),letter(p)*.97);
  c=mix(open,c,sheet);

  // Light that comes through the title stands in the dusty air: shafts away from the sun.
  float shaft=0.,j=hash(p*1.7);
  vec2 back=uSunAt.xy-p; float reach=min(1.,150./max(length(back),1.));
  for(int i=ZERO;i<14;i++){ float t=(float(i)+j)/14.; vec2 b=p+back*reach*t; b.y=mid0+mod(b.y-uRoll.x-mid0+L*.5,L)-L*.5; shaft+=smoothstep(1.5,-1.5,inkAt(b))*(1.-t); }
  shaft=shaft/14.*(1.-uStrobe*.6);
  float calm=smoothstep(2.,46.,s.text);
  c+=vec3(1.,.55,.27)*shaft*sheet*(.85+.5*mid.x)*mix(calm*.8,calm*.35,uPhone)*(.35+.65*day);
  // A struck note: a short fan of light.
  vec2 hb=p-uBeat.xy; float hr=length(hb),fan=.6+.4*sin(atan(hb.y,hb.x)*9.+uBeat.x);
  c+=vec3(1.,.66,.32)*uBeat.z*(.5*exp(-hr/26.)+.22*fan*exp(-hr/85.))*mix(.4,1.,calm)*sheet;

  // The rod.
  float r=uPhone>.5?4.5:6.,dy=(p.y-rod)/r,end=right+13.-p.x;
  if(abs(p.y-rod)<13.&&end>-10.){
    float knob=length(vec2(max(0.,-end+1.),p.y-rod))-(r+2.6)*step(-9.,end),bar=max(abs(p.y-rod)-r,-end);
    bool cap=end<9.; float rr=cap?r+2.6:r,d=cap?max(length(vec2(max(0.,3.-end),p.y-rod))-rr,-end-8.):bar;
    float ny=clamp((p.y-rod)/rr,-1.,1.);
    vec3 nn=vec3(0.,ny,sqrt(1.-ny*ny));
    float turn=asin(ny)*rr+uRoll.x,knurl=cap?0.:sin(p.x*1.05+turn*1.1)*sin(p.x*1.05-turn*1.1)*.5;
    vec3 env=mix(vec3(1.,.6,.42),vec3(1.,.8,.5)*1.7,exp(-abs(p.x-uSunAt.x)/170.));
    vec3 metal=brass(normalize(nn+vec3(0.,knurl*.22,0.)),env)*(1.+.25*fibre.x);
    c=mix(c,metal,inside(d)); sheet=max(sheet,inside(d));
  }
  // Beside the sheet the page's own fade is taken off the picture.
  float w=uStillAt.z,fade=uPhone>.5?0.:smoothstep(uFade.y,uFade.x,p.x);
  vec3 shadow=vec3(1.-.5*smoothstep(16.,0.,-side)*step(side,0.)*max(smoothstep(-16.,12.,tear-p.y),uPhone>.5?0.:whole));
  vec3 pic=air*shadow;
  float a=max(sheet,fade); if(p.x<right+1.) a=max(a,1.-.0*sheet);
  if(uPhone>.5) a=step(top,p.y);
  c=p.x>right+.5?mix(pic,c,sheet):c;
  // Texts, the foot of the hero.
  float low=smoothstep(uSize.y-4.,uSize.y-150.,p.y);
  if(uPhone>.5) c*=smoothstep(uSize.y-3.,uSize.y-80.,p.y);
  else { c*=p.x>right+.5?mix(low,1.,sheet*0.):mix(1.,low,smoothstep(rod,rod+40.,p.y)); }
  c*=1.-.45*smoothstep(30.,0.,s.text)*whole*sheet;
  return vec4(c,a);
}`;
