/** Pieces the way out has at most. */
export const MOST_PIECES = 12;

/** Three thin blueprints over a cell's wall. Each shows a part of the plan and of the way out; the light of the way shines through them. */
export const MATERIAL = `
float line(float d,float w){return clamp((w-abs(d))*uView.z+.5,0.,1.);}
float box(vec2 p,vec2 b){vec2 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,q.y),0.);}
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
/** The cell's own wall runs on to the left: folded over the strip the picture shows of it. */
vec3 wall(vec2 p){
  vec2 u=(p-uStillAt.xy)/uStillAt.zw;
  if(u.x<.02){ float d=.02-u.x,n=floor(d/.12); d-=n*.12; u.x=.02+(mod(n,2.)<.5?d:.12-d); u.y=clamp(u.y+.03*sin(n*2.3),.3,.95)*.5+.3; }
  return still(uStillAt.xy+u*uStillAt.zw,1.);
}
/** A cell block: two rows of cells on both sides of a corridor, bunks, doors that open. */
float wing(vec2 p,out float faint){
  vec2 c=vec2(38.,136.); vec2 id=floor(p/c); vec2 q=p-(id+.5)*c;
  float y=abs(q.y),v=0.;
  v=max(v,line(y-63.,1.1)); v=max(v,line(y-59.5,.45));
  float door=step(abs(q.x+4.),8.);
  v=max(v,line(y-19.,1.)*(1.-door));
  v=max(v,line(abs(q.x)-19.,1.)*step(19.,y)*step(y,63.));
  vec2 h=vec2(q.x+12.,y-19.); float r=length(h);
  v=max(v,line(r-16.,.4)*step(0.,h.x)*step(h.y,0.)*step(-15.9,h.y)*.7);
  float bunk=box(vec2(abs(q.x-2.)-7.,y-46.),vec2(4.5,11.)); faint=line(bunk,.4)*.7;
  faint=max(faint,line(q.y,.5)*step(.45,fract(p.x/14.))*.8);
  return v;
}
/** Ducts: pairs of lines that turn at right angles, round valves. */
float ducts(vec2 p,out float faint){
  float g=46.; vec2 id=floor(p/g),q=p-(id+.5)*g; float h=hash(id+11.),v=0.; faint=0.;
  if(h>.8) return 0.;
  if(h<.38){
    // Two bends.
    if(h<.19) q.x=-q.x;
    vec2 a=q.x+q.y<0.?q+g*.5:g*.5-q; float r=max(a.x,a.y); vec2 k=a-g*.5+12.;
    if(k.x>0.&&k.y>0.) r=length(k)+g*.5-12.;
    v=line(abs(r-g*.5)-3.4,.6);
  } else {
    float a=h<.6?q.x:q.y,b=h<.6?q.y:q.x;
    v=line(abs(a)-3.4,.6);
    if(h>.5&&h<.68){ float r=length(q); v=max(v*step(8.,r),line(r-8.,.9)); v=max(v,line(abs(q.x)-abs(q.y),.6)*step(r,8.)); }
    faint=line(b,.35)*step(5.5,abs(a))*step(abs(a),9.);
  }
  return v;
}
/** The ground: a grid, the round watch-tower with its rings and rays, the wall round everything. */
float site(vec2 p,out float faint){
  vec2 t=p-uTower.xy; float r=length(t),R=uTower.z,w=atan(t.y,t.x);
  float v=max(line(r-R,1.2),line(r-R+5.,.5));
  v=max(v,line(r-R*.36,.9)); v=max(v,line(r-R*.18,.6));
  float k=.5236,s=(fract(w/k)-.5)*k*r; v=max(v,line(abs(s)-r*k*.5,.7)*step(R*.36,r)*step(r,R));
  faint=line(r-R*.7,.4)*step(.5,fract(w*9.));
  faint=max(faint,line(r-R-26.,.4)*step(.4,fract(w*7.)));
  vec2 g=abs(fract(p/64.)-.5)*64.; faint=max(faint,line(32.-max(g.x,g.y),.35)*.55*step(R+3.,r));
  return v;
}
/** Small writing no one can read. */
float writing(vec2 p,float seed){
  float row=floor(p.y/9.),y=fract(p.y/9.)*9.,word=hash(vec2(floor(p.x/23.),row+seed));
  float a=hash(vec2(floor(p.x/3.1),row*3.+seed)),b=hash(vec2(floor(p.x/3.1)+9.,row+seed));
  return step(.24,word)*step(1.6,y)*step(y,6.6)*max(step(.4,a)*line(mod(p.x,3.1)-1.5,.4),step(.45,b)*line(y-2.+4.*floor(a*2.),.42));
}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.));}
/** Css px to the way out on one sheet (x), how far along it (y). */
vec2 way(vec2 p,float sheet){
  vec2 best=vec2(99.,0.);
  for(int i=ZERO;i<${MOST_PIECES};i++){
    vec4 w=uWay[i]; vec2 of=uWayOf[i]; if(sheet>-.5&&abs(of.x-sheet)>.5||of.x<-.5) continue;
    vec2 e=w.zw-w.xy; float l=length(e),t=clamp(dot(p-w.xy,e)/(l*l),0.,1.),d=length(p-w.xy-e*t);
    if(d<best.x) best=vec2(d,of.y+t*l);
  }
  return best;
}
vec4 material(Surface s){
  vec2 p=s.p;
  float lamp=length((p-uWindow.xy)*vec2(.8,1.)); // the cell's window is the only daylight
  float day=1./(1.+pow(lamp/uWindow.z,2.));
  vec4 rough=relief(p,420.),fine=relief(p+31.,110.);
  vec3 stone=wall(p);
  bool past=p.x<uStillAt.x+.02*uStillAt.z;
  // Courses of stone, as on the picture's other wall. The way out lies in their joints.
  vec2 st=vec2(uStone.x,uStone.y),o=p-uStone.zw; float row=floor(o.y/st.y); o.x+=mod(row,2.)*st.x*.5;
  vec2 j=abs(fract(o/st)-.5)*st; float joint=min(st.x*.5-j.x,st.y*.5-j.y)+rough.x*1.5+fine.x*.8;
  float mine=smoothstep(.27,.2,(p.x-uStillAt.x)/uStillAt.z);
  vec3 bare=stone*(1.+.5*rough.x+.35*fine.x)*(.9+.5*day)+vec3(.0035,.0055,.0065)*(1.+rough.x+fine.x);
  bare*=.45+.55*smoothstep(.5,3.,joint);
  bare=mix(stone,bare,mine);
  bare+=vec3(.01,.015,.017)*mine*smoothstep(4.5,2.5,joint)*smoothstep(1.5,3.,joint)*day*2.;
  vec3 c=bare;
  // The third go: the stones along the way are gone, the day stands behind them. Between the letters only a crack.
  vec2 whole=way(p,-1.);
  float wide=mix(2.6,15.,smoothstep(8.,44.,s.ink)*(1.-.45*uPhone)),chip=rough.x*2.2+fine.x*1.4;
  // Broken stone: flat breaks, no soft edge.
  vec2 k1=turn(.5)*p/15.,k2=turn(1.1)*p/8.; chip+=(hash(floor(k1))-.5)*7.+(hash(floor(k2)+40.)-.5)*3.5+(fract(k1.x)-.5)*2.;
  float gap=whole.x-wide*uOpen+chip*min(1.,wide*.12),open=step(.01,uOpen)*smoothstep(uOpen*uLong*1.25,uOpen*uLong*1.25-60.,whole.y);
  float inner=way(p+vec2(4.,-5.)*min(1.,wide*.1),-1.).x-wide*uOpen+chip*min(1.,wide*.12);
  vec3 lump=normalOf(rough.yz*9.+fine.yz*2.6);
  c+=vec3(.62,.9,.86)*open*exp(-max(gap,0.)/42.)*(.018+.11*max(0.,dot(lump,normalize(vec3(uWindow.xy-p,90.)))))*(.55+.45*smoothstep(.5,3.,joint));
  vec3 beyond=mix(vec3(.62,.93,.9),vec3(1.,.97,.86),smoothstep(uWindow.x-420.,uWindow.x,p.x))*(.95+.12*rough.x);
  vec3 side=vec3(.1,.15,.15)*(1.+.8*fine.x);
  c=mix(c,mix(side,beyond,inside(inner)),open*inside(gap));

  // The sheets, the lowest first.
  float quiet=mix(.13,1.,smoothstep(3.,20.,s.ink))*mix(.1,1.,smoothstep(2.,38.,s.text));
  float shade=1.,shown=0.; vec2 lit_=vec2(99.,0.); vec3 rays=vec3(0);
  for(int i=ZERO;i<3;i++){
    vec4 at=uAt[i],home=uHome[i]; float f=float(i);
    vec2 h=home.xy+turn(-at.z)*(p-home.xy-at.xy)/at.w;            // the point of the plan that lies here now
    vec2 b=turn(-uTilt[i])*(h-home.xy); float d=box(b,home.zw)*at.w;
    vec4 pr=textureLod(uRelief,(h+f*57.)/300.,1.),pg=textureLod(uRelief,(h*vec2(1.,1.4)+f*91.)/90.,1.);
    d+=(pg.r-.5)*1.6; 
    // A torn corner.
    vec2 cut_=vec2(home.z,-home.w)-b; float dog=(cut_.x*(.7+f*.2)-cut_.y*.9-uDog[i]+(pg.r-.5)*9.); d=max(d,-dog*.7);
    // Its shadow on what lies below.
    vec2 sb=turn(-uTilt[i])*(home.xy+turn(-at.z)*(p-vec2(-5.,7.)*(1.+3.*uLift[i])-home.xy-at.xy)/at.w-home.xy); float sd=box(sb,home.zw);
    c*=1.-.62*smoothstep(12.+30.*uLift[i],-4.,sd)*step(0.,d);
    float on=inside(d);
    if(on<=0.&&d>30.) continue;
    // Folded for a long time in a pocket.
    vec2 fold=vec2(home.z*.5,home.w*.667),k=abs(fract(b/fold+vec2(.5,.0)+.5)-.5)*fold; vec2 sg=sign(fract(b/fold+vec2(.5,.0)+.5)-.5);
    vec2 crease=exp(-k/9.);
    vec2 bend=(pr.gb-.5)*1.5+(pg.gb-.5)*.55+sg*crease*vec2(.42,.36)+s.slope*.55*step(1.5,f);
    vec3 n=normalOf(bend); vec3 from=normalize(vec3((uWindow.xy-p)/max(lamp,1.)*.85,.55));
    float light=max(0.,dot(n,from));
    float worn=max(smoothstep(1.6,.0,k.x+(pg.r-.5)*2.),smoothstep(1.6,0.,k.y+(pg.r-.5)*2.));
    vec3 blue=mix(vec3(.012,.05,.125),vec3(.016,.066,.15),f*.5)*(1.+.35*(pr.r-.5)+.4*(pg.r-.5));
    // What is behind shines through a little.
    vec3 sheet=blue*(.24+(2.1*light+.1)*(day*1.75+.04))*(1.-.16*exp(-min(k.x,k.y)/22.));
    sheet+=vec3(.25,.45,.6)*worn*.09*(.3+light)*(.35+day);
    vec3 v=mix(sheet,c,.3)+rays*.5; rays=vec3(0.);
    vec2 w=way(h,f); float ink,faint;
    if(i==0) ink=site(h,faint); else if(i==1) ink=wing(h-uCells,faint); else ink=ducts(h-uCells*.5,faint);
    // Frame, and in its corner a field with writing.
    vec2 rim=home.zw-9.; float frame=max(line(box(b,rim),.8),line(box(b,rim-3.5),.35));
    vec2 tb=b-vec2(home.z-9.-52.,(i==1?-1.:1.)*(home.w-9.-24.)); float field_=box(tb,vec2(52.,24.));
    if(field_<0.){ ink=max(writing(tb+vec2(46.,20.),f*7.)*step(abs(tb.x),46.)*step(abs(tb.y),19.),line(tb.x-14.,.4)); faint=0.; }
    ink=max(ink,line(field_,.5)); 
    if(box(b,rim)>0.) { ink=0.; faint=0.; }
    float clear=smoothstep(7.,10.,w.x);
    float draw=max(ink,faint*.5)*clear*(1.-.5*worn)*(.72+.5*pg.r);
    draw=max(draw,frame*.8);
    float glow=uTorch.z*exp(-dot(p-uTorch.xy,p-uTorch.xy)/9000.)+uBeam.y*exp(-pow((p.x-uBeam.x+.25*(p.y-uSize.y*.4))/105.,2.));
    v+=vec3(.5,.74,.86)*draw*quiet*(.13+.5*day+.55*glow)*(i==2?1.:.85);
    v+=vec3(.16,.42,.6)*glow*.32*mix(.4,1.,quiet)*(1.+.5*(pr.r-.5));
    // Its piece of the way out: a corridor, two lines, dark while the light does not reach it.
    float lane=line(w.x-6.,.8);
    v+=vec3(1.,.72,.42)*lane*(.16+.3*day)*mix(.35,1.,quiet);
    float onway=step(w.x,40.),reached=smoothstep(uFront+3.,uFront-14.,w.y)*uGlow;
    v+=vec3(1.,.42,.08)*reached*(.42*exp(-w.x/8.)+.12*exp(-w.x/30.))*mix(.55,1.,quiet);
    v=mix(v,vec3(1.,.6,.2)*(1.02+.5*(pg.r-.5)+.3*(pr.r-.5)),reached*clamp((5.2-w.x)*uView.z+.5,0.,1.)*.96);
    v+=vec3(.2,.25,.2)*reached*smoothstep(4.5,0.,w.x);
    rays=vec3(1.,.5,.13)*reached*smoothstep(5.6,3.6,w.x);
    // The head of the light, while it runs.
    v+=vec3(1.,.62,.24)*uGlow*uHead*exp(-w.x/12.-abs(w.y-uFront)/20.)*1.2;
    // The edge of the stock.
    v+=vec3(.3,.5,.6)*smoothstep(1.8,.2,-d)*(.05+.3*day);
    if(on>0.) c=mix(c,v,on); shown=max(shown,on);
    // Tape over the edge.
    vec2 tq=i==2?vec2(abs(b.x+home.z*.06)-home.z*.5,b.y+home.w):vec2(b.y-home.w*(b.y<0.?-.5:.36)+(i==1?18.:0.),b.x-home.z);
    tq=turn(i==1?.12:-.07)*tq;
    float tape=box(tq+(pg.r-.5)*1.6,uPhone>.5?vec2(6.,11.):vec2(9.,19.));
    c=mix(c,vec3(.4,.35,.24)*(.1+.95*day)*(1.-.12*step(.5,fract(tq.x*.33)))*(1.+.7*(pg.r-.5)),inside(tape)*.86);
  }
  // Where it all begins: a cell with somebody in it.
  float me=length(p-uStart.xy);
  c=mix(c,vec3(1.,.86,.55),inside(me-4.2)*uGlow*uStart.z);
  c+=vec3(1.,.5,.15)*exp(-me/11.)*.35*uGlow*uStart.z;
  // Outside: the window answers when the light arrives.
  vec2 wd=(p-uWindow.xy)/uWindow.z*vec2(1.,1.1); float wr=length(wd);
  c+=vec3(.62,.95,.92)*uWin*(.16*exp(-wr*1.5)+.05*exp(-wr*.5))*smoothstep(-4.,30.,s.people)*(1.-.4*smoothstep(0.,2.,wr));

  // Letters stand a little in front, texts on calm ground.
  float sh=inkAt(p-vec2(-3.,5.)); c*=1.-.5*smoothstep(9.,-3.,sh);
  c*=1.-.66*smoothstep(64.,4.,s.text);
  float a=smoothstep(uFade.y,uFade.x,p.x)*smoothstep(uSize.y,uSize.y-70.,p.y);
  if(uPhone>.5) a=max(smoothstep(uFade.w-34.,uFade.w+4.,p.y),max(shown,uOpen*smoothstep(16.,-1.,gap))*step(p.x,uFade.x))*smoothstep(uSize.y,uSize.y-60.,p.y);
  else if(uFade.z>.5) a*=smoothstep(-2.,24.,s.people);
  else c*=smoothstep(uSize.y,uSize.y-150.,p.y);
  return vec4(c,a);
}`;
