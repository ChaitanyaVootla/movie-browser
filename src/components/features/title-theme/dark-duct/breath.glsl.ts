/**
 * Breath on the glass before us: thick in the middle, thinning out over a hand's width, made of drops too small
 * to see. It dries from the rim inwards; where it was thickest a few drops grow heavy and run, and leave clear lines.
 * Shared by the room (which paints it) and by what hangs behind the glass (which it covers).
 */
export const BREATH = `
uniform vec4 uBreath; // centre and half size, css px
uniform vec4 uBreathGo; // how much of it, how far it reaches, how much of it dried, how far the drops ran
float runner(vec2 p,int i,out float head){float k=float(i);vec2 h=hash22(vec2(k*3.7+1.3,k+8.1));vec2 at=uBreath.xy+uBreath.zw*vec2((k-1.)*.36+(h.x-.5)*.2,-.05+.35*h.y);
 float len=uBreath.w*(.35+.75*h.x)*smoothstep(.22*k,.22*k+.62,uBreathGo.w),x=p.x-at.x-2.4*sin((p.y-at.y)*.045+k*2.)-1.2*sin((p.y-at.y)*.13+k),y=p.y-at.y;
 head=len>2.?smoothstep(1.,.55,length(vec2(x,(y-len)*.72))/3.4):0.;return len>2.?smoothstep(2.7,1.3,abs(x))*smoothstep(-3.,2.,y)*step(y,len):0.;}
float film(vec2 p){if(uBreathGo.x<=0.)return 0.;vec2 b=(p-uBreath.xy)/uBreath.zw;if(dot(b,b)>5.)return 0.;
 b.x*=1.+.16*b.y;float r=length(b)/max(uBreathGo.y,.05);r+=(fbm(p*.011+3.)-.5)*.34+(fbm(p*.045+7.)-.5)*.10;
 float thick=exp(-r*r*1.55);thick*=.90+.22*(fbm(p*.024+uBreath.xy)-.5);
 float dry=uBreathGo.z;return uBreathGo.x*smoothstep(dry,dry+.42,thick)*smoothstep(0.,.28,thick)*min(1.,thick*1.5);}
`;
