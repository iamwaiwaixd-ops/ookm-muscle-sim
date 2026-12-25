// Seven redraws identified by PR #2. SVG coordinates (+y down), angles
// measured from the downward vertical, matching solveKinematics.
const rad = Math.PI / 180;
const sin = a => Math.sin(a * rad);
const cos = a => Math.cos(a * rad);
const acos = x => Math.acos(Math.max(-1, Math.min(1, x))) / rad;
const heading = (x, y) => Math.atan2(x, y) / rad;
const point = (x, y) => ({ x, y });
const vec = angle => point(sin(angle), cos(angle));
const offset = (p, angle, distance) => point(p.x + distance*sin(angle), p.y + distance*cos(angle));
const mix = (a, b, t) => point(a.x + t*(b.x-a.x), a.y + t*(b.y-a.y));
const THIGH = 62, SHIN = 58, ARM = 50, GRIP = 32 * 50 / 30;
const DECK = 205; // toe direction, 20 degrees from a plate normal to the rail
const RAIL = 135;
const WHEEL = 14;
const FIX = {
  leg_press: ['hip', 138, 249],
  hip_thrust: ['shoulder', 114, 249],
  conventional_deadlift: ['ankle', 173, 307],
  bulgarian_split_squat: ['ankle', 237, 307],
  nordic_curl: ['knee', 136, 306],
  ab_wheel_rollout: ['knee', 102, 306],
  hanging_leg_raise: ['hand', 145, 18],
};

function length(a,b,flex) {
  return Math.sqrt(a*a + b*b + 2*a*b*cos(flex));
}
function bend(a,b,x,y) {
  return acos((x*x + y*y - a*a - b*b) / (2*a*b));
}
function solveLeg(dx,dy,tilt) {
  const knee = bend(THIGH,SHIN,dx,dy);
  const thigh = heading(dx,dy) + heading(SHIN*sin(knee),THIGH + SHIN*cos(knee));
  return { hip: thigh + tilt, knee, ankle: knee - thigh };
}
function reach(p,dx,dy) {
  p.elbow = bend(ARM,GRIP,dx,dy);
  p.shoulder = p.bodyTilt + p.spine + heading(dx,dy) - cos(p.rot) *
    heading(GRIP*sin(p.elbow),ARM+GRIP*cos(p.elbow));
}
function hipFromFoot(ankle, thigh, knee) {
  return offset(offset(ankle,thigh-knee,-SHIN),thigh,-THIGH);
}

export function priorityPose(id,t) {
  const p = { bodyTilt:0, spine:0, neck:0, shoulder:0, plane:0, rot:0, elbow:0,
    hip:0, knee:0, ankle:0, horizBias:0, scapRetract:0, rig:id };
  const [,x,y] = FIX[id];
  switch (id) {
    case 'leg_press': {
      // Two links end on a fixed line through the hip. The ankle follows
      // the sled and the entire sole keeps its pitch through the stroke.
      p.bodyTilt = -55;
      const d = length(THIGH,SHIN,104-90*t);
      Object.assign(p,solveLeg(d*sin(RAIL),d*cos(RAIL),p.bodyTilt));
      p.ankle += DECK-90;
      reach(p, 76*sin(55)+10, 76*cos(55)+5);
      break;
    }
    case 'conventional_deadlift': {
      p.knee = 80-75*t;
      p.ankle = 14*(1-t)**3 + t;
      p.bodyTilt = 46-43*t**1.36;
      const thigh = p.knee-p.ankle;
      p.hip = thigh+p.bodyTilt;
      const hip = hipFromFoot(point(x,y),thigh,p.knee);
      const dx = 190 - hip.x - 76*sin(p.bodyTilt);
      p.elbow = 4;
      const r = length(ARM,GRIP,p.elbow);
      reach(p,dx,Math.sqrt(r*r-dx*dx));
      break;
    }
    case 'hip_thrust': {
      p.bodyTilt = -56 - 34*t;
      p.neck = 14;
      const hx = x - 76*sin(p.bodyTilt), hy = y + 76*cos(p.bodyTilt);
      Object.assign(p,solveLeg(252-hx,307-hy,p.bodyTilt));
      p.rot = 180;
      reach(p,hx-x,hy-y-11);
      break;
    }
    case 'bulgarian_split_squat': {
      p.bodyTilt = 35-19*t;
      p.knee = 96-84*t;
      p.ankle = 18-12*t;
      const thigh = p.knee-p.ankle;
      p.hip = thigh+p.bodyTilt;
      p.elbow = 8;
      p.shoulder = p.bodyTilt-11;
      const hip = hipFromFoot(point(x,y),thigh,p.knee);
      // The rear ankle rests just beyond the right edge of the pad.
      p.rearLeg = solveLeg(134-hip.x,244-hip.y,p.bodyTilt);
      p.rearLeg.ankle -= 180;
      break;
    }
    case 'nordic_curl':
      p.bodyTilt = 72*(1-t);
      p.knee = 90-p.bodyTilt;
      p.ankle = -90;
      Object.assign(p,{ shoulder:10, plane:65, rot:-40, elbow:130 });
      break;
    case 'ab_wheel_rollout': {
      p.bodyTilt = 72-36*t;
      p.spine = 20*t;
      p.hip = 6+57*t;
      p.knee = 90+p.hip-p.bodyTilt;
      p.ankle = -90;
      // Derive reach from wheel axle height, never clamp the wheel alone.
      const sy = y - THIGH*cos(p.hip-p.bodyTilt) - 15*cos(p.bodyTilt)
        - 21*cos(p.bodyTilt+0.45*p.spine) - 40*cos(p.bodyTilt+p.spine);
      const dy = 312-WHEEL-sy;
      const r = length(ARM,GRIP,8);
      reach(p,Math.sqrt(r*r-dy*dy),dy);
      break;
    }
    case 'hanging_leg_raise':
      // Posterior pelvic tilt with the upper trunk and grip stationary.
      p.spine = 24*t*t;
      p.bodyTilt = -p.spine;
      p.shoulder = 176;
      p.elbow = 6;
      p.hip = 6+96*t;
      p.knee = 12+8*t;
      break;
  }
  return p;
}

export function priorityTranslation(id,joints) {
  const [name,x,y] = FIX[id];
  return point(x-joints[name].x,y-joints[name].y);
}

const down = point(0,1);
const soleThickness = 4.25; // half width of the v28 foot outline

export function priorityFrame(id,j) {
  const {hip,knee,ankle,hand,shoulder,toe,heel} = j;
  const fixtures = {};
  let pivot = hip, loadPoint = hand, forceDirection = down;
  const equipment = {};
  const reactions = [];
  switch (id) {
    case 'leg_press': {
      const normal = DECK-90;
      const sole = offset(mix(heel,toe,0.5),normal,soleThickness);
      const railOrigin = offset(hip,DECK,55);
      fixtures.rail = [offset(railOrigin,RAIL,61),offset(railOrigin,RAIL,157)];
      const back = offset(hip,145,-15);
      fixtures.back = [back,offset(back,235,101)];
      fixtures.seat = [point(122,260),point(166,260)];
      // Contact face and carriage are rigid. Custom angle overrides can
      // leave the plate but cannot rotate it or drag the bolted rails.
      const travel = (ankle.x-hip.x)*sin(RAIL)+(ankle.y-hip.y)*cos(RAIL);
      const ref = offset(hip,RAIL,travel);
      const face = offset(offset(ref,DECK,7),normal,soleThickness);
      equipment.plate = [offset(face,DECK,-33), offset(face,DECK,39)];
      equipment.carriage = offset(railOrigin,RAIL,travel+12);
      equipment.plateNormal = normal;
      equipment.travel = travel;
      loadPoint = sole;
      pivot = knee;
      forceDirection = vec(RAIL+180);
      break;
    }
    case 'conventional_deadlift':
      fixtures.floor = 312;
      equipment.bar = hand;
      break;
    case 'hip_thrust': {
      fixtures.bench = [55,261,65];
      equipment.bar = point(hip.x,hip.y-11);
      loadPoint = equipment.bar;
      // Unit vertical bar load, balanced between shoulder and foot.
      // Take the foot-side free body about the hip, including the foot
      // reaction. A gravity line through the hip alone has zero lever.
      const support = mix(heel,toe,0.5);
      const footShare = (loadPoint.x-shoulder.x)/(support.x-shoulder.x);
      reactions.push({point:support,share:footShare},{point:shoulder,share:1-footShare});
      break;
    }
    case 'bulgarian_split_squat':
      fixtures.bench = [72,248,60];
      equipment.dumbbell = hand;
      break;
    case 'nordic_curl':
      fixtures.mat = [43,311,112];
      fixtures.roller = point(78,294);
      pivot = knee;
      loadPoint = mix(hip,shoulder,0.45);
      break;
    case 'ab_wheel_rollout':
      fixtures.mat = [10,311,110];
      pivot = knee;
      loadPoint = mix(hip,shoulder,0.5);
      equipment.wheel = point(hand.x,312-WHEEL);
      break;
    case 'hanging_leg_raise':
      fixtures.bar = [point(99,18),point(191,18)];
      // A simple combined thigh and shank centre of mass.
      loadPoint = mix(mix(hip,knee,0.43),mix(knee,ankle,0.43),0.35);
      break;
  }
  let signed = (loadPoint.x-pivot.x)*forceDirection.y - (loadPoint.y-pivot.y)*forceDirection.x;
  if (reactions.length) signed -= (reactions[0].point.x-pivot.x)*reactions[0].share;
  return { id,joints:j,fixtures,equipment,loadPoint,forceDirection,pivot,reactions,
    signed, magnitude:Math.abs(signed) };
}

// The fixtures are world-space coordinates. Equipment follows an actual
// contact or a rail parameter, never the current skeleton's bounding box.
export function drawPriorityEquipment(layer, frame, el) {
  const {id,fixtures:f,equipment:e} = frame;
  const steel='#64748B', dark='#1E293B', silver='#CBD5E1', cyan='#38BDF8', warm='#FB923C';
  const put = (tag,attrs) => layer.appendChild(el(tag,attrs));
  const line = (a,b,width=4,stroke=steel,cap='round') => put('line',{
    x1:a.x, y1:a.y, x2:b.x, y2:b.y, 'stroke-width':width, stroke,'stroke-linecap':cap
  });
  const pad = (x,y,width,height) => put('rect',{
    x,y,width,height,rx:3,fill:dark,stroke:steel,'stroke-width':1.5
  });
  const disc = (p,r,stroke=steel,fill=dark,width=2) => put('circle',{
    cx:p.x,cy:p.y,r,fill,stroke,'stroke-width':width
  });
  const stand = (p,dx=0) => {
    const end=point(p.x+dx,310);
    line(p,end,5);
    line(point(end.x-12,310),point(end.x+12,310),4);
  };
  if (f.rail) {
    const [a,b]=f.rail;
    // Rear guide and brace. The two rollers travel on the same centreline.
    stand(b,84);
    line(a,b,11,dark);
    line(a,b,3,steel);
    line(...f.back,14,dark);
    line(...f.back,2,steel);
    stand(mix(...f.seat,0.5));
    line(...f.seat,12,dark);
    line(...f.seat,2,steel);
    const [lo,hi]=e.plate.map(p=>offset(p,e.plateNormal,4));
    const lug=offset(hi,e.plateNormal,7);
    line(e.carriage,lug,8,steel);
    for(const ds of [-7,7]) disc(offset(e.carriage,RAIL,ds),4,cyan);
    line(lo,hi,8,steel,'butt');
    line(...e.plate,1.2,silver,'butt');
    for(let k=0;k<7;k++){
      const p=mix(lo,hi,(k+1)/8);
      line(offset(p,e.plateNormal,-2),offset(p,e.plateNormal,2),1.5,dark);
    }
    line(point(148,261),point(148,254),5);
    disc(point(148,254),4,cyan);
  }
  if(f.bench){
    const [x,y,w]=f.bench;
    stand(point(x+10,y+8));
    stand(point(x+w-10,y+8));
    pad(x,y,w,11);
  }
  if(f.mat) pad(...f.mat,6);
  if(f.roller){
    line(point(61,309),point(61,294),5);
    line(point(61,294),f.roller,5);
    disc(f.roller,7,silver);
  }
  if(f.bar){
    for(const p of f.bar) line(point(p.x,5),p,4);
    line(...f.bar,6,silver);
    for(const p of f.bar) disc(p,4,cyan);
  }
  if(e.bar){
    const r=id==='conventional_deadlift'?35.1:18;
    disc(e.bar,r,steel,'rgba(100,116,139,0.16)');
    disc(e.bar,r-5,'#475569','none',1);
    disc(e.bar,5,warm);
  }
  if(e.dumbbell) disc(e.dumbbell,9,warm,'rgba(251,146,60,0.24)');
  if(e.wheel){
    const c=e.wheel;
    disc(c,WHEEL-1.5,silver,dark,3);
    for(let i=0;i<3;i++){
      // Positive x displacement rolls clockwise in SVG coordinates.
      const a=i*120-c.x/WHEEL/rad;
      line(c,offset(c,a,WHEEL-3),2,steel);
    }
    disc(c,4,cyan);
  }
}

export function drawPriorityForce(layer,frame,el) {
  function arrow(p,u,length,color){
    const a=Math.atan2(u.y,u.x);
    const tip=point(p.x+length*u.x,p.y+length*u.y);
    layer.appendChild(el('line',{x1:p.x,y1:p.y,x2:tip.x,y2:tip.y,stroke:color,
      'stroke-width':2.5,'stroke-linecap':'round'}));
    const head=[tip,...[-1,1].map(s=>point(tip.x-8*Math.cos(a+s*0.5),tip.y-8*Math.sin(a+s*0.5)))];
    layer.appendChild(el('polygon',{points:head.map(q=>q.x+','+q.y).join(' '),fill:color}));
  }
  const p=frame.loadPoint;
  arrow(p,frame.forceDirection,Math.min(38,frame.joints.groundY-p.y-2),'#FB923C');
  for(const r of frame.reactions) arrow(r.point,point(0,-1),r.share*56,'#38BDF8');
}
