var Va=(t,e,n)=>()=>{if(t)try{e=t(t=0)}catch(l){n=[l]}if(n)throw n[0];return e};function ot(t,e,{omega:n,zeta:l},a){let o=t.x-e;if(l>0.9995){let f=t.v+n*o,u=Math.exp(-n*a);t.x=e+(o+f*a)*u,t.v=(t.v-n*f*a)*u}else{let f=n*Math.sqrt(1-l*l),u=(t.v+l*n*o)/f,c=Math.exp(-l*n*a),w=Math.cos(f*a),T=Math.sin(f*a),F=(o*w+u*T)*c;t.x=e+F,t.v=c*f*(u*w-o*T)-l*n*F}let d=Math.max(1,Math.abs(e)),r=Math.abs(t.x-e)<0.0005*d&&Math.abs(t.v)<0.005*d;if(r)t.x=e,t.v=0;return!r}function Za(t){if(!Sn.on)return 0;return Math.min(Math.max(Sn.reach*t,Sn.reachMin),Math.max(Sn.reachMin,Sn.reachMax))}function Oo(t,e,n=0.55){if(!(e>0))return 0;return Math.sign(t)*e*(1-1/(Math.abs(t)*n/e+1))}function En(t){for(let e=t;e;e=e.parentElement){let n=getComputedStyle(e).backgroundColor;if(Ns(n))return n}return getComputedStyle(document.documentElement).colorScheme.includes("dark")?"black":"white"}function Is(){let t=document.createElement("canvas"),e=t.getContext("webgl2",{alpha:!0,premultipliedAlpha:!0,antialias:!1});if(!e)return null;let n=(i,s)=>{let g=e.createShader(i);if(!g)return null;return e.shaderSource(g,s),e.compileShader(g),g},l=n(e.VERTEX_SHADER,zs),a=n(e.FRAGMENT_SHADER,_s),o=e.createProgram();if(!l||!a||!o)return null;if(e.attachShader(o,l),e.attachShader(o,a),e.linkProgram(o),!e.getProgramParameter(o,e.LINK_STATUS)){for(let i of[l,a])if(!e.getShaderParameter(i,e.COMPILE_STATUS))console.warn("[liquid-glass] shader failed to compile",e.getShaderInfoLog(i));return null}e.useProgram(o),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW);let d=e.getAttribLocation(o,"a");e.enableVertexAttribArray(d),e.vertexAttribPointer(d,2,e.FLOAT,!1,0,0);let r=()=>{let i=document.createElement("canvas");return{canvas:i,ctx:i.getContext("2d")}},f=(i)=>{e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,i?e.LINEAR_MIPMAP_LINEAR:e.LINEAR)},u=(i)=>{let s=e.createTexture();if(e.bindTexture(e.TEXTURE_2D,s),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,new Uint8Array(4)),f(i),i)e.generateMipmap(e.TEXTURE_2D);return s},c=r(),w=(i,s,g,b)=>{let{width:h,height:M}=s;if(!i.tex||i.w!==h||i.h!==M){if(i.tex)e.deleteTexture(i.tex);i.tex=e.createTexture(),e.bindTexture(e.TEXTURE_2D,i.tex),f(g),e.texStorage2D(e.TEXTURE_2D,g?Math.floor(Math.log2(Math.max(h,M)))+1:1,e.RGBA8,h,M),i.w=h,i.h=M,b=null}else e.bindTexture(e.TEXTURE_2D,i.tex);if(b&&c.ctx){let m=Math.min(h,Math.max(c.canvas.width,b.w)),E=Math.min(M,Math.max(c.canvas.height,b.h));if(c.canvas.width!==m||c.canvas.height!==E)c.canvas.width=m,c.canvas.height=E;b={x:Math.min(b.x,h-m),y:Math.min(b.y,M-E),w:m,h:E};let R=c.ctx;R.globalCompositeOperation="copy",R.imageSmoothingEnabled=!1,R.drawImage(s,b.x,b.y,b.w,b.h,0,0,b.w,b.h),e.texSubImage2D(e.TEXTURE_2D,0,b.x,M-b.y-b.h,e.RGBA,e.UNSIGNED_BYTE,c.canvas)}else b=null,e.texSubImage2D(e.TEXTURE_2D,0,0,0,e.RGBA,e.UNSIGNED_BYTE,s);if(g)e.generateMipmap(e.TEXTURE_2D);return b??null},T=r(),F=r();if(!T.ctx||!F.ctx)return null;let k=12,V=new Map,P=0,_=(i,s)=>{let g=r();return g.canvas.width=i,g.canvas.height=s,g},x=(i,s,g,b)=>{let h=`${i}x${s}|${g}x${b}`,M=V.get(h);if(!M){if(V.size>=k){let m="",E=1/0;for(let[te,U]of V)if(U.used<E)[m,E]=[te,U.used];let R=V.get(m);for(let te of R?[R.back,R.front]:[])if(te)te.canvas.width=te.canvas.height=0;V.delete(m)}V.set(h,M={back:_(i,s),front:null,used:0})}if(g&&!M.front)M.front=_(g,b);return M.used=++P,M},y={most:2},D=(i,s)=>{let g=i.refraction;if(!g||i.blob?.material||H(g.blurMix??1)<1)return 0;let b=Math.max(0,g.blur??0)*Math.min(1,Math.max(0.05,i.tune?.frostEdge??1))*s;return b>0?H(Math.floor(Math.log2(b*0.8)-0.5),0,y.most):0},A=new Map,Q=r();if(!Q.ctx)return null;let re=[],ie=new Map,he=0.5,Pe=400,p=2000,C=!1,v=!1,B={back:u(!0),front:u(!1)};e.activeTexture(e.TEXTURE3),e.bindTexture(e.TEXTURE_2D,B.front),e.activeTexture(e.TEXTURE0);let G=120;e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!0),e.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),e.uniform1i(e.getUniformLocation(o,"uBack"),0),e.uniform1i(e.getUniformLocation(o,"uFront"),1),e.uniform1i(e.getUniformLocation(o,"uAround"),2);let X={area:150000,sigma:5,texel:2.5,most:3};e.uniform1i(e.getUniformLocation(o,"uFrostPic"),3);let q=e.getUniformLocation(o,"uFrostPass"),j=0,O={tex:null,fbo:null,w:0,h:0,broken:!1},le=(i,s)=>{if(O.broken)return!1;if(O.tex&&O.w>=i&&O.h>=s)return!0;let g=Math.max(O.w,i),b=Math.max(O.h,s);if(O.tex)e.deleteTexture(O.tex);return O.tex=e.createTexture(),e.activeTexture(e.TEXTURE3),e.bindTexture(e.TEXTURE_2D,O.tex),f(!1),e.texStorage2D(e.TEXTURE_2D,1,e.RGBA8,g,b),O.fbo??=e.createFramebuffer(),e.bindFramebuffer(e.FRAMEBUFFER,O.fbo),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,O.tex,0),O.broken=e.checkFramebufferStatus(e.FRAMEBUFFER)!==e.FRAMEBUFFER_COMPLETE,e.bindFramebuffer(e.FRAMEBUFFER,null),O.w=g,O.h=b,!O.broken},Ie=new Map,He=(i)=>{if(!Ie.has(i))Ie.set(i,e.getUniformLocation(o,i));return Ie.get(i)??null},J=[],ge=[],Re=[],L=(i,s,g,b,h)=>{ge.push(i),Re.push(g===void 0?1:b===void 0?2:h===void 0?3:4),J.push(s,g??0,b??0,h??0)},Ae=new Map,Fe=()=>{for(let i=0;i<ge.length;i++){let s=i*4,g=J[s],b=J[s+1],h=J[s+2],M=J[s+3],m=Ae.get(ge[i]);if(m&&m[0]===g&&m[1]===b&&m[2]===h&&m[3]===M)continue;if(!m)Ae.set(ge[i],m=[g,b,h,M]);else[m[0],m[1],m[2],m[3]]=[g,b,h,M];let E=He(ge[i]);if(Re[i]===1)e.uniform1f(E,g);else if(Re[i]===2)e.uniform2f(E,g,b);else if(Re[i]===3)e.uniform3f(E,g,b,h);else e.uniform4f(E,g,b,h,M)}},ke=new WeakMap,nt=new Set,Ne=window.matchMedia("(prefers-reduced-motion: reduce)"),rt=!1,yt=document.createElement("canvas");yt.width=yt.height=1;let I=yt.getContext("2d",{willReadFrequently:!0}),Tt=/^(?:#[0-9a-f]{3,8}|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^()]*\)|black|white|transparent)$/i,at=new Map,Ct=(i)=>{if(!I)return[1,1,1,1];let s=Tt.test(i)&&!/currentcolor/i.test(i),g=s?at.get(i):void 0;if(g)return[g[0],g[1],g[2],g[3]];let b=document.createElement("span");b.style.color=i,document.body.appendChild(b);let h=getComputedStyle(b).color;b.remove(),I.clearRect(0,0,1,1),I.fillStyle=h,I.fillRect(0,0,1,1);let[M,m,E,R]=I.getImageData(0,0,1,1).data;if(s){if(at.size>400)at.clear();at.set(i,[M/255,m/255,E/255,R/255])}return[M/255,m/255,E/255,R/255]},qe={x:0,y:0,active:!1,moved:!1,mix:0},Le={x:0,y:0,over:null,id:-1},Ke=new Map,K=!1,be=(i)=>i.canvas.parentElement,ce=(i)=>!!i.blob&&Math.abs(Le.x-(i.sx-i.bodyX+i.blob.x))<=i.blob.hx&&Math.abs(Le.y-(i.sy+i.blob.y))<=i.blob.hy,me=(i,s)=>{if((Math.abs(Le.x-s.sx)>s.hx||Math.abs(Le.y-s.sy)>s.hy)&&!ce(s))return!1;if(s.free)return!0;let g=be(i);return!!g&&Le.over instanceof Node&&g.contains(Le.over)&&!g.matches(':disabled, [data-disabled], [aria-disabled="true"]')},We=(i)=>{let s=be(i);for(let[g,b]of Ke){let h=be(g);if(g!==i&&!b.free&&g.visible&&s&&h&&h!==s&&s.contains(h)&&me(g,b))return!1}return!0},Qe=(i,s,g)=>{let b=Ke.get(i);if(!b)return!1;let h=b.press||b.key,M=gt.on&&h?gt.press:0;if(g){let m=b.glow.x!==M;return b.glow.x=M,b.glow.v=0,m}return ot(b.glow,M,h?{omega:2*Math.PI/Math.max(gt.rise,0.01),zeta:H(1-gt.riseBounce,0.05,1)}:{omega:2*Math.PI/Math.max(gt.fade,0.01),zeta:1},s)},Ue=":is([role=option],[role=menuitem],[data-glass-item],[data-glass-pick])",Ze=new Map,Ve=(i)=>{if(i<=0)return Un;if(i>=1)return sa;let s={...Un};for(let g of Object.keys(s))s[g]=se(Un[g],sa[g],i);return s},Oe=(i,s,g,b,h,M=!1)=>{let m=be(i);if(!m)return null;let E=Ze.get(i);if(!E)Ze.set(i,E={glow:{x:0,v:0},spread:{x:0,v:0},x:0,y:0,hold:0,level:0,small:0,height:0,by:-1,key:!1,choice:!1,halo:!1});let R=m.getBoundingClientRect();if(E.glow.x<0.08)E.spread.x=E.spread.v=0;E.x=s===void 0?0:H(s-(R.left+R.width/2),-R.width/2,R.width/2),E.y=g===void 0?0:H(g-(R.top+R.height/2),-R.height/2,R.height/2),E.choice=!!b,E.halo=M,E.height=(b??h??m).offsetHeight,E.small=b?0:1-ut(2,2.4,(h??m).offsetWidth/Math.max(E.height,1));let te=Ve(E.small);return E.level=Math.min(Math.max(E.glow.x,0)+(b?te.select:1),te.stack),E.hold=te.hold,ue(),E},it=(i,s,g)=>{let b=Ze.get(i);if(!b)return!1;if(g){let te=b.glow.x!==0;return b.glow.x=b.glow.v=b.spread.x=b.spread.v=b.hold=0,te}let h=b.by!==-1||b.key||b.hold>0,M=b.hold>0;b.hold=Math.max(0,b.hold-s);let m=Ve(b.small),E=ot(b.glow,h?b.level:0,{omega:h?m.riseSpeed:m.fadeSpeed,zeta:1},s),R=ot(b.spread,h||b.glow.x>0.004?1:0,{omega:m.spreadSpeed,zeta:1},s);return M||E||R&&b.glow.x>0.004},Pt=(i)=>{let s=Ze.get(i);if(!s||s.glow.x<=0.004)return;let g=Ve(s.small),b=Math.max(0.5,i.grow??1),h=H(s.spread.x),M=s.choice?g.selectReach+g.selectSpread*h:g.reach+g.spread*h;return{x:s.x/b,y:s.y/b,r:s.height*M,amount:Math.max(0,s.glow.x)*g.amount,blob:1,halo:s.halo?{around:"body",amount:g.halo}:void 0}},bt=new Map,en=(i)=>{let s=bt.get(i);if(!s)bt.set(i,s={x:{x:0,v:0},y:{x:0,v:0},by:null,driftX:0,driftY:0,own:null,moved:"",scaled:""});return s},At=(i,s)=>{let g=i.getBoundingClientRect();return{x:g.left+g.width/2-s.x.x,y:g.top+g.height/2-s.y.x}},Nt=(i,s)=>{s.by=null,i.held=!1},Xt=(i,s,g)=>{let b=bt.get(i);if(!b&&i.grow===void 0)return!1;let h=be(i);if(!h)return!1;let M=b??en(i);if(M.by&&(i.pull!==!0||!Lt.on))Nt(i,M);let m=1,E=1,R=!1;if(g)M.x.x=M.x.v=M.y.x=M.y.v=M.driftX=M.driftY=0;else if(M.by||M.x.x!==0||M.y.x!==0||M.x.v!==0||M.y.v!==0||M.driftX!==0||M.driftY!==0){let zt=Math.max(h.offsetWidth,1),pe=Math.max(h.offsetHeight,1),Te=Math.max(zt,pe),ze=Te<=Lt.smallUntil,ve=0,lt=0,de=M.by;if(de){let _e=At(h,M),It=ze?de.nowX-de.x-(_e.x-de.cx):de.nowX-H(de.nowX,_e.x-zt/2,_e.x+zt/2),Je=ze?de.nowY-de.y-(_e.y-de.cy):de.nowY-H(de.nowY,_e.y-pe/2,_e.y+pe/2),kt=ze?Lt.smallReach+Lt.smallReachPerPx*Te:Math.min(Lt.reachMax,Lt.reach+Lt.reachPerPx*Te);if(ve=Oo(It,kt,Lt.resistance),lt=Oo(Je,kt,Lt.resistance),s>0)M.driftX+=((_e.x-de.lastX)/s-M.driftX)*Math.min(1,s*Lt.driftIn),M.driftY+=((_e.y-de.lastY)/s-M.driftY)*Math.min(1,s*Lt.driftIn);de.lastX=_e.x,de.lastY=_e.y}else M.driftX=Math.abs(M.driftX)<1?0:M.driftX*Math.exp(-s*Lt.driftOut),M.driftY=Math.abs(M.driftY)<1?0:M.driftY*Math.exp(-s*Lt.driftOut);let ht=de?{omega:2*Math.PI/(Lt.follow+Lt.followPerPx*de.size),zeta:1}:{omega:2*Math.PI/Lt.release,zeta:1-Lt.releaseBounce},vt=ot(M.x,ve,ht,s),st=ot(M.y,lt,ht,s),wt=ze?Lt.smallStretchMax:Lt.stretchMax,Ce=(_e,It,Je)=>Math.min(wt,Lt.stretch*Math.abs(_e.x)/It+Lt.stretchPerSpeed*Math.abs(_e.v)+Lt.stretchPerDrift*Math.abs(Je)),_t=Ce(M.x,zt,M.driftX),St=Ce(M.y,pe,M.driftY);m=(1+_t)/Math.sqrt(1+St),E=(1+St)/Math.sqrt(1+_t),R=!!de||vt||st||M.driftX!==0||M.driftY!==0}let te=Math.abs(M.x.x)>0.01||Math.abs(M.y.x)>0.01,U=`${M.x.x.toFixed(3)}px`,Se=`${M.y.x.toFixed(3)}px`,ae=!te?"":M.own?`calc(${M.own[0]} + ${U}) calc(${M.own[1]??"0px"} + ${Se})`:`${U} ${Se}`,ne=i.grow??1,Ye=Math.abs(m-1)<0.0001&&Math.abs(E-1)<0.0001,dt=Ye?ne===1?"":ne.toFixed(4):`${(ne*m).toFixed(5)} ${(ne*E).toFixed(5)}`;if(ae!==M.moved||dt!==M.scaled)R=!0;if(ae!==M.moved)h.style.translate=M.moved=ae;if(dt!==M.scaled)h.style.scale=M.scaled=dt;let ye=i.pulled??(i.pulled={x:0,y:0,sx:1,sy:1});return ye.x=te?M.x.x:0,ye.y=te?M.y.x:0,ye.sx=Ye?1:m,ye.sy=Ye?1:E,R},W=(i)=>{let s=qe.x-i.screenX,g=qe.y-i.screenY,b=Math.hypot(s,g),h=i.cursorLight?qe.mix:0;return{aim:h>0&&b>0.5?Math.round(Math.atan2(g,s)*(360/Math.PI))*Math.PI/360:-Math.PI/2,mix:h}},xe=(i,s)=>{let g=gt.on&&s.pointerLight!==!1?H(i.glow.x):0;if(g<=0)return null;let b=0.2126*s.surface[0]+0.7152*s.surface[1]+0.0722*s.surface[2],h=i.onBlob&&i.blob?Math.max(i.blob.hx,i.blob.hy):Math.max(s.hx,s.hy),M=H(gt.size*2*h,gt.sizeMin,Math.max(gt.sizeMin,gt.sizeMax));return[i.x,i.y,M,g*H(se(gt.strengthDark,gt.strength,ut(0.25,0.6,b)))]},we=4,Me=Array.from({length:we},(i,s)=>["uNear","uNearShape","uNearTint","uNearLine","uNearLook","uNearShade","uNearMirror","uNearGlow","uNearLight"].map((g)=>`${g}[${s}]`)),ft=Array.from({length:we},(i,s)=>`uNearPair[${s}]`),ct=Me[0].length*4+2,Xe=(i)=>i.refraction?i.strength*Math.max(0,i.tune?.mirror??1)*H((1-i.refraction.frost)/0.4):0,Be=(i)=>{let s=i.reflection?H(i.reflection.height*xt.reach,xt.reachMin,Math.max(xt.reachMin,xt.reachMax)):0;return{deep:Math.max(0.01,xt.depth)*Math.max(1,Math.min(i.hx,i.hy,s||1/0)),reach:Xe(i)>0&&i.reflection?s:0,soft:Math.max(0,xt.soft)*s}},Ee=new Map,Rt=new Set,jt=!1,un=(i,s)=>{let g=be(i);if(!g||!s||s.width<2||s.height<2)return null;let b=s.scale&&s.scale>0?s.scale:1,h=Math.max(0,Math.min(s.radius,s.hx-0.5,s.hy-0.5)),M=s.refraction?(s.band??0)*s.unit:0;return{v:i,m:s,host:g,g:b,sx:s.screenX,sy:s.screenY,x:s.screenX+s.bodyX*b,y:s.screenY,hx:Math.max(s.hx,0.5*s.unit)*b,hy:Math.max(s.hy,0.5*s.unit)*b,r:h*b,fr:Math.min(Math.max(h,M),Math.max(0,Math.min(s.hx,s.hy)-0.5))*b,rest:Jn*s.unit*b,du:s.unit*b}},hn=(i,s,g,b,h)=>{let M=1/i.du,m=s.m,E=m.refraction,R=m.border?Math.max(0,m.borderWidth??1):0,te=m.border??m.color;h.push((s.x-i.sx)*M,(s.y-i.sy)*M,s.hx*M,s.hy*M),h.push(s.r*M,s.fr*M,Math.max(g*M,0.001),Math.max(m.bevel,2)*s.du*M),h.push(m.color[0],m.color[1],m.color[2],E?H(E.frost):0),h.push(te[0],te[1],te[2],R>0?H(m.borderAlpha??1):0),h.push((E?.refract??0)*s.du*M,E?1:0,R*s.g*M,W(m).aim),h.push(m.shadow*m.strength,m.shadowSoftness*s.du*M,m.shadowOffset*s.du*M,s.du*M);let U=Be(m),Se=Xe(i.m);h.push(U.deep*s.g*M,U.reach*s.g*M,U.soft*s.g*M,Se>0?Xe(m)/Se:0);let ae=m.glow??Pt(s.v);if(ae)h.push((s.sx+ae.x*s.g-i.sx)*M,(s.sy+ae.y*s.g-i.sy)*M,ae.r*s.g*M,Math.max(0,ae.amount));else h.push(0,0,1,0);let ne=Ke.get(s.v),Ye=ne?xe(ne,m):null;if(Ye)h.push((s.sx+Ye[0]*s.g-i.sx)*M,(s.sy+Ye[1]*s.g-i.sy)*M,Ye[2]*s.g*M,Ye[3]);else h.push(0,0,1,0);h.push(i.host.compareDocumentPosition(s.host)&Node.DOCUMENT_POSITION_FOLLOWING?1:0,b)},et=(i)=>{let s=[],g=new Set;for(let m of nt){if(m.button!==!0||!m.visible)continue;g.add(m);let E=i.get(m);if(E===void 0)i.set(m,E=m.lens(!1));let R=un(m,E);if(R)s.push(R)}Rt=g;let b=new Set,h=new Set,M=new Set;for(let m of s){let E=[];for(let ae of s){if(ae===m||m.host.contains(ae.host)||ae.host.contains(m.host))continue;let ne=Za(Math.min(m.rest,ae.rest));if(ne<=0)continue;let Ye=Math.max(Math.abs(ae.x-m.x)-m.hx-ae.hx,Math.abs(ae.y-m.y)-m.hy-ae.hy),dt=ne*(1-ut(0.5,1,Ye/ne));if(dt>0.05)E.push({b:ae,gap:Ye,k:dt,join:(1-ut(ne/4,ne/2,Ye))*H(Sn.light)})}E.sort((ae,ne)=>ae.gap-ne.gap);let R=[],te=[];for(let{b:ae,k:ne,join:Ye}of E.slice(0,we))hn(m,ae,ne,Ye,R),te.push(ae.host);let U=Ee.get(m.v);if((U?.length??0)!==R.length||R.some((ae,ne)=>ae!==U[ne]))b.add(m.v);if(R.length)Ee.set(m.v,R),M.add(m.v);else Ee.delete(m.v);let Se=m.v.near??[];if(Se.length!==te.length||te.some((ae)=>!Se.includes(ae)))m.v.near=te.length?te:void 0,h.add(m.v)}for(let m of[...Ee.keys()]){if(M.has(m))continue;Ee.delete(m),b.add(m)}return{changed:b,regrouped:h}},$t={grain:32,most:0.85},Bt=(i,s,g,b,h,M)=>{let m=s.refraction;if(!m?.part||M||(m.blur??0)>0||(m.radial??0)>0||m.bezel&&m.bezel.depth>0||m.magnify<=-1)return null;if(s.blob||s.droplet&&s.droplet.r>0||s.droplets?.length)return null;if(i.button===!0&&Sn.on&&Ee.get(i)?.length)return null;let E=s.unit,R=m.magnify>=0?1:1/(1+m.magnify),te=Math.max(s.hx,E/2)+2,U=Math.max(s.hy,E/2)+2,Se=Math.abs(m.refract)*(1+0.35*Math.abs(m.dispersion))*E,ae=Math.max(m.blurCenter,m.blurEdge)+Math.log2(Math.max(E*g/2.27,0.001)),ne=2**(Math.ceil(Math.max(ae,0))+2)+4,Ye=(Te,ze,ve)=>{let lt=Math.max(0,Math.floor(H(Te*g,0,ve)-ne)),de=Math.min(ve,Math.ceil(H(ze*g,0,ve)+ne)),ht=Math.min(ve,Math.ceil((de-lt)/$t.grain)*$t.grain);return[Math.max(0,Math.min(lt,ve-ht)),ht]},[dt,ye]=Ye(s.cx+Math.min(0,R*(s.bodyX-te))-Se,s.cx+Math.max(0,R*(s.bodyX+te))+Se,b),[zt,pe]=Ye(s.cy-R*U-Se,s.cy+R*U+Se,h);return ye*pe<$t.most*b*h?{x:dt,y:zt,w:ye,h:pe}:null},Gt=(i,s)=>!i||!!s&&i.x<=s.x&&i.y<=s.y&&i.x+i.w>=s.x+s.w&&i.y+i.h>=s.y+s.h,qt={pad:3,most:0.85},an=(i,s,g,b,h,M)=>{if(h||M||i.blob||i.droplet&&i.droplet.r>0||i.droplets?.length)return null;let m=i.unit,E=Math.max(i.hx/m,0.5),R=Math.max(i.hy/m,0.5),te=E,U=R,Se=R;if(i.shadow*i.strength>0){let{shadowSoftness:Te,shadowOffset:ze}=i;if(!(Te>0)||!Number.isFinite(ze))return null;te=E+1.5*Te,U=R+Math.max(0,Te-ze,1.5*Te-1.6*ze),Se=R+Math.max(0,Te+ze,1.5*Te+1.6*ze)}let ae=m*s,ne=(i.cx+i.bodyX)/m,Ye=i.cy/m,dt=Math.max(0,Math.floor((ne-te)*ae)-qt.pad),ye=Math.min(g,Math.ceil((ne+te)*ae)+qt.pad),zt=Math.max(0,Math.floor((Ye-U)*ae)-qt.pad),pe=Math.min(b,Math.ceil((Ye+Se)*ae)+qt.pad);if(!(ye>dt&&pe>zt))return null;return(ye-dt)*(pe-zt)<qt.most*g*b?{x:dt,y:zt,w:ye-dt,h:pe-zt}:null},nn=(i,s,g,b)=>{let h=b!==void 0?b:i.lens(s),M=ke.get(i);if(!M)ke.set(i,M={sent:[],box:""});if(!h||h.width<2||h.height<2){i.ctx.clearRect(0,0,i.canvas.width,i.canvas.height),M.sent.length=0;return}let m=`${h.left}|${h.top}|${h.width}|${h.height}`;if(m!==M.box){M.box=m;let oe=i.canvas.style;oe.left=`${h.left}px`,oe.top=`${h.top}px`,oe.width=`${h.width}px`,oe.height=`${h.height}px`}let E=Math.min(window.devicePixelRatio||1,2),R=Math.max(2,Math.round(h.width*E)),te=Math.max(2,Math.round(h.height*E));if(i.canvas.width!==R||i.canvas.height!==te)i.canvas.width=R,i.canvas.height=te,M.sent.length=0;let{unit:U,refraction:Se}=h,ae=!0,ne,Ye,dt=!!Se&&Se.paint.length>1,ye=D(h,E),zt=Se?.part?Bt(i,h,E,R,te,ye):null;if(Se){if(ne=A.get(i),!ne)A.set(i,ne={back:{tex:null,w:0,h:0},front:{tex:null,w:0,h:0},w:0,h:0,skip:0,at:0,held:null});let oe=performance.now(),Kt=ne.w===R&&ne.h===te&&ne.skip===ye,Ht=Gt(ne.held,zt);if(ae=!g&&Kt&&Ht&&oe-ne.at<G,!ae){let Ot=ye?Math.max(2,Math.ceil(R/2**ye)):R,kn=ye?Math.max(2,Math.ceil(te/2**ye)):te,sn=x(Ot,kn,dt?R:0,dt?te:0);if(sn.back.ctx.setTransform(1,0,0,1,0,0),sn.back.ctx.clearRect(0,0,Ot,kn),ye)sn.back.ctx.setTransform(Ot/h.width,0,0,kn/h.height,0,0);else sn.back.ctx.setTransform(E,0,0,E,0,0);if(dt&&sn.front)sn.front.ctx.setTransform(1,0,0,1,0,0),sn.front.ctx.clearRect(0,0,R,te),sn.front.ctx.setTransform(E,0,0,E,0,0);if(ae=Se.paint(sn.back.ctx,(sn.front??F).ctx)===!1&&Kt&&Ht,!ae)Ye=sn,ne.w=R,ne.h=te,ne.skip=ye,ne.at=oe}}J.length=ge.length=Re.length=0;let pe=Se?H((1-Se.frost)/0.4):0,Te=h.strength*Math.max(0,h.tune?.mirror??1)*pe,ze=Te>0.001?h.reflection:void 0;if(s&&h.reflection&&!ze){let oe=ie.get(i);if(oe)oe.due=!0}let ve;if(ze){let oe=ie.get(i);if(!oe)ie.set(i,oe={pic:{tex:null,w:0,h:0},w:0,h:0,at:0,left:0,top:0,reach:0,due:!0,timer:0,busy:!1});let Kt=oe,Ht=H(ze.height*xt.reach,xt.reachMin,Math.max(xt.reachMin,xt.reachMax)),Ot=Math.max(2,Math.ceil((h.width+2*Ht)*he)),kn=Math.max(2,Math.ceil((h.height+2*Ht)*he)),sn=performance.now();if(s||ze.live&&g||oe.w!==Ot||oe.h!==kn||oe.reach!==Ht)oe.due=!0;if(oe.due&&oe.w&&C&&!ze.live&&sn-oe.at<p)oe.busy=!0;else if(oe.due&&oe.w&&sn-oe.at<Pe){if(!oe.timer)oe.timer=window.setTimeout(()=>{if(Kt.timer=0,ie.get(i)!==Kt)return;i.repaint=!0,ue()},Pe-(sn-oe.at))}else if(oe.due){if(oe.due=!1,Q.canvas.width!==Ot||Q.canvas.height!==kn)Q.canvas.width=Ot,Q.canvas.height=kn;let pa=Q.ctx;pa.setTransform(1,0,0,1,0,0),pa.clearRect(0,0,Ot,kn),pa.setTransform(he,0,0,he,Ht*he,Ht*he),ze.paint(pa,Ht),ve=oe,oe.w=Ot,oe.h=kn,oe.at=sn,oe.left=h.left,oe.top=h.top,oe.reach=Ht,re.push(oe),ae=!1}L("uAroundBox",(oe.left-h.left-oe.reach)/U,(oe.top-h.top-oe.reach)/U,oe.w/he/U,oe.h/he/U),L("uAroundScale",he*U),L("uReach",Ht/U)}else L("uAroundBox",0,0,1,1),L("uAroundScale",1),L("uReach",0);L("uTextured",Se?1:0),L("uRefract",Se?.refract??0),L("uMag",Se?.magnify??0),L("uDisp",Se?.dispersion??0),L("uBlurCenter",Se?.blurCenter??0),L("uBlurEdge",Se?.blurEdge??0),L("uBlurShift",Math.log2(Math.max(U*E/2.27,0.001))),L("uFrost",Se?.frost??0),L("uBackSkip",ye),L("uFrostBlur",Math.max(0,Se?.blur??0)/U),L("uFrostMix",H(Se?.blurMix??1));let lt=Math.max(0,Se?.radial??0);L("uRadial",lt*window.innerWidth/U,lt*window.innerHeight/U);let de=Se?.bezel&&Se.bezel.depth>0?Se.bezel:void 0;L("uBezel",de?de.depth/U:0,de?de.bend/U:0,de?H(de.zoom??1,0.25,8):1,de?Math.max(0,de.split??0):0),L("uBezelShine",de?H(de.shine??0):0),L("uCssPx",1/U),L("uSize",R,te),L("uUnit",U*E),L("uDevicePx",1/(U*E)),L("uCenter",h.cx/U,h.cy/U),L("uHalf",Math.max(h.hx/U,0.5),Math.max(h.hy/U,0.5));let ht=Math.max(0,Math.min(h.radius,h.hx-0.5,h.hy-0.5)/U);L("uRadius",ht);let vt=Se?de?de.depth/U:h.band??0:0;L("uBand",vt);let st=(oe)=>Math.min(Math.max(oe,vt),Math.max(0,(Math.min(h.hx,h.hy)-0.5)/U));L("uFieldRadius",st(ht));let[wt,Ce,_t,St]=h.corners?h.corners.map((oe)=>Math.max(0,Math.min(oe,h.hx-0.5,h.hy-0.5)/U)):[ht,ht,ht,ht];L("uCorners",wt,Ce,_t,St),L("uFieldCorners",st(wt),st(Ce),st(_t),st(St)),L("uBodyX",h.bodyX/U),L("uDrop",(h.droplet?.x??0)/U,(h.droplet?.r??0)/U,(h.droplet?.k??0)/U);let _e=h.droplets,It=_e?Math.min(No.length,_e.length):0;L("uDropCount",It);for(let oe=0;oe<It;oe++)L(No[oe],_e[oe].x/U,_e[oe].y/U,_e[oe].r/U,_e[oe].k/U);let Je=h.blob;L("uBlob",(Je?.x??0)/U,(Je?.y??0)/U,(Je?.hx??0)/U,(Je?.hy??0)/U),L("uBlobShape",(Je?.r??0)/U,(Je?.k??0)/U),L("uBlobNeck",(Je?.neck?.x??0)/U,(Je?.neck?.w??0)/U),L("uBlobFade",Je?.fade?.amount??0,Je?.fade?.reach??0.5);let kt=Je?.material;L("uBlobMat",H(kt?.frost??0),Math.max(0,kt?.blur??0)/U,Math.max(0.05,kt?.bendCurve??1.6),0.35*Math.max(0.05,kt?.bendDepth??1)),L("uBlobLine",Math.max(0,kt?.borderWidth??0)/U,H(kt?.borderAlpha??0),kt?1:0,H(kt?.borderShade??1));let Dt=kt?.color??h.color;L("uBlobLook",Dt[0],Dt[1],Dt[2],Math.max(0,kt?.saturation??h.tune?.saturation??1)),L("uBevel",Math.max(h.bevel,2));let mt=h.tune??{};L("uRim",0.55*h.strength*(mt.rim??1)),L("uCaustic",0.08*h.strength*(mt.caustic??1)),L("uInner",0.1*h.strength*(mt.inner??1)),L("uTopRefl",0.3*h.strength*(mt.reflection??1)),L("uTopBase",0.02*h.strength*(mt.reflection??1)),L("uRimWidth",Math.max(0.05,mt.rimWidth??1)),L("uFresnel",0.02*(mt.fresnel??1));let Wt=h.reflection?H(h.reflection.height*xt.reach,xt.reachMin,Math.max(xt.reachMin,xt.reachMax)):0,aa=Math.max(0.01,xt.depth)*Math.max(1,Math.min(h.hx,h.hy,Wt||1/0))/U;L("uMirror",H(xt.line)*Te,xt.band*Te,aa,H(xt.dim)),L("uSoft",Math.max(0,xt.soft)*Wt/U);let Rn=Math.max(xt.near+xt.mid+xt.far,0.001);L("uSeen",xt.near/Rn,xt.mid/Rn,xt.far/Rn,Math.max(0,xt.gain)),L("uBounce",Math.max(0,xt.bounce),H(xt.tint)*pe),L("uFall",Math.max(0.05,xt.fall)),L("uUnder",Math.max(0,xt.under),Math.max(xt.under+0.001,xt.underFull)),L("uBendCurve",Math.max(0.05,mt.bendCurve??1.6)),L("uEdgeBand",0.35*Math.max(0.05,mt.bendDepth??1)),L("uSaturation",Math.max(0,mt.saturation??1)),L("uFrostEdge",Math.max(0.05,mt.frostEdge??1)),L("uShadow",h.shadow*h.strength),L("uShadowSoft",h.shadowSoftness),L("uShadowOffset",h.shadowOffset),L("uShadowFlush",h.shadowFlush?1:0),L("uSurface",...h.surface),L("uColor",...h.color),L("uEdgeClear",h.edgeClear),L("uBorder",...h.border??h.color);let Dn=h.outline&&h.outline.alpha>0?Math.max(0,h.outline.width):0;L("uBorderWidth",h.border?(Math.max(0,h.borderWidth??1)+Dn)/U:0),L("uOutline",...h.outline?.color??h.color,Dn?H(h.outline.alpha):0),L("uOutlineWidth",Dn/U),L("uBorderAlpha",H(h.borderAlpha??1));let{aim:_n,mix:ma}=W(h);L("uLightDir",Math.cos(_n),Math.sin(_n)),L("uLightMix",ma);let cn=h.glow??Pt(i);L("uGlow",(cn?.x??0)/U,(cn?.y??0)/U,(cn?.r??0)/U,Math.max(0,cn?.amount??0)),L("uGlowHalo",cn?.halo?cn.halo.around==="blob"&&Je?2:1:0,H(cn?.halo?.amount??0)),L("uGlowBlob",H(cn?.blob??1));let Et=Ke.get(i),Mn=h.lightOf&&h.lightOf!==i?Ke.get(h.lightOf):void 0;if(Mn)Et={...Mn,x:Mn.x+Mn.sx-Mn.bodyX-h.screenX,y:Mn.y+Mn.sy-h.screenY};else if(gt.on&&h.pointerLight!==!1){if(!Et){let Kt=be(i);Et={glow:{x:0,v:0},x:0,y:0,press:!1,key:!1,free:!!Kt&&getComputedStyle(Kt).pointerEvents==="none",sx:0,sy:0,hx:0,hy:0,bodyX:0,blob:null,onBlob:!1},Ke.set(i,Et)}Et.sx=h.screenX+h.bodyX,Et.sy=h.screenY,Et.hx=h.hx,Et.hy=h.hy,Et.bodyX=h.bodyX,Et.blob=Je?{x:Je.x,y:Je.y,hx:Je.hx,hy:Je.hy}:null;let oe=Et.press||Le.id!==-1&&me(i,Et)&&We(i);if(oe!==Et.press){if(K=!0,oe)Et.x=Le.x-h.screenX,Et.y=Le.y-h.screenY,Et.onBlob=ce(Et)&&(Math.abs(Le.x-Et.sx)>Et.hx||Math.abs(Le.y-Et.sy)>Et.hy)}Et.press=oe}let On=Et?xe(Et,h):null;if(On)L("uLight",On[0]/U,On[1]/U,On[2]/U,On[3]);else L("uLight",0,0,1,0);let wn=i.button===!0&&Sn.on?Ee.get(i):void 0,In=wn?Math.min(we,wn.length/ct):0;if(L("uNearCount",In),In)L("uNearFade",Math.max(0.01,Sn.lightFade));for(let oe=0;oe<In;oe++){let Kt=Me[oe];for(let Ht=0;Ht<Kt.length;Ht++){let Ot=oe*ct+Ht*4;L(Kt[Ht],wn[Ot],wn[Ot+1],wn[Ot+2],wn[Ot+3])}L(ft[oe],wn[oe*ct+ct-2],wn[oe*ct+ct-1])}if(ae&&M.sent.length===J.length&&J.every((oe,Kt)=>oe===M.sent[Kt]))return;if(M.sent=J.slice(),t.width<R||t.height<te)t.width=Math.max(t.width,R),t.height=Math.max(t.height,te);if(e.viewport(0,0,R,te),e.activeTexture(e.TEXTURE0),ne&&Ye)ne.held=w(ne.back,Ye.back.canvas,!0,zt);else e.bindTexture(e.TEXTURE_2D,ne?.back.tex??B.back);if(e.activeTexture(e.TEXTURE1),ne&&Ye?.front&&dt)w(ne.front,Ye.front.canvas,!1);else e.bindTexture(e.TEXTURE_2D,dt&&ne?.front.tex||B.front);if(e.activeTexture(e.TEXTURE2),ve)w(ve.pic,Q.canvas,!0);else e.bindTexture(e.TEXTURE_2D,ze&&ie.get(i)?.pic.tex||B.back);Fe();let tn=Se&&!Je?.material?Math.max(0,Se.blur??0)*Math.min(1,Math.max(0.05,mt.frostEdge??1))*E:0,Yt=tn>=X.sigma&&4*h.hx*h.hy*E*E>=X.area?Math.min(X.most,Math.floor(tn/X.texel)):0,Wn=Yt>=2?Math.ceil(R/Yt)+1:0,Hn=Yt>=2?Math.ceil(te/Yt)+1:0;if(Yt>=2&&le(Wn,Hn)){let oe=1/(Yt*O.w),Kt=1/(Yt*O.h);e.activeTexture(e.TEXTURE3),e.bindTexture(e.TEXTURE_2D,B.front),e.bindFramebuffer(e.FRAMEBUFFER,O.fbo),e.invalidateFramebuffer(e.FRAMEBUFFER,[e.COLOR_ATTACHMENT0]),e.viewport(0,0,Wn,Hn),e.uniform4f(q,1,Yt,oe,Kt),e.drawArrays(e.TRIANGLES,0,3),e.bindFramebuffer(e.FRAMEBUFFER,null),e.viewport(0,0,R,te),e.bindTexture(e.TEXTURE_2D,O.tex),e.uniform4f(q,2,Yt,oe,Kt),j=2}else if(j)e.uniform4f(q,0,1,0,0),j=0;let on=an(h,E,R,te,In,!!cn?.halo);if(on)e.enable(e.SCISSOR_TEST),e.scissor(on.x,te-on.y-on.h,on.w,on.h);if(e.drawArrays(e.TRIANGLES,0,3),i.ctx.clearRect(0,0,R,te),on)e.disable(e.SCISSOR_TEST),i.ctx.drawImage(t,on.x,t.height-te+on.y,on.w,on.h,on.x,on.y,on.w,on.h);else i.ctx.drawImage(t,0,t.height-te,R,te,0,0,R,te);i.drawn?.()},mn=new Set,vn=(i)=>{let s=!1;for(let g of[...mn])if(g(i))s=!0;else mn.delete(g);return s},S=!1,N=0,z=(i)=>{let s=N?Math.min((i-N)/1000,0.03333333333333333):0.016666666666666666;if(N=i,S=vn(s),S)requestAnimationFrame(z);else N=0},Y=()=>{if(S||!mn.size)return;S=!0,requestAnimationFrame(z)},Z=0,fe=0,ee=(i)=>{if(Z=0,rt)return;let s=fe?Math.min((i-fe)/1000,0.03333333333333333):0.016666666666666666;fe=i;let g=Ne.matches,b=qe.active&&!g?1:0,h=qe.mix;if(qe.mix+=(b-qe.mix)*Math.min(1,s*6),Math.abs(qe.mix-b)<0.002)qe.mix=b;let M=qe.moved||qe.mix!==h;qe.moved=!1;let m=qe.mix!==b;if(C=v||m,vn(s))m=C=!0;let E=Sn.on;if(!E&&Ee.size){for(let U of Ee.keys())U.near=void 0,U.dirty=!0;Ee.clear()}let R=[],te=jt;jt=!1;for(let U of nt){let Se=U.step(s,g),ae=Xt(U,s,g),ne=Se||ae,Ye=Qe(U,s,g),dt=it(U,s,g),ye=Ye||dt;if(ne||ye)m=C=!0;let zt=E&&U.button===!0;if(zt&&U.visible!==Rt.has(U))te=!0;if(!U.visible)continue;let pe=U.repaint===!0;if(ne||ye||U.dirty||pe||M){let Te=U.dirty;if(U.dirty=!1,U.repaint=!1,zt)R.push({v:U,refresh:Te,repaint:ne||Te||pe});else nn(U,Te,ne||Te||pe)}}if(E&&(R.length||te)){let U=new Map;for(let ne of R)U.set(ne.v,ne.v.lens(ne.refresh));let{changed:Se,regrouped:ae}=et(U);for(let ne of R)nn(ne.v,ne.refresh,ne.repaint||ae.has(ne.v),U.get(ne.v));for(let ne of Se)if(ne.visible&&!R.some((Ye)=>Ye.v===ne))nn(ne,!1,ae.has(ne),U.get(ne))}if(K)m=!0;if(K=!1,m)for(let U of re)U.busy=!0;if(re.length=0,v=m,m)ue();else{if(!Z)fe=0;let U=!1;for(let[Se,ae]of ie){if(!ae.busy)continue;ae.busy=!1,ae.due=!0,ae.at=0,Se.repaint=!0,U=!0}if(U)ue()}},ue=()=>{if(!Z&&!rt)Z=requestAnimationFrame(ee)},je=()=>{for(let i of nt)i.dirty=!0;ue()};window.addEventListener("pointermove",(i)=>{if(i.pointerType!=="mouse")return;qe.x=i.clientX,qe.y=i.clientY,qe.active=!0,qe.moved=!0,ue()},{passive:!0}),document.documentElement.addEventListener("pointerleave",()=>{qe.active=!1,qe.moved=!0,ue()}),window.addEventListener("pointerdown",(i)=>{if(!Lt.on||i.button!==0||Ne.matches||!(i.target instanceof Node)||Pn.has(i))return;let s=null,g=null;for(let M of nt){let m=be(M);if(M.pull!==!0||!m||!m.contains(i.target)||m.matches(':disabled, [data-disabled], [aria-disabled="true"]'))continue;if(bt.get(M)?.by)return;if(!g||g.contains(m))s=M,g=m}if(!s||!g)return;let b=en(s);if(!b.moved){let M=getComputedStyle(g).translate;b.own=!M||M==="none"?null:M.split(" ")}let h=At(g,b);b.by={id:i.pointerId,x:i.clientX,y:i.clientY,nowX:i.clientX,nowY:i.clientY,cx:h.x,cy:h.y,lastX:h.x,lastY:h.y,size:Math.max(g.offsetWidth,g.offsetHeight)},b.driftX=b.driftY=0,s.held=!0,ue()},{passive:!0,capture:!0}),window.addEventListener("pointermove",(i)=>{for(let s of bt.values()){if(s.by?.id!==i.pointerId)continue;s.by.nowX=i.clientX,s.by.nowY=i.clientY,ue()}},{passive:!0,capture:!0});let $e=(i)=>{for(let[s,g]of bt){if(g.by?.id!==i.pointerId)continue;Nt(s,g),ue()}};window.addEventListener("pointerup",$e,{passive:!0,capture:!0}),window.addEventListener("pointercancel",$e,{passive:!0,capture:!0});let tt=()=>{qe.moved=!0,ue()};window.addEventListener("pointermove",(i)=>{if(!gt.on||i.pointerId!==Le.id)return;Le.x=i.clientX,Le.y=i.clientY,Le.over=i.target,tt()},{passive:!0,capture:!0}),window.addEventListener("pointerdown",(i)=>{if(!gt.on||i.button!==0||Pn.has(i))return;Le.x=i.clientX,Le.y=i.clientY,Le.over=i.target,Le.id=i.pointerId,tt()},{passive:!0,capture:!0});let Ge=(i)=>{if(i.pointerId!==Le.id)return;Le.id=-1;for(let s of Ke.values())s.press=!1;tt()};window.addEventListener("pointerup",Ge,{passive:!0,capture:!0}),window.addEventListener("pointercancel",Ge,{passive:!0,capture:!0}),window.addEventListener("pointerdown",(i)=>{if(i.button!==0||Pn.has(i)||!(i.target instanceof Node))return;let s=i.target instanceof Element?i.target.closest(Ue):null,g=s&&!s.matches('[data-disabled], [aria-disabled="true"]')?s:null,b=null,h=null;for(let m of nt){let E=be(m);if(!E||E.matches(':disabled, [data-disabled], [aria-disabled="true"]'))continue;if(m.button===!0?!(m.pressArea??E).contains(i.target):!g||m.choices===!1||!m.visible||!E.contains(g))continue;if(!h||h.contains(E))b=m,h=E}let M=b&&Oe(b,i.clientX,i.clientY,b.button===!0?void 0:g??void 0);if(M)M.by=i.pointerId},{passive:!0,capture:!0});let pt=(i)=>{for(let s of Ze.values()){if(s.by!==i.pointerId)continue;s.by=-1,ue()}};window.addEventListener("pointerup",pt,{passive:!0,capture:!0}),window.addEventListener("pointercancel",pt,{passive:!0,capture:!0});let Ft=(i)=>{if(i.key!==" "&&i.key!=="Enter")return;let s=i.type==="keydown";if(s&&i.repeat)return;if(!s){for(let E of Ze.values())E.key=!1;return ue()}let g=document.activeElement;if(!g)return;let b=g.closest(Ue),h=b&&!b.matches('[data-disabled], [aria-disabled="true"]')?b:null,M=null,m=null;for(let E of nt){let R=be(E);if(!R||R.matches(':disabled, [data-disabled], [aria-disabled="true"]'))continue;if(E.button===!0){if(!g.contains(E.canvas))continue;let te=Oe(E);if(te)te.key=!0}else if(h&&E.choices!==!1&&E.visible&&R.contains(h)&&(!m||m.contains(R)))M=E,m=R}if(M&&h){let E=h.getBoundingClientRect(),R=Oe(M,E.left+E.width/2,E.top+E.height/2,h);if(R)R.key=!0}ue()};window.addEventListener("keydown",Ft,!0),window.addEventListener("keyup",Ft,!0),window.addEventListener("focusout",()=>{for(let i of Ze.values())i.key=!1;ue()},!0);let Vt=(i)=>{if(i.key!==" "&&i.key!=="Enter")return;let s=i.type==="keydown";if(s&&(!gt.on||i.repeat))return;let g=document.activeElement;for(let[b,h]of Ke){let M=s&&!h.free&&!!g&&g.contains(b.canvas);if(M&&!h.key&&!h.press)h.x=h.bodyX,h.y=0;h.key=M}ue()};return window.addEventListener("keydown",Vt,!0),window.addEventListener("keyup",Vt,!0),window.addEventListener("focusout",()=>{for(let i of Ke.values())i.key=!1;ue()},!0),new MutationObserver(je).observe(document.documentElement,{attributes:!0,attributeFilter:["class","data-theme","style"]}),new MutationObserver(je).observe(document.body,{attributes:!0,attributeFilter:["data-theme"],subtree:!0}),window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change",je),window.addEventListener("resize",je,{passive:!0}),t.addEventListener("webglcontextlost",()=>{rt=!0;for(let i of nt)i.lost(),i.ctx.clearRect(0,0,i.canvas.width,i.canvas.height);for(let[i,s]of bt){let g=be(i);if(i.held=!1,g&&s.moved)g.style.translate="";if(g&&s.scaled)g.style.scale=""}bt.clear(),Y(),xa=void 0}),{add:(i)=>{nt.add(i),jt=!0,ue()},remove:(i)=>{if(nt.delete(i),Ke.delete(i),Ze.delete(i),i.button===!0)jt=!0,ue();Ee.delete(i),Rt.delete(i),i.near=void 0;let s=bt.get(i);if(s){bt.delete(i),i.held=!1;let h=be(i);if(h&&s.moved)h.style.translate="";if(h&&s.scaled)h.style.scale=""}let g=ie.get(i);if(g)ie.delete(i),clearTimeout(g.timer),e.deleteTexture(g.pic.tex);let b=A.get(i);if(!b)return;A.delete(i),e.deleteTexture(b.back.tex),e.deleteTexture(b.front.tex)},wake:ue,light:(i,s)=>{if(i.button===!0||s?.press)Oe(i,void 0,void 0,void 0,s?.on,s?.press===!0&&i.button!==!0);else Oe(i,void 0,void 0,s?.on??be(i)??void 0)},lit:(i)=>(Ze.get(i)?.glow.x??0)>0.004||(Ke.get(i)?.glow.x??0)>0.004,drive:(i)=>{if(mn.add(i),rt)Y();else ue();return()=>void mn.delete(i)},resolveColor:Ct}}function dn(){if(typeof window>"u")return null;if(xa===void 0)xa=Is();return xa}var Un,xt,sa,va,zo,gt,Jt,Lt,Sn,yn,Pn,ia,Os="default",Qa=(t)=>t??Os,wa=`[data-glass-tempo=quick]{--glass-swap-time:.25s;--glass-swap-ease:cubic-bezier(0.23,1,0.32,1);--glass-letter-time:.25s;--glass-letter-ease:cubic-bezier(0.23,1,0.32,1)}
[data-glass-tempo=default]{--glass-swap-time:.38s;--glass-swap-ease:cubic-bezier(.2,.8,.2,1);--glass-letter-time:.4s;--glass-letter-ease:ease-out}`,_o,De,Ut,se=(t,e,n)=>t+(e-t)*n,H=(t,e=0,n=1)=>Math.max(e,Math.min(n,t)),ut=(t,e,n)=>{let l=H((n-t)/(e-t));return l*l*(3-2*l)},An=(t,e,n)=>[se(t[0],e[0],n),se(t[1],e[1],n),se(t[2],e[2],n)],ya=(t)=>`rgb(${Math.round(t[0]*255)} ${Math.round(t[1]*255)} ${Math.round(t[2]*255)})`,Ns=(t)=>!!t&&t!=="transparent"&&!/rgba\(.*,\s*0\)$/.test(t)&&!/\/\s*0\)$/.test(t),Jn=120,No,zs=`#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
`,_s=`#version 300 es
precision highp float;
uniform vec2 uSize, uCenter, uHalf, uLightDir;
uniform float uUnit, uDevicePx, uRadius, uBevel, uBodyX, uBand, uFieldRadius;
// The body's four corners, where they differ (GlassLens.corners): top left, top right, bottom
// right, bottom left. uCorners is their radius, uFieldCorners the radius the bend follows at each
// (as uRadius and uFieldRadius, which all four equal on every other glass).
uniform vec4 uCorners, uFieldCorners;
uniform vec3 uDrop;
// More droplets (GlassLens.droplets), four at most: centre, radius, bridge softness.
uniform vec4 uDrops[4];
uniform float uDropCount;
uniform vec4 uBlob;
uniform vec2 uBlobShape, uBlobNeck, uBlobFade;
uniform float uRim, uCaustic, uInner, uTopRefl, uTopBase, uRimWidth, uFresnel;
uniform float uShadow, uShadowSoft, uShadowOffset, uShadowFlush;
uniform float uLightMix, uEdgeClear;
uniform vec3 uSurface, uColor, uBorder;
uniform float uBorderWidth, uBorderAlpha;
// An outline (GlassLens.outline): its colour and opacity, and its width.
uniform vec4 uOutline;
uniform float uOutlineWidth;
uniform sampler2D uBack, uFront;
uniform float uTextured, uRefract, uMag, uDisp, uBlurCenter, uBlurEdge, uBlurShift, uFrost, uFrostBlur, uFrostMix;
uniform float uFrostEdge, uSaturation, uBendCurve, uEdgeBand;
uniform vec2 uRadial;
uniform vec4 uBezel;
uniform float uBezelShine;
uniform vec4 uGlow;
uniform vec2 uGlowHalo;
uniform float uGlowBlob;
uniform vec4 uLight;
uniform vec4 uBlobMat;
uniform vec4 uBlobLine;
uniform vec4 uBlobLook;
// The frost of large glass, worked out beforehand at a fraction of the size (FROST_PASS in the
// engine). uFrostPass.x: 0 = no such picture, the frost is worked out here as ever; 1 = this draw
// is that picture; 2 = this draw reads it. Then how many pixels one of its texels covers each
// way, and 1 / (that x the picture's size), to find a pixel in it.
uniform sampler2D uFrostPic;
uniform vec4 uFrostPass;
// How many halvings smaller the picture of the page was painted (BACK_SKIP in the engine): its
// mip levels are read that many lower.
uniform float uBackSkip;
uniform float uCssPx;
uniform sampler2D uAround;
uniform vec4 uAroundBox;
uniform float uAroundScale, uReach;
uniform vec4 uMirror, uSeen;
uniform vec2 uBounce;
uniform float uFall, uSoft;
uniform vec2 uUnder;
// The glass this one melts into (COHESION), up to four, in this glass's design units. uNear: centre
// (from the lens centre) and half size. uNearShape: corner radius, the radius its bend follows (as
// uFieldRadius), the bridge's softness, bevel. What the two share across the bridge: uNearTint
// (tint colour and how much of it covers clear glass, or the colour of tinted glass), uNearLine
// (rim line colour and opacity), uNearLook (bend, 1 = clear, rim line width, cursor light angle),
// uNearShade (shadow, its softness and offset, its design unit in this glass's), uNearMirror (as
// uMirror.z, uReach and uSoft, and how much it mirrors, × this glass's) and the light of a press,
// uNearGlow and uNearLight (as uGlow and uLight).
// uNearPair: 1 = that glass's canvas lies over this one's; how joined the two are (0 = apart, 1 =
// the bridge between them has some body: the light of a press on either fills both).
uniform float uNearCount;
uniform vec4 uNear[4], uNearShape[4], uNearTint[4], uNearLine[4], uNearLook[4], uNearShade[4], uNearMirror[4], uNearGlow[4], uNearLight[4];
uniform vec2 uNearPair[4];
// How far the light of a press runs into the glass it reaches before it has faded (× its half height).
uniform float uNearFade;
out vec4 outColor;

// design units -> texture uv (textures are uploaded flipped: top row at v = 1)
vec2 toUv(vec2 d) {
  vec2 q = d * uUnit;
  return clamp(vec2(q.x / uSize.x, 1.0 - q.y / uSize.y), vec2(0.0005), vec2(0.9995));
}
vec3 backdrop(vec2 st, float lod) {
  vec4 c = textureLod(uBack, st, max(lod - uBackSkip, 0.0));
  return c.rgb + (1.0 - c.a) * uSurface;
}
// What surrounds the glass (GlassLens.reflection), at a point of the canvas in design units and
// blurred over spread. Where the picture is empty, or there is none, it is the surface colour.
vec3 around(vec2 d, float spread) {
  vec2 st = clamp((d - uAroundBox.xy) / uAroundBox.zw, vec2(0.002), vec2(0.998));
  vec4 c = textureLod(uAround, vec2(st.x, 1.0 - st.y), log2(max(spread * uAroundScale, 1.0)));
  return c.rgb + (1.0 - c.a) * uSurface;
}
// Frosted glass: the backdrop under a gaussian blur of deviation sigma (design units),
// gathered from 32 taps on a golden-angle spiral out to 2.5 deviations. Each tap reads a
// mip about as wide as the gap between taps, so the frost stays smooth while the backdrop moves.
vec3 frosted(vec2 p, float sigma) {
  float lod = max(log2(sigma * 0.8 * uUnit) - 0.5, 0.0);
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = 0; i < 32; i++) {
    float f = float(i) + 0.5;
    float r = sqrt(f / 32.0) * 2.5 * sigma;
    float a = f * 2.39996323;
    float w = exp(-0.5 * r * r / (sigma * sigma));
    sum += backdrop(toUv(p + r * vec2(cos(a), sin(a))), lod) * w;
    total += w;
  }
  return sum / total;
}
// The sharp bend: the backdrop at p pushed by bend, its colours split slightly.
vec3 bent(vec2 p, vec2 bend, float split, float lod) {
  return vec3(
    backdrop(toUv(p + bend * (1.0 + split)), lod).r,
    backdrop(toUv(p + bend), lod).g,
    backdrop(toUv(p + bend * (1.0 - split)), lod).b);
}
float roundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
// The body: a rounded box with a radius of its own in each corner. (The four distances agree
// where the quadrants meet: away from a corner, a rounded box does not depend on its radius.)
float bodyRect(vec2 p, vec4 r) {
  return roundRect(p, uHalf, p.x < 0.0 ? (p.y < 0.0 ? r.x : r.w) : (p.y < 0.0 ? r.y : r.z));
}
float melt(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (a - b) / k, 0.0, 1.0);
  return mix(a, b, h) - k * h * (1.0 - h);
}
// The glass shape: a pill body, smoothly unioned with a separating droplet.
float bodyShape(vec2 p) {
  float body = bodyRect(p - vec2(uBodyX, 0.0), uCorners);
  if (uDrop.y > 0.0) {
    float d = length(p - vec2(uDrop.x, 0.0)) - uDrop.y;
    float k = max(uDrop.z, 1e-3);
    float h = clamp(0.5 + 0.5 * (d - body) / k, 0.0, 1.0);
    body = mix(d, body, h) - k * h * (1.0 - h);
  }
  // A row of droplets: each melts into the body and the droplets before it, so they leave as a chain.
  for (int i = 0; i < 4; i++) {
    if (float(i) >= uDropCount) break;
    body = melt(length(p - uDrops[i].xy) - uDrops[i].z, body, max(uDrops[i].w, 1e-3));
  }
  return body;
}
// ...and with the optional second box (uBlobShape.y = its bridge softness, 0 = none).
float blobSoft(vec2 p) {
  float k = uBlobShape.y;
  if (uBlobNeck.y > 0.0) {
    float n = (p.x - uBlobNeck.x) / uBlobNeck.y;
    // A peaked falloff: as the softness drops, the bridge thins into a thread before it breaks.
    k *= exp(0.2 - sqrt(n * n + 0.04));
  }
  // On a small body the bridge belongs to the side that faces the second box: towards the far
  // edge the softness fades out (uBlobFade: how much, and how far in), or it raises a ridge there.
  if (uBlobFade.x > 0.0) {
    float back = smoothstep(-uHalf.y, -uHalf.y + 2.0 * uHalf.y * max(uBlobFade.y, 0.01), p.y * sign(uBlob.y));
    k *= mix(1.0, back, uBlobFade.x);
  }
  return max(k, 1e-3);
}
// The glass's own shape: the body, its droplet and its blob.
float selfShape(vec2 p) {
  float s = bodyShape(p);
  if (uBlobShape.y <= 0.0) return s;
  return melt(roundRect(p - uBlob.xy, uBlob.zw, uBlobShape.x), s, blobSoft(p));
}
// A glass this one melts into (COHESION): a rounded box.
float nearBox(int i, vec2 p) {
  return roundRect(p - uNear[i].xy, uNear[i].zw, uNearShape[i].x);
}
// The shape: its own, melted into every glass within reach.
float shape(vec2 p) {
  float s = selfShape(p);
  for (int i = 0; i < 4; i++) {
    if (float(i) >= uNearCount) break;
    s = melt(nearBox(i, p), s, max(uNearShape[i].z, 1e-3));
  }
  return s;
}
// What casts the drop shadow: the body alone once a blob has a glass of its own.
float caster(vec2 p) {
  return uBlobShape.y > 0.0 && uBlobLine.z > 0.5 ? bodyShape(p) : shape(p);
}
// The body with corners at least as round as the bend is deep (see uBand in main).
float field(vec2 p) {
  float f = bodyRect(p - vec2(uBodyX, 0.0), uFieldCorners);
  if (uBlobShape.y > 0.0) f = melt(roundRect(p - uBlob.xy, uBlob.zw, uBlobShape.x), f, blobSoft(p));
  for (int i = 0; i < 4; i++) {
    if (float(i) >= uNearCount) break;
    f = melt(roundRect(p - uNear[i].xy, uNear[i].zw, uNearShape[i].y), f, max(uNearShape[i].z, 1e-3));
  }
  return f;
}
// The reference darkens linear colour; on sRGB values the same factor is k^(1/2.2).
float dim(float k) { return pow(clamp(k, 0.0, 1.0), 1.0 / 2.2); }
vec3 dim(vec3 k) { return pow(clamp(k, 0.0, 1.0), vec3(1.0 / 2.2)); }
float height(vec2 p, float bevel) {
  float t = pow(clamp(-shape(p) / bevel, 0.0, 1.0), 1.0 / 1.4);
  return sqrt(1.0 - (1.0 - t) * (1.0 - t));
}
// Radial bend (the SVG card's): towards the centre, strongest at the rim, fading over the
// half size. uRadial is the full bend per axis (design units); uEdgeBand / 0.35 = bendDepth.
float radialRatio(float d) {
  return clamp(1.0 - abs(d) / (min(uHalf.x, uHalf.y) * uEdgeBand / 0.35), 0.0, 1.0);
}
// d = shape(q): the caller has it already.
vec2 radialBend(vec2 q, float d) {
  vec2 c = q - vec2(uBodyX, 0.0);
  float k = pow(radialRatio(d), uBendCurve) * smoothstep(1.5 * uCssPx, -0.5 * uCssPx, d);
  return -c / max(length(c), 1e-4) * k * uRadial;
}
// Frost after the bend: every tap is bent on its own, and taps outside the glass are left
// out (the SVG filter saw nothing beyond the card), so the rim keeps its colour.
vec3 frostedRadial(vec2 q, float dq, float sigma) {
  float lod = max(log2(sigma * 0.8 * uUnit) - 0.5, 0.0);
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = 0; i < 32; i++) {
    float f = float(i) + 0.5;
    float r = sqrt(f / 32.0) * 2.5 * sigma;
    float a = f * 2.39996323;
    vec2 t = q + r * vec2(cos(a), sin(a));
    // One shape per tap: it masks the tap and bends it.
    float dt = shape(t);
    float w = exp(-0.5 * r * r / (sigma * sigma)) * step(dt, 0.0);
    sum += backdrop(toUv(uCenter + t + radialBend(t, dt)), lod) * w;
    total += w;
  }
  return total > 1e-4 ? sum / total : backdrop(toUv(uCenter + q + radialBend(q, dq)), lod);
}
// How much of the frost this deep in the glass is read from the picture (0 = worked out here).
// Within four of the picture's texels of the rim it is worked out in full: it changes too fast
// there for a smaller picture. The picture fades in over the inner half of that band.
float frostDeep(float d) {
  if (uFrostPass.x < 1.5) return 0.0;
  float band = 4.0 * uFrostPass.y * uDevicePx;
  return 1.0 - smoothstep(-band, -0.5 * band, d);
}
vec3 frostPicture() {
  return texture(uFrostPic, gl_FragCoord.xy * uFrostPass.zw).rgb;
}

void main() {
  // The frost's own pass draws one texel for every uFrostPass.y pixels each way, and a little
  // past the rim, so that a pixel on the rim finds its neighbours in the picture.
  bool pre = uFrostPass.x > 0.5 && uFrostPass.x < 1.5;
  vec2 fc = pre ? gl_FragCoord.xy * uFrostPass.y : gl_FragCoord.xy;
  float frostReach = pre ? 1.0 + 2.0 * uFrostPass.y * uDevicePx : 1.0;
  vec2 px = vec2(fc.x, uSize.y - fc.y);
  vec2 local = px / uUnit - uCenter;
  float dist = shape(local);

  // Melted into other glass (COHESION), both canvases draw one body: each its own side of the line
  // where the two glasses are as near (side: how much nearer the nearest neighbour is here). What
  // the look depends on is shared across the bridge: a neighbour takes r / (1 + Σ r) of it, none
  // deep in this glass, half on that line, all of it deep in its own glass. Both canvases work out
  // the same values on the line, so it does not show. Without neighbours, each is this glass's own.
  float side = -1.0;
  float share = 1.0;
  float mine = dist;
  float nearTotal = 1.0;
  float nearT[4] = float[4](0.0, 0.0, 0.0, 0.0);
  float nearD[4] = float[4](0.0, 0.0, 0.0, 0.0);
  float scale = 1.0;
  float bevel = uBevel;
  float refract = uRefract;
  float blurShift = uBlurShift;
  float shadowAmount = uShadow;
  float shadowSoft = uShadowSoft;
  float shadowOffset = uShadowOffset;
  float ny = local.y / uHalf.y;
  float nx = (local.x - uBodyX) / uHalf.x;
  float ly = local.y;
  vec2 lightDir = uLightDir;
  vec3 lineColor = uBorder;
  float lineAlpha = step(1e-4, uBorderWidth) * uBorderAlpha;
  float lineWidth = uBorderWidth;
  vec3 mirrorShape = vec3(uMirror.z, uReach, uSoft);
  float glowNear = 0.0;
  float lightNear = 0.0;
  float ownLight = 1.0;
  if (uNearCount > 0.0) {
    mine = selfShape(local);
    float nearest = 1e9;
    float sumScale = 1.0;
    float sumBevel = uBevel;
    float sumRefract = uRefract;
    vec3 sumShadow = vec3(uShadow, uShadowSoft, uShadowOffset);
    vec3 sumPlace = vec3(ny, nx, ly);
    vec2 sumDir = uLightDir;
    vec3 sumLine = uBorder * lineAlpha;
    float sumAlpha = lineAlpha;
    float sumWidth = uBorderWidth * lineAlpha;
    vec3 sumMirror = mirrorShape;
    float apartAll = 0.0;
    float glowJoined = 0.0;
    float lightJoined = 0.0;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      float d = nearBox(i, local);
      nearD[i] = d;
      nearest = min(nearest, d);
      // How far this point has gone over to the neighbour: 0 to 1 across the bridge's softness.
      float t = clamp(0.5 + (mine - d) / max(uNearShape[i].z, 1e-3), 0.0, 1.0);
      nearT[i] = t;
      float r = t / max(1.0 - t, 1e-4);
      nearTotal += r;
      vec4 n = uNear[i];
      sumScale += r * uNearShade[i].w;
      sumBevel += r * uNearShape[i].w;
      sumRefract += r * uNearLook[i].x;
      sumShadow += r * uNearShade[i].xyz;
      sumPlace += r * vec3((local.y - n.y) / n.w, (local.x - n.x) / n.z, local.y - n.y);
      sumDir += r * vec2(cos(uNearLook[i].w), sin(uNearLook[i].w));
      float a = uNearLine[i].w;
      sumLine += r * a * uNearLine[i].rgb;
      sumAlpha += r * a;
      sumWidth += r * a * uNearLook[i].z;
      sumMirror += r * uNearMirror[i].xyz;
      // The light of a press on either glass: shared like the rest while they are apart, and all of
      // it everywhere once they are joined, so it runs on through the whole body.
      // ...fading as it goes deeper into this glass from the line between them, as a reflection would.
      float join = uNearPair[i].y * exp(-max(d - mine, 0.0) / max(uHalf.y * uNearFade, 0.5));
      float apart = r * (1.0 - join);
      apartAll += apart;
      vec2 gd = (local - uNearGlow[i].xy) / max(uNearGlow[i].z, 1.0);
      float glow = uNearGlow[i].w * exp(-dot(gd, gd));
      float light = uNearLight[i].w * max(1.0 - length(local - uNearLight[i].xy) / max(uNearLight[i].z, 1e-3), 0.0);
      glowNear += apart * glow;
      lightNear += apart * light;
      glowJoined += join * glow;
      lightJoined += join * light;
    }
    side = mine - nearest;
    share = clamp(0.5 - side / (4.0 * uDevicePx), 0.0, 1.0);
    // Lengths built into the look (in design units) follow the shared design unit.
    scale = sumScale / nearTotal;
    bevel = sumBevel / nearTotal;
    refract = sumRefract / nearTotal;
    blurShift = uBlurShift + log2(max(scale, 1e-3));
    shadowAmount = sumShadow.x / nearTotal;
    shadowSoft = sumShadow.y / nearTotal;
    shadowOffset = sumShadow.z / nearTotal;
    ny = sumPlace.x / nearTotal;
    nx = sumPlace.y / nearTotal;
    ly = sumPlace.z / nearTotal;
    if (dot(sumDir, sumDir) > 1e-6) lightDir = normalize(sumDir);
    lineAlpha = sumAlpha / nearTotal;
    if (sumAlpha > 1e-4) {
      lineColor = sumLine / sumAlpha;
      lineWidth = sumWidth / sumAlpha;
    }
    mirrorShape = sumMirror / nearTotal;
    glowNear = glowNear / nearTotal + glowJoined;
    lightNear = lightNear / nearTotal + lightJoined;
    ownLight = 1.0 - apartAll / nearTotal;
  }

  // Drop shadow: tight + ambient, kept near the glass, faded before the canvas edge.
  float vFade = smoothstep(-0.1, 0.9, ny) * 0.92 + 0.08;
  // (uShadowFlush: the shadow is whole from the edge on, with no lighter band between it and the glass.)
  float outside = mix(smoothstep(-4.0 * scale, 14.0 * scale, dist), 1.0, uShadowFlush);
  float near = 1.0 - smoothstep(-6.0 * scale, shadowSoft, caster(local - vec2(0.0, shadowOffset)));
  float far = 1.0 - smoothstep(-10.0 * scale, shadowSoft * 1.5, caster(local - vec2(0.0, shadowOffset * 1.6)));
  float border = min(min(px.x, px.y), min(uSize.x - px.x, uSize.y - px.y));
  float sh = clamp((near + far) * shadowAmount * vFade * outside, 0.0, 0.85) * smoothstep(0.0, 14.0, border);
  vec4 outsideCol = vec4(0.0, 0.0, 0.0, 1.0 - dim(1.0 - sh));

  // Glow (see below): its strength here. It stays inside the glass unless a halo is asked for
  // (uGlowHalo: 1 = around the body, 2 = around the blob; and how much).
  float glowAt = 0.0;
  if (uGlow.w > 0.0) {
    vec2 gd = (local - uGlow.xy) / max(uGlow.z, 1.0);
    glowAt = uGlow.w * exp(-dot(gd, gd));
    if (uGlowHalo.x > 0.5) {
      // Past that edge it brightens the page the same way: the page's own colour at its
      // brightest, laid over just thick enough to lift the surface colour to L^(1 / (1 + halo)).
      float edgeDist = uGlowHalo.x > 1.5 ? roundRect(local - uBlob.xy, uBlob.zw, uBlobShape.x) : bodyRect(local - vec2(uBodyX, 0.0), uCorners);
      float halo = glowAt * uGlowHalo.y * exp(-max(edgeDist, 0.0) / 28.0) * smoothstep(0.0, 14.0, border);
      float pageL = max(dot(uSurface, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
      float pageMax = max(max(uSurface.r, uSurface.g), uSurface.b);
      float cover = clamp((pow(pageL, 1.0 / (1.0 + halo)) / pageL - 1.0) * pageMax / max(1.0 - pageMax, 1e-3), 0.0, 1.0);
      outsideCol = vec4(uSurface / max(pageMax, 1e-3) * cover, cover + outsideCol.a * (1.0 - cover));
    }
  }

  // Outside the glass the shadow (and the halo) is the whole pixel: about half of every canvas
  // stops here, before the bevel, the bend and the light are worked out.
  float aa = max(fwidth(dist), 1e-4);
  float mask = 1.0 - smoothstep(-aa, aa, dist);
  // Past the line, the neighbour's own canvas draws the body: here only this glass's share of the
  // shadow the two cast together. Along the line the two canvases cross-fade over a few px: the
  // one beneath draws its glass a little past the line, and the one above fades in over it, so
  // what little the two pictures differ by (each blurs its own picture of the page) does not show
  // as a line. cover: how much of the glass this canvas draws here.
  float cover = 1.0;
  if (uNearCount > 0.0) {
    outsideCol *= share;
    float fade = 4.0 * uCssPx;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      float s = mine - nearD[i];
      if (uNearPair[i].x > 0.5) cover *= step(s, fade + 2.0 * uDevicePx);
      else cover *= smoothstep(fade, -fade, s);
    }
    if (cover <= 0.0 && !pre) {
      outColor = outsideCol * (1.0 - mask);
      return;
    }
  }
  if (mask <= 0.0 && !pre) {
    outColor = outsideCol;
    return;
  }

  // The lighting belongs to the body. A melted blob takes none of it (no reflection, inner
  // shading, rim light or caustic): its face stays flat, and the light fades out where it begins.
  float lit = 1.0;
  if (uBlobShape.y > 0.0) lit = 1.0 - smoothstep(-2.0, 8.0, bodyRect(local - vec2(uBodyX, 0.0), uCorners));
  // A blob with a glass of its own: its tint, frost and bend take over where the light leaves.
  float own = (1.0 - lit) * uBlobLine.z;
  float frostCover = mix(uFrost, uBlobMat.x, own);
  float frostBlur = mix(uFrostBlur, uBlobMat.y, own);
  float bendCurve = mix(uBendCurve, uBlobMat.z, own);
  float edgeBand = mix(uEdgeBand, uBlobMat.w, own);

  // Surface normal from the bevel height field.
  float e = 1.25 * scale;
  float h = height(local, bevel);
  vec2 grad = vec2(height(local + vec2(e, 0.0), bevel) - h, height(local + vec2(0.0, e), bevel) - h) / e;
  vec3 normal = normalize(vec3(-grad * 42.0 * scale, 1.0));
  float depth = clamp(1.0 - h, 0.0, 1.0);
  float edge = 1.0 - smoothstep(0.0, bevel * edgeBand, -dist);
  vec2 dir = normalize(vec2(shape(local + vec2(e, 0.0)) - dist, shape(local + vec2(0.0, e)) - dist) + 1e-6);

  vec3 glass;
  if (uTextured > 0.5 && uBezel.x > 0.0) {
    // Bezel bend (Glisse's optics, MIT). uBezel: the bevel's width, the pull at the very edge
    // (design units), the zoom, and how far apart the colours are read along the pull.
    // The way in from the rim turns smoothly round each corner: that of a shape whose corners
    // are at least as round as the bevel is wide (the field; see uFieldRadius).
    float fd = field(local);
    vec2 way = normalize(vec2(field(local + vec2(e, 0.0)) - fd, field(local + vec2(0.0, e)) - fd) + 1e-6);
    float x = clamp(-dist / uBezel.x, 0.0, 1.0);
    float pull = uBezel.y * (1.0 - sqrt((2.0 - x) * x));
    vec2 middle = uCenter + vec2(uBodyX, 0.0);
    vec2 base = middle + (local - vec2(uBodyX, 0.0)) / uBezel.z - way * pull;
    vec2 spread = way * pull * uBezel.w;
    // (Read apart by under a fifth of a device px, the colours are one reading.)
    bool split = dot(spread, spread) * uUnit * uUnit >= 0.04;
    if (frostBlur > 0.0 && dist < frostReach) {
      // Frosted: each colour gathers its own patch, where the weight of its readings lies.
      // (Deep in large glass it is read from the frost's own picture, as on every other bend.)
      float deep = frostDeep(dist);
      vec3 frost = deep > 0.0 ? frostPicture() : vec3(0.0);
      if (deep < 1.0) {
        vec3 here = split
          ? vec3(frosted(base + spread * 0.7778, frostBlur).r, frosted(base, frostBlur).g, frosted(base - spread * 0.7778, frostBlur).b)
          : frosted(base, frostBlur);
        frost = mix(here, frost, deep);
      }
      if (pre) {
        outColor = vec4(frost, 1.0);
        return;
      }
      glass = frost;
    } else if (split) {
      // Seven readings along the bend: red weighted to the far end, blue to the near, green
      // between, each as soft as the readings are apart, so the colours run into each other.
      float wide = max(log2(max(length(spread) * uUnit / 3.0, 1.0)), 0.0);
      vec3 a = backdrop(toUv(base + spread), wide);
      vec3 b = backdrop(toUv(base + spread * 0.6667), wide);
      vec3 c = backdrop(toUv(base + spread * 0.3333), wide);
      vec3 d = backdrop(toUv(base), wide);
      vec3 f = backdrop(toUv(base - spread * 0.3333), wide);
      vec3 g = backdrop(toUv(base - spread * 0.6667), wide);
      vec3 k = backdrop(toUv(base - spread), wide);
      glass = vec3(
        (a.r + b.r * 0.6667 + c.r * 0.3333) * 0.5,
        (b.g * 0.3333 + c.g * 0.6667 + d.g + f.g * 0.6667 + g.g * 0.3333) / 3.0,
        (f.b * 0.3333 + g.b * 0.6667 + k.b) * 0.5);
    } else {
      glass = backdrop(toUv(base), 0.0);
    }
    if (uSaturation != 1.0) glass = max(mix(vec3(dot(glass, vec3(0.2126, 0.7152, 0.0722))), glass, uSaturation), 0.0);
  } else if (uTextured > 0.5 && (uRadial.x > 0.0 || uRadial.y > 0.0)) {
    // Radial bend, then frost: the old SVG card's rim.
    float ratio = radialRatio(dist);
    float sharpLod = max(uBlurShift, 0.0);
    if (uFrostBlur > 0.0 && dist < frostReach) {
      float deep = frostDeep(dist);
      vec3 frost = deep > 0.0 ? frostPicture() : vec3(0.0);
      if (deep < 1.0) frost = mix(frostedRadial(local, dist, uFrostBlur * mix(1.0, uFrostEdge, pow(ratio, 1.3))), frost, deep);
      if (pre) {
        outColor = vec4(frost, 1.0);
        return;
      }
      glass = uFrostMix < 1.0 ? mix(bent(uCenter + local, radialBend(local, dist), uDisp * 0.35, sharpLod), frost, uFrostMix) : frost;
    } else {
      glass = bent(uCenter + local, radialBend(local, dist), uDisp * 0.35, sharpLod);
    }
    if (uSaturation != 1.0) glass = max(mix(vec3(dot(glass, vec3(0.2126, 0.7152, 0.0722))), glass, uSaturation), 0.0);
  } else if (uTextured > 0.5) {
    // Refraction: magnify the middle, bend inwards at the rim, split colours slightly.
    // A lens with square corners (uBand > 0) bends deeper than its corner radius. The
    // bend then follows a shape whose corners are at least that round: on the real
    // shape its direction would break along the diagonals. Mask and light keep the real shape.
    float bendEdge = edge;
    vec2 bendDir = dir;
    if (uBand > 0.0) {
      float fd = field(local);
      bendDir = normalize(vec2(field(local + vec2(e, 0.0)) - fd, field(local + vec2(0.0, e)) - fd) + 1e-6);
      bendEdge = 1.0 - smoothstep(0.0, uBand, -fd);
    }
    vec2 magnified = local / (uMag * h + 1.0);
    vec2 bend = -bendDir * refract * pow(bendEdge, bendCurve);
    float split = uDisp * 0.35 * (1.0 - own);
    float lod = max(mix(uBlurCenter, uBlurEdge, pow(bendEdge, 1.3)) + blurShift, 0.0);
    vec2 at = uCenter + magnified;
    if (frostBlur > 0.0 && dist < frostReach) {
      // Frosted (inside the glass only: outside, nothing of it shows). The frost hides the
      // colour split, so one bent point is enough; uFrostMix lets the sharp bend show through.
      float deep = frostDeep(dist);
      vec3 frost = deep > 0.0 ? frostPicture() : vec3(0.0);
      if (deep < 1.0) frost = mix(frosted(at + bend, frostBlur * mix(1.0, uFrostEdge, pow(bendEdge, 1.3))), frost, deep);
      if (pre) {
        outColor = vec4(frost, 1.0);
        return;
      }
      glass = uFrostMix < 1.0 ? mix(bent(at, bend, split, lod), frost, uFrostMix) : frost;
    } else {
      glass = bent(at, bend, split, lod);
    }
    // Vibrancy: what shows through, more (or less) saturated; a blob's own glass has its own.
    float vivid = mix(uSaturation, uBlobLook.w, own);
    if (vivid != 1.0) glass = max(mix(vec3(dot(glass, vec3(0.2126, 0.7152, 0.0722))), glass, vivid), 0.0);
  } else {
    // Tinted glass: its own colour in the middle, thinning towards the rim.
    glass = mix(uSurface, uColor, 1.0 - edge * uEdgeClear);
  }

  // (The frost's own pass ends here: where there is no frost, its picture is empty.)
  if (pre) {
    outColor = vec4(0.0);
    return;
  }

  // Top reflection.
  float top = ((1.0 - smoothstep(-0.05, 0.75, ny)) * (1.0 - nx * 0.12) * uTopRefl * 0.6 + uTopBase) * lit;
  vec3 topDim = dim(1.0 - vec3(1.0, 1.0, 0.72) * top);
  glass *= topDim;
  vec3 seenThrough = glass;

  // Frosted resting state: a still lens is the flat highlight colour.
  glass = mix(glass, mix(uColor, uBlobLook.rgb, own), frostCover * step(0.5, uTextured));
  // Melted into a neighbour (COHESION), the glass turns into that one's tint or colour across the
  // bridge. Clear glass beside tinted turns all the way by the line, for the tinted side cannot
  // draw what lies behind: that one keeps its own look, and the clear side meets it there.
  float mirrorShare = 1.0;
  if (uNearCount > 0.0) {
    vec3 sumLook = glass;
    float sumW = 1.0;
    float sumMirrors = 1.0;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      bool clearNear = uNearLook[i].y > 0.5;
      float t = clearNear == (uTextured > 0.5) ? nearT[i] : (clearNear ? 0.0 : min(1.0, 2.0 * nearT[i]));
      float w = t / max(1.0 - t, 1e-4);
      vec3 look = clearNear ? mix(seenThrough, uNearTint[i].rgb, uNearTint[i].a) : mix(uSurface, uNearTint[i].rgb, 1.0 - edge * uEdgeClear) * topDim;
      sumLook += w * look;
      sumW += w;
      sumMirrors += w * uNearMirror[i].w;
    }
    glass = sumLook / sumW;
    // What it mirrors is shared the same way: towards tinted glass, which mirrors nothing, it fades
    // out. Each canvas mirrors its own picture of the surroundings, so the mirror fades out across
    // the bridge too, to nothing on the line: the middle of one body mirrors nothing anyway.
    mirrorShare = sumMirrors / sumW;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      mirrorShare *= 1.0 - 4.0 * nearT[i] * (1.0 - nearT[i]);
    }
  }

  // Inner shading: just inside the rim, a wide band on the left, a deep ring.
  float up = clamp(-dir.y, 0.0, 1.0);
  float right = clamp(dir.x, 0.0, 1.0);
  float left = clamp(-dir.x, 0.0, 1.0);
  float down = clamp(dir.y, 0.0, 1.0);
  float inner = uInner * lit;
  float innerBand = smoothstep(bevel * -0.19, bevel * -0.024, dist);
  glass *= dim(1.0 - innerBand * (up + left * 0.6 + right * 0.3 + down * 0.15) * inner * 2.2);
  float deepBand = smoothstep(bevel * -0.73, bevel * -0.13, dist);
  glass *= dim(1.0 - deepBand * left * inner * 2.0);
  float hx = (dist + bevel * 0.45) / (bevel * 0.26);
  float ring = exp(-hx * hx);
  glass *= dim(1.0 - ring * (right * 0.9 + up * 0.5 + left * 0.4 + down * 0.3) * inner * 1.5);

  // Rim light + fresnel; leans a little towards the cursor when there is one.
  float fresnel = pow(clamp(1.0 - normal.z, 0.0, 1.0), 6.0);
  float rimW = max(uDevicePx * 1.1, scale) * uRimWidth;
  float rimLine = 1.0 - smoothstep(0.0, rimW * 1.6, abs(dist + rimW * 1.8));
  float fall = exp(-(ly / (30.0 * scale)) * (ly / (30.0 * scale)));
  float studio = right * right * fall * 0.9 + down * down * 0.2 + left * left * 0.55;
  float lightCos = dot(dir, lightDir);
  float facing = clamp(lightCos, 0.0, 1.0);
  float away = clamp(-lightCos, 0.0, 1.0);
  float aimed = facing * facing * 0.9 + away * away * 0.55;
  float lean = uLightMix * 0.4;
  float rimDir = mix(studio, aimed, lean);
  float front = mix(right, facing, lean);
  float back = mix(left, away, lean);
  // What this point of the glass mirrors. The bevel is a curved mirror: its very edge looks far
  // out, the way the rim faces there, and the look shortens with depth, down to nothing at the
  // band's inner end (uMirror.z). So a neighbour's picture is squeezed into the rim, deepest
  // where it is nearest and thinner as the rim turns away from it: a crescent on a round glass,
  // on a pill a band that tapers round the ends. Each point gathers a soft patch of the
  // surroundings (uSoft wide) at three places along its look, so the picture has no hard edge.
  // What the glass lies on is gathered the same way on the rim's inner side, as far in as the
  // look goes out (no further than the glass's shorter half): the mirror shows what differs from
  // that, so a picture the glass lies on is not taken for a neighbour. It counts once it differs
  // from the page's surface by more than a neighbour's colour can reach in through those soft
  // patches (uUnder: from where, and where in full): on a plain page it is the surface itself.
  float into = clamp(-dist / mirrorShape.x, 0.0, 1.0);
  float look = mirrorShape.y * (1.0 - into);
  vec2 rimAt = uCenter + local - dir * dist;
  vec2 across = vec2(-dir.y, dir.x) * mirrorShape.z * 0.7;
  bool mirrors = uMirror.x + uMirror.y > 0.0 && into < 1.0;
  float inside = min(uHalf.x, uHalf.y);
  vec3 seen = vec3(0.0);
  vec3 under = mirrors ? vec3(0.0) : uSurface;
  for (int i = 0; i < 3; i++) {
    float ahead = look * (0.4 + 0.3 * float(i));
    vec2 at = rimAt + dir * ahead;
    seen += (around(at, mirrorShape.z) * 0.4 + around(at + across, mirrorShape.z) * 0.3 + around(at - across, mirrorShape.z) * 0.3) * uSeen[i];
    if (mirrors) {
      vec2 below = rimAt - dir * min(ahead, inside);
      under += (around(below, mirrorShape.z) * 0.4 + around(below + across, mirrorShape.z) * 0.3 + around(below - across, mirrorShape.z) * 0.3) * uSeen[i];
    }
  }
  vec3 lies = abs(under - uSurface);
  under = mix(uSurface, under, smoothstep(uUnder.x, uUnder.y, max(max(lies.r, lies.g), lies.b)));
  // The light is white where it lands; the far side and the bottom are lit by what bounces back
  // from the surroundings, and take their colour (white from anything dark or grey).
  float seenMax = max(max(seen.r, seen.g), seen.b);
  vec3 bounce = mix(vec3(1.0), seen / max(seenMax, 1e-3), smoothstep(0.08, 0.5, seenMax) * uBounce.y);
  vec3 rimCol = mix(vec3(1.0), bounce, down * 0.6);
  rimCol = mix(rimCol, bounce * uBounce.x, back * 0.85);
  glass += rimCol * (rimLine * rimDir * uRim + fresnel * front * uFresnel * step(0.001, uRim)) * lit;

  // Reflection: the rim mirrors what differs from what the glass lies on (the page's surface, or
  // the picture under it). A neighbour of another colour shows on the rim that faces it; a darker
  // one dims it a little. What lies under the glass itself shows through it and is mirrored
  // nowhere: the tint covers the glass to its edge.
  // (uMirror: on the line, in the band inside it, that band's depth, the dimming. uSeen.w: the gain.)
  // much: how far what is seen differs from what is under; hue: that difference at full strength.
  vec3 differs = (seen - under) * uSeen.w;
  float much = max(max(abs(differs.r), abs(differs.g)), abs(differs.b));
  vec3 hue = differs / max(much, 1e-4);
  much = min(much, 1.0);
  // On the rim it is the rim light's own line, no thicker; the band begins inside that line.
  float band = pow(1.0 - into, uFall) * uMirror.y * smoothstep(0.0, rimW * 1.8, -dist);
  float mirror = min(lit * max(rimLine * uMirror.x, band), 1.0) * much * mirrorShare;
  // What it lacks of the colour under the glass is taken out of the glass; then the glass is
  // lifted towards the neighbour's colour: dark glass mirrors it on any page.
  glass *= 1.0 - max(-hue, 0.0) * mirror * uMirror.w;
  glass += max(clamp(under + hue, 0.0, 1.0) - glass, 0.0) * mirror;

  // Glow: light let in at one point, fading smoothly with distance. It brightens whatever glass
  // is near, evenly from the middle to the rim, a melted blob included (the halo is above),
  // unless the light is kept to the body (uGlowBlob: how much of it the blob takes).
  // Melted, the light of a press on a neighbour runs on into this side of the bridge.
  float glassL = max(dot(glass, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
  float glowHere = glowAt * mix(uGlowBlob, 1.0, lit);
  if (uNearCount > 0.0) glowHere = glowHere * ownLight + glowNear;
  glass *= pow(glassL, 1.0 / (1.0 + glowHere)) / glassL;

  // Pointer light (LIGHT): white laid over the glass, strongest where the press landed and falling
  // off evenly to nothing at its radius. (uLight: its centre, its radius, how white.)
  float white = uLight.w > 0.0 ? uLight.w * max(1.0 - length(local - uLight.xy) / max(uLight.z, 1e-3), 0.0) : 0.0;
  if (uNearCount > 0.0) white = white * ownLight + lightNear;
  if (white > 0.0) glass = mix(glass, vec3(1.0), min(white, 1.0));

  // Caustic: warm light gathering inside the bottom edge.
  glass += vec3(1.0, 0.92, 0.86) * smoothstep(0.72, 0.98, depth) * down * uCaustic * lit;

  // Bordered body (outline buttons): a flat line just inside the edge.
  glass = mix(glass, lineColor, smoothstep(-lineWidth - aa, -lineWidth + aa, dist) * lineAlpha);
  // An outline on the very edge, over that line: what is left of the line shows just inside it.
  if (uOutlineWidth > 0.0) glass = mix(glass, uOutline.rgb, smoothstep(-uOutlineWidth - aa, -uOutlineWidth + aa, dist) * uOutline.a);
  // The light on a bezel's rim (Glisse's, as iOS draws it): a line brightest at the very edge
  // and gone 1.22px in, slightly bowed. A light from the upper left lights the left side and the
  // top, its echo the right side and the bottom; it fades out over the corners between and is a
  // little wider on the two it faces.
  if (uBezelShine > 0.0) {
    float toLight = abs(dir.x + dir.y);
    float along = max(-dist, 0.0) / (1.22 * uCssPx * sqrt(max(1.0, toLight)));
    if (along < 1.0) glass = mix(glass, vec3(1.0), uBezelShine * pow(min(1.0, toLight), 1.5) * (1.0 - pow(along, 1.5)));
  }
  // ...and the line of a blob with its own glass, in its own shade.
  glass = mix(glass, vec3(uBlobLine.w), smoothstep(-uBlobLine.x - aa, -uBlobLine.x + aa, dist) * uBlobLine.y * own);
  vec4 col = mix(outsideCol, vec4(clamp(glass, 0.0, 1.0), 1.0), mask * cover);
  // Front layer (selected labels) sits on the frosted pill and fades as the lens clears.
  vec4 fg = texture(uFront, gl_FragCoord.xy / uSize) * mask * cover * uFrost * step(0.5, uTextured);
  outColor = fg + col * (1.0 - fg.a);
}
`,xa;var zn=Va(()=>{Un={amount:3.55,stack:3,select:0.45,selectReach:1.6,selectSpread:1.2,selectLeave:0.5,reach:1.65,spread:3,hold:0.2,riseSpeed:60,fadeSpeed:5.5,spreadSpeed:5,cover:0.9,coverUntil:0.1,coverFadeSpeed:10,halo:0.35},xt={line:1,band:0.7,depth:0.58,fall:1,soft:1,gain:1.8,dim:0.65,under:0.08,underFull:0.24,reach:0.55,reachMin:24,reachMax:96,near:0.25,mid:0.35,far:0.4,bounce:0.6,tint:1},sa={...Un,reach:0.7,spread:0.7,riseSpeed:24,coverUntil:0.5},va={...Un,stack:3.5,hold:0.5},zo={...sa,stack:va.stack,hold:va.hold},gt={on:!0,strength:0.3,strengthDark:0.16,press:1,size:0.9,sizeMin:36,sizeMax:180,rise:0.24,riseBounce:0.2,fade:0.42},Jt={press:{omega:16,zeta:0.6},hoverX:{omega:17,zeta:0.42},hoverY:{omega:12,zeta:0.34},dropletOut:{omega:5,zeta:0.72},dropletIn:{omega:13,zeta:0.7},budBody:{omega:9,zeta:0.6},budOut:{omega:10.8,zeta:0.75},budIn:{omega:31.46,zeta:1},slide:{omega:14,zeta:0.75},drag:{omega:40,zeta:0.999}},Lt={on:!0,smallUntil:72,smallReach:4,smallReachPerPx:0.15,reach:3,reachPerPx:0.04,reachMax:10,resistance:0.55,follow:0.18,followPerPx:0.0005,release:0.5,releaseBounce:0.42,stretch:0.5,stretchPerSpeed:0.00007,stretchPerDrift:0.00005,smallStretchMax:0.2,stretchMax:0.12,driftIn:12,driftOut:10},Sn={on:!0,reach:1.2,reachMin:2,reachMax:6,light:0.07,lightFade:1};yn={wait:0.117,lead:0.05,stagger:0.02,from:0.5,seed:0.35,grown:0.55,grownStep:0.05,overshoot:0.06,softness:0.26},Pn=new WeakSet,ia={stretch:{open:2.12,close:1.12},morph:{open:3.4,close:2.08},menu:{open:0.4,close:0.27}};_o={weight:6,openSpeed:11,openDamping:1,closeSpeed:26,detachAt:0.1,snapSpeed:5.6,neckSoftness:50,neckPull:11,kick:6,recoilSpeed:4,recoilDamping:1,triggerJolt:0,panelJolt:0,triggerSag:6,itemsAt:0.85,itemsGap:0.06,itemsFade:0.22,smallNeckSoftness:14,smallEdgeFade:1,smallEdgeReach:0.5,smallNeck:0.6,smallNeckWide:1.2},De={openSpeed:30,openDamping:1,crossSpeed:16,crossDamping:0.58,pinch:0,calmSpeed:12,closePace:1.7,labelOut:0.02,contentFade:0.75,labelBlur:0,contentBlur:5.5,zoom:1,gooey:0,softness:40,seed:1,cornersFrom:0.3,weight:8,kick:8,swingSpeed:17.5,swingDamping:0.6,throw:80,openDelay:0.1,drop:60,dropDelay:0.2,dropSpeed:9,dropDamping:1,closeDelay:0,closeSoft:1,closeSpeed:14,closeFade:0.12,closeGlowReach:1,closeKick:1,frostFrom:0,frostTo:0.05},Ut={open:0.94,openBounce:0.18,close:0.56,closeBounce:0.1,lead:1.6,follow:1.4,round:0.34,roundFrom:0.35,roundUntil:0.8,labelFrom:0.02,labelTo:0.3,labelBlur:3,contentFrom:0.4,contentTo:0.9,closeFade:0.12,contentBlur:6,frostFrom:0,frostTo:0.3};No=["uDrops[0]","uDrops[1]","uDrops[2]","uDrops[3]"]});function lr(t){let e=t.replace("#",""),n=parseInt(e.length===3?e.replace(/./g,"$&$&"):e.slice(0,6),16);return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]}var ir;var ur=Va(()=>{ir={light:{surface:"#dedfe2",track:"#c6c5c9",accent:"#3291FF",accentDeep:"#02458f",frostCenter:"#f9fafc",frostEdge:"#e2e4e9",text:"#1d1d1f",textMuted:"#6e6e75",well:"rgba(0, 0, 0, 0.055)"},dark:{surface:"#17181c",track:"#34353b",accent:"#3291FF",accentDeep:"#02458f",frostCenter:"#2a2c31",frostEdge:"#1c1d21",text:"#f5f5f7",textMuted:"#8d8d95",well:"rgba(255, 255, 255, 0.06)"}}});function oi(){return{size:[1,1],unit:1,devicePx:1,blurShift:0,center:[0,0],half:[1,1],radius:1,bevel:1,refract:0,mag:0,disp:0,blurC:0.35,blurE:2.2,frost:0,rim:0.55,caustic:0.08,inner:0.1,topRefl:0.3,shOp:0.12,shSoft:34,shOff:22,stretch:[1,1],shift:[0,0],frostCenter:[0.98,0.98,0.99],frostEdge:[0.89,0.89,0.91],surface:[0.87,0.87,0.89],lensOn:1,lightDir:[0,-1],lightMix:0,light:[0,0,1,0],fgHide:0}}function dr(){let t=document.createElement("canvas");return t.width=2,t.height=2,t}function hr(t){let e=t.closest("[data-theme]")?.getAttribute("data-theme");if(e)return e==="dark"?"dark":"light";return document.documentElement.classList.contains("dark")?"dark":"light"}function io(t,e){let[n,l,a]=lr(e);t[0]=n,t[1]=l,t[2]=a}async function li(){let t=document.createElement("canvas"),e=t.getContext("webgl2",{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1});if(!e)throw Error("WebGL2 is not available");let n=e,l=0,a=0,o,d=new Float32Array(0),r=!1;function f(){let p=(q,j)=>{let O=n.createShader(q);return n.shaderSource(O,j),n.compileShader(O),O},C=p(n.VERTEX_SHADER,si),v=p(n.FRAGMENT_SHADER,ii),B=n.createProgram();if(n.attachShader(B,C),n.attachShader(B,v),n.bindAttribLocation(B,0,"aPos"),n.bindAttribLocation(B,1,"aUv"),n.linkProgram(B),!n.getProgramParameter(B,n.LINK_STATUS)){if(n.isContextLost())return!1;for(let q of[C,v])if(!n.getShaderParameter(q,n.COMPILE_STATUS))console.warn("[liquid-glass] control shader failed to compile",n.getShaderInfoLog(q));throw Error("The glass shader did not link")}n.useProgram(B),n.bindBuffer(n.ARRAY_BUFFER,n.createBuffer()),n.bufferData(n.ARRAY_BUFFER,ri,n.STATIC_DRAW),n.enableVertexAttribArray(0),n.vertexAttribPointer(0,2,n.FLOAT,!1,16,0),n.enableVertexAttribArray(1),n.vertexAttribPointer(1,2,n.FLOAT,!1,16,8);let G=n.getUniformBlockIndex(B,"Lens");n.uniformBlockBinding(B,G,0);let X=n.getActiveUniforms(B,n.getUniformIndices(B,[...cr]),n.UNIFORM_OFFSET);return o=Object.fromEntries(cr.map((q,j)=>[q,X[j]/4])),d=new Float32Array(n.getActiveUniformBlockParameter(B,G,n.UNIFORM_BLOCK_DATA_SIZE)/4),n.bindBufferBase(n.UNIFORM_BUFFER,0,n.createBuffer()),n.bufferData(n.UNIFORM_BUFFER,d.byteLength,n.DYNAMIC_DRAW),n.uniform1i(n.getUniformLocation(B,"uBack"),0),n.uniform1i(n.getUniformLocation(B,"uFront"),1),n.disable(n.BLEND),n.disable(n.DEPTH_TEST),n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,!0),n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),n.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,n.NONE),!0}r=f();function u(p,C,v,B){if(n.activeTexture(n.TEXTURE0+C),!p)p=n.createTexture(),n.bindTexture(n.TEXTURE_2D,p),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_WRAP_S,n.CLAMP_TO_EDGE),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_WRAP_T,n.CLAMP_TO_EDGE),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_MAG_FILTER,n.LINEAR),n.texParameteri(n.TEXTURE_2D,n.TEXTURE_MIN_FILTER,B?n.LINEAR_MIPMAP_LINEAR:n.LINEAR);else n.bindTexture(n.TEXTURE_2D,p);if(n.texImage2D(n.TEXTURE_2D,0,n.RGBA8,n.RGBA,n.UNSIGNED_BYTE,v),B)n.generateMipmap(n.TEXTURE_2D);return p}let c=new Set,w=window.matchMedia("(prefers-reduced-motion: reduce)"),T=0,F=()=>{if(!T)T=requestAnimationFrame(Pe)};t.addEventListener("webglcontextlost",(p)=>{p.preventDefault(),r=!1}),t.addEventListener("webglcontextrestored",()=>{for(let p of c)p.bgTex=p.fgTex=null,p.dirty=!0;l=t.width,a=t.height,r=f(),F()});let k=new IntersectionObserver((p)=>{for(let C of p)for(let v of c)if(v.canvas===C.target){if(v.visible=C.isIntersecting,v.visible)v.dirty=!0}F()}),V=()=>{c.forEach((p)=>p.dirty=!0),F()};new MutationObserver(V).observe(document.documentElement,{attributes:!0,attributeFilter:["data-theme"],subtree:!0}),new MutationObserver(V).observe(document.documentElement,{attributes:!0,attributeFilter:["class"]});function P(p,C){let v=Math.min(window.devicePixelRatio||1,2),B=Math.max(2,Math.round(C.width*v)),G=Math.max(2,Math.round(C.height*v));if(B===p.devW&&G===p.devH&&v===p.dpr)return;p.devW=B,p.devH=G,p.dpr=v,p.canvas.width=B,p.canvas.height=G;for(let X of[p.bgCanvas,p.fgCanvas])X.width=B,X.height=G}let _={x:0,y:0,active:!1,moved:!1,mix:0};window.addEventListener("pointermove",(p)=>{_.x=p.clientX,_.y=p.clientY,_.active=!0,_.moved=!0,F()},{passive:!0}),window.addEventListener("scroll",()=>{_.moved=!0,F()},{passive:!0,capture:!0}),document.documentElement.addEventListener("pointerleave",()=>{_.active=!1,_.moved=!0,F()});for(let p of["pointerdown","pointerup","pointercancel","pointerout"])window.addEventListener(p,F,{passive:!0,capture:!0});let x={x:0,y:0,over:null,id:-1};window.addEventListener("pointermove",(p)=>{if(!gt.on||p.pointerId!==x.id)return;x.x=p.clientX,x.y=p.clientY,x.over=p.target},{passive:!0,capture:!0}),window.addEventListener("pointerdown",(p)=>{if(!gt.on||p.button!==0||Pn.has(p))return;x.x=p.clientX,x.y=p.clientY,x.over=p.target,x.id=p.pointerId},{passive:!0,capture:!0});let y=(p)=>{if(p.pointerId!==x.id)return;x.id=-1;for(let C of c)C.light.press=!1};window.addEventListener("pointerup",y,{passive:!0,capture:!0}),window.addEventListener("pointercancel",y,{passive:!0,capture:!0});let D=(p)=>{if(p.key!==" "&&p.key!=="Enter")return;let C=p.type==="keydown";if(C&&(!gt.on||p.repeat))return;let v=document.activeElement;for(let B of c){let G=B.canvas.parentElement,X=C&&!!v&&!!G&&(G.contains(v)||v.contains(G));if(X&&!B.light.key&&!B.light.press)B.light.x=B.light.y=0;B.light.key=X}F()};window.addEventListener("keydown",D,!0),window.addEventListener("keyup",D,!0),window.addEventListener("focusout",()=>{for(let p of c)p.light.key=!1;F()},!0);function A(p,C,v,B){let G=p.light,X=p.u.light;if(!gt.on&&G.glow.x===0&&X[3]===0)return{changed:!1,moving:!1};if(gt.on&&p.lensHx>0&&x.id!==-1&&!G.press){let Re=p.canvas.getBoundingClientRect(),L=Re.left+p.lensX*C.unit,Ae=Re.top+p.lensY*C.unit,Fe=p.canvas.parentElement;if(Math.abs(x.x-L)<=p.lensHx*C.unit&&Math.abs(x.y-Ae)<=p.lensHy*C.unit&&!!Fe&&x.over instanceof Node&&Fe.contains(x.over)&&!Fe.matches(':disabled, [data-disabled], [aria-disabled="true"]'))G.press=!0,G.x=x.x-L,G.y=x.y-Ae}let q=G.press||G.key,j=gt.on&&q?gt.press:0,O=!1;if(B)G.glow.x=j,G.glow.v=0;else O=ot(G.glow,j,q?{omega:2*Math.PI/Math.max(gt.rise,0.01),zeta:Math.min(1,Math.max(0.05,1-gt.riseBounce))}:{omega:2*Math.PI/Math.max(gt.fade,0.01),zeta:1},v);let le=Math.min(1,Math.max(0,G.glow.x)),Ie=hr(p.canvas)==="dark"?gt.strengthDark:gt.strength,He=Math.min(Math.max(gt.sizeMin,gt.sizeMax),Math.max(gt.sizeMin,gt.size*2*Math.max(p.lensHx,p.lensHy)*C.unit)),J=le>0?[G.x/C.unit,G.y/C.unit,He/C.unit,le*Math.min(1,Math.max(0,Ie))]:[0,0,1,0],ge=J[0]!==X[0]||J[1]!==X[1]||J[2]!==X[2]||J[3]!==X[3];if(ge)for(let Re=0;Re<4;Re++)X[Re]=J[Re];return{changed:ge,moving:O}}function Q(p,C){let v=p.canvas.getBoundingClientRect(),B=_.x-(v.left+p.lensX*C.unit),G=_.y-(v.top+p.lensY*C.unit),q=Math.hypot(B,G)>0.5?Math.round(Math.atan2(G,B)*(360/Math.PI)):p.aim,j=C.cursorLight?_.mix:0,O=j===p.u.lightMix&&(j===0||q===p.aim);if(q!==p.aim)p.aim=q,p.u.lightDir[0]=Math.cos(q*Math.PI/360),p.u.lightDir[1]=Math.sin(q*Math.PI/360);return p.u.lightMix=j,!O}function re(p){if(!r||!p.bgTex||!p.fgTex)return;if(l<p.devW||a<p.devH)l=t.width=Math.max(l,p.devW),a=t.height=Math.max(a,p.devH);n.viewport(0,a-p.devH,p.devW,p.devH),n.activeTexture(n.TEXTURE0),n.bindTexture(n.TEXTURE_2D,p.bgTex),n.activeTexture(n.TEXTURE1),n.bindTexture(n.TEXTURE_2D,p.fgTex);let C=p.u;d.set(C.size,o.uSize),d[o.uUnit]=C.unit,d[o.uDevicePx]=C.devicePx,d[o.uBlurShift]=C.blurShift,d.set(C.center,o.uCenter),d.set(C.half,o.uHalf),d[o.uRadius]=C.radius,d[o.uBevel]=C.bevel,d[o.uRefract]=C.refract,d[o.uMag]=C.mag,d[o.uDisp]=C.disp,d[o.uBlurC]=C.blurC,d[o.uBlurE]=C.blurE,d[o.uFrost]=C.frost,d[o.uRim]=C.rim,d[o.uCaustic]=C.caustic,d[o.uInner]=C.inner,d[o.uTopRefl]=C.topRefl,d[o.uShOp]=C.shOp,d[o.uShSoft]=C.shSoft,d[o.uShOff]=C.shOff,d.set(C.stretch,o.uStretch),d.set(C.shift,o.uShift),d.set(C.frostCenter,o.uFrostCenter),d.set(C.frostEdge,o.uFrostEdge),d.set(C.surface,o.uSurface),d[o.uLensOn]=C.lensOn,d.set(C.lightDir,o.uLightDir),d[o.uLightMix]=C.lightMix,d.set(C.light,o.uLight),d[o.uFgHide]=C.fgHide,n.bufferSubData(n.UNIFORM_BUFFER,0,d),n.drawArrays(n.TRIANGLES,0,6),p.ctx.clearRect(0,0,p.devW,p.devH),p.ctx.drawImage(t,0,0,p.devW,p.devH,0,0,p.devW,p.devH)}function ie(p,C){let v=performance.now(),B=p.spec();P(p,B);let G=hr(p.canvas),X=ir[G],q=p.bgCanvas.getContext("2d"),j=p.fgCanvas.getContext("2d");for(let Ie of[q,j])Ie.setTransform(1,0,0,1,0,0),Ie.clearRect(0,0,p.devW,p.devH),Ie.setTransform(p.dpr,0,0,p.dpr,0,0);let O=B.draw(q,j,X,G);if(r)p.bgTex=u(p.bgTex,0,p.bgCanvas,!0),p.fgTex=u(p.fgTex,1,p.fgCanvas,!1);let le=p.u;if(le.size[0]=p.devW,le.size[1]=p.devH,le.unit=B.unit*p.dpr,le.devicePx=1/(B.unit*p.dpr),le.blurShift=Math.log2(Math.max(B.unit*p.dpr/ai,0.001)),le.center[0]=O.x,le.center[1]=O.y,le.half[0]=Math.max(O.hx,0.5),le.half[1]=Math.max(O.hy,0.5),le.radius=Math.max(0,Math.min(O.radius,Math.min(O.hx,O.hy)-0.5)),le.bevel=Math.max(O.bevel,1),le.refract=O.refract,le.mag=O.mag,le.disp=O.disp,le.blurC=O.blurCenter,le.blurE=O.blurEdge,le.frost=O.frost,le.rim=O.rim,le.caustic=O.caustic,le.inner=O.inner,le.topRefl=O.topRefl,le.shOp=O.shadowOpacity,le.shSoft=O.shadowSoftness,le.shOff=O.shadowOffset,le.stretch[0]=O.stretchX,le.stretch[1]=O.stretchY,le.shift[0]=O.shiftX,le.shift[1]=0,io(le.frostCenter,O.frostCenter??X.frostCenter),io(le.frostEdge,O.frostEdge??X.frostEdge),C||!p.surface)p.surface=getComputedStyle(p.canvas).getPropertyValue("--glass-surface").trim()||X.surface;io(le.surface,p.surface.startsWith("#")?p.surface:X.surface),le.lensOn=O.visible===!1?0:1,le.fgHide=B.fgUnderLens??0,p.lensX=O.x,p.lensY=O.y,p.lensHx=O.visible===!1?0:O.hx*O.stretchX,p.lensHy=O.visible===!1?0:O.hy*O.stretchY,Q(p,B),re(p),p.renders++,p.renderMs+=performance.now()-v}let he=0;function Pe(p){T=0;let C=he?Math.min((p-he)/1000,0.03333333333333333):0.016666666666666666;he=p;let v=_.active?1:0,B=_.mix;if(_.mix=w.matches?v:_.mix+(v-_.mix)*Math.min(1,C*6),Math.abs(_.mix-v)<0.002)_.mix=v;let G=_.moved||_.mix!==B;_.moved=!1;let X=_.mix!==v;for(let q of c){let j=q.spec(),O=j.step?.(C,w.matches)??!1;if(O)X=!0;if(!q.visible)continue;let le=A(q,j,C,w.matches);if(le.moving)X=!0;if(O||q.dirty||j.alwaysRender){let Ie=q.dirty;if(q.dirty=!1,ie(q,Ie),j.alwaysRender)X=!0}else if(G&&q.devW>0){let Ie=q.spec();if(Ie.cursorLight&&Q(q,Ie)||le.changed)re(q)}else if(le.changed&&q.devW>0)re(q)}if(X)T=requestAnimationFrame(Pe);else he=0}return F(),{async createView(p,C){let v={canvas:p,ctx:p.getContext("2d",{willReadFrequently:!1}),spec:C,bgCanvas:dr(),fgCanvas:dr(),bgTex:null,fgTex:null,u:oi(),devW:0,devH:0,dpr:0,dirty:!0,visible:!0,surface:"",lensX:0,lensY:0,aim:9999,lensHx:0,lensHy:0,light:{glow:{x:0,v:0},x:0,y:0,press:!1,key:!1},renders:0,renderMs:0};return c.add(v),k.observe(p),P(v,C()),F(),{invalidate:()=>{v.dirty=!0,F()},stats:()=>({renders:v.renders,ms:v.renderMs}),dispose:()=>{c.delete(v),k.unobserve(p),n.deleteTexture(v.bgTex),n.deleteTexture(v.fgTex)}}}}}function mr(){return fr??=li(),fr}var ai=2.27,ri,si=`#version 300 es
in vec2 aPos;
in vec2 aUv;
out vec2 vUv;
void main() {
  vUv = aUv;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`,ii=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

layout( std140 ) uniform Lens {
  vec2 uSize;
  float uUnit;
  vec2 uCenter;
  vec2 uStretch;
  vec2 uHalf;
  float uRadius;
  float uBevel;
  float uRefract;
  vec2 uShift;
  float uMag;
  float uDisp;
  float uBlurC;
  float uBlurE;
  float uBlurShift;
  vec3 uSurface;
  float uTopRefl;
  vec3 uFrostCenter;
  vec3 uFrostEdge;
  float uFrost;
  float uInner;
  vec2 uLightDir;
  float uLightMix;
  float uDevicePx;
  float uRim;
  float uCaustic;
  vec4 uLight;
  float uLensOn;
  float uFgHide;
  float uShSoft;
  float uShOff;
  float uShOp;
};
uniform sampler2D uBack;
uniform sampler2D uFront;

in vec2 vUv;
out vec4 outColor;

vec2 px;
vec2 p;
vec2 st;
vec2 stBack;
vec4 baseTexel;
vec4 base;
vec2 local;
vec2 q;
float dist;
vec2 qH;
float h;
vec2 qHx;
vec2 qHy;
vec3 normal;
float depth;
float edge;
vec2 qDx;
vec2 qDy;
vec2 sdfDir;
vec2 refr;
vec2 origin;
vec2 magnified;
vec2 atG;
vec2 uvG;
float disp;
vec2 atR;
vec2 uvR;
vec2 stR;
float lod;
vec4 texelR;
vec2 uvGreen;
vec2 stG;
vec4 texelG;
vec2 atB;
vec2 uvB;
vec2 stB;
vec4 texelB;
vec3 glass;
float nx;
float up;
float left;
float right;
float down;
float lightCos;
float facing;
vec3 rimCol;
float away;
float lean;
float rimW;
float aa;
float mask;
vec2 stFg;
vec2 stFront;
vec4 fgTexel;
vec4 fg;
vec2 qNear;
vec2 qFar;
float keep;
vec4 col;

void main() {
  px = ( vec2( vUv.x, ( 1.0 - vUv.y ) ) * uSize );
  p = ( px / vec2( uUnit ) );
  st = vec2( vUv.x, vUv.y );
  stBack = st;
  baseTexel = texture( uBack, stBack );
  base = baseTexel;

  // The lens: this pixel from its centre, and how far outside its edge (negative inside)
  local = ( ( p - uCenter ) / uStretch );
  q = ( ( abs( local ) - uHalf ) + vec2( uRadius ) );
  dist = ( ( length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) ) - uRadius );

  // Surface normal from the bevel height field (0 at the rim, 1 across the flat middle)
  qH = ( ( abs( local ) - uHalf ) + vec2( uRadius ) );
  h = sqrt( ( 1.0 - pow( ( 1.0 - pow( clamp( ( ( - ( ( length( max( qH, 0.0 ) ) + min( max( qH.x, qH.y ), 0.0 ) ) - uRadius ) ) / uBevel ), 0.0, 1.0 ), 0.7142857142857143 ) ), 2.0 ) ) );
  qHx = ( ( abs( ( local + vec2( 1.25, 0.0 ) ) ) - uHalf ) + vec2( uRadius ) );
  qHy = ( ( abs( ( local + vec2( 0.0, 1.25 ) ) ) - uHalf ) + vec2( uRadius ) );
  normal = normalize( vec3( ( - ( ( vec2( ( sqrt( ( 1.0 - pow( ( 1.0 - pow( clamp( ( ( - ( ( length( max( qHx, 0.0 ) ) + min( max( qHx.x, qHx.y ), 0.0 ) ) - uRadius ) ) / uBevel ), 0.0, 1.0 ), 0.7142857142857143 ) ), 2.0 ) ) ) - h ), ( sqrt( ( 1.0 - pow( ( 1.0 - pow( clamp( ( ( - ( ( length( max( qHy, 0.0 ) ) + min( max( qHy.x, qHy.y ), 0.0 ) ) - uRadius ) ) / uBevel ), 0.0, 1.0 ), 0.7142857142857143 ) ), 2.0 ) ) ) - h ) ) / vec2( 1.25 ) ) * vec2( 42.0 ) ) ), 1.0 ) );
  depth = clamp( ( 1.0 - h ), 0.0, 1.0 );
  edge = smoothstep( ( uBevel * 0.35 ), 0.0, ( - dist ) );
  qDx = ( ( abs( ( local + vec2( 1.25, 0.0 ) ) ) - uHalf ) + vec2( uRadius ) );
  qDy = ( ( abs( ( local + vec2( 0.0, 1.25 ) ) ) - uHalf ) + vec2( uRadius ) );
  sdfDir = normalize( vec2( ( ( ( length( max( qDx, 0.0 ) ) + min( max( qDx.x, qDx.y ), 0.0 ) ) - uRadius ) - dist ), ( ( ( length( max( qDy, 0.0 ) ) + min( max( qDy.x, qDy.y ), 0.0 ) ) - uRadius ) - dist ) ) );

  // Refraction with chromatic dispersion; the layers are read where nothing was drawn as the
  // surface the control sits on
  refr = ( - ( ( sdfDir * vec2( uRefract ) ) * vec2( pow( edge, 1.6 ) ) ) );
  origin = ( uCenter + uShift );
  magnified = ( local * vec2( ( 1.0 / ( ( uMag * h ) + 1.0 ) ) ) );
  atG = ( ( ( origin + magnified ) + refr ) * vec2( uUnit ) );
  uvG = clamp( vec2( ( atG.x / uSize.x ), ( 1.0 - ( atG.y / uSize.y ) ) ), vec2( 0.0005, 0.0005 ), vec2( 0.9995, 0.9995 ) );
  disp = ( uDisp * 0.35 );
  atR = ( ( ( origin + magnified ) + ( refr * vec2( ( disp + 1.0 ) ) ) ) * vec2( uUnit ) );
  uvR = clamp( vec2( ( atR.x / uSize.x ), ( 1.0 - ( atR.y / uSize.y ) ) ), vec2( 0.0005, 0.0005 ), vec2( 0.9995, 0.9995 ) );
  stR = uvR;
  lod = max( ( mix( uBlurC, uBlurE, pow( edge, 1.3 ) ) + uBlurShift ), 0.0 );
  texelR = textureLod( uBack, stR, lod );
  uvGreen = uvG;
  stG = uvGreen;
  texelG = textureLod( uBack, stG, lod );
  atB = ( ( ( origin + magnified ) + ( refr * vec2( ( 1.0 - disp ) ) ) ) * vec2( uUnit ) );
  uvB = clamp( vec2( ( atB.x / uSize.x ), ( 1.0 - ( atB.y / uSize.y ) ) ), vec2( 0.0005, 0.0005 ), vec2( 0.9995, 0.9995 ) );
  stB = uvB;
  texelB = textureLod( uBack, stB, lod );
  glass = vec3( ( texelR.xyz + ( vec3( ( 1.0 - texelR.w ) ) * uSurface ) ).x, ( texelG.xyz + ( vec3( ( 1.0 - texelG.w ) ) * uSurface ) ).y, ( texelB.xyz + ( vec3( ( 1.0 - texelB.w ) ) * uSurface ) ).z );

  // Top reflection
  nx = ( local.x / uHalf.x );
  glass = ( glass * pow( clamp( ( vec3( 1.0 ) - ( vec3( 1.0, 1.0, 0.72 ) * vec3( ( ( ( ( smoothstep( 0.75, -0.05, ( local.y / uHalf.y ) ) * ( ( nx * -0.12 ) + 1.0 ) ) * uTopRefl ) * 0.6 ) + 0.02 ) ) ) ), vec3( 0.0 ), vec3( 1.0 ) ), vec3( 0.45454545454545453 ) ) );

  // Frosted resting state
  glass = mix( glass, mix( uFrostCenter, uFrostEdge, pow( depth, 1.6 ) ), uFrost );

  // Inner shading
  up = clamp( ( - sdfDir.y ), 0.0, 1.0 );
  left = clamp( ( - sdfDir.x ), 0.0, 1.0 );
  right = clamp( sdfDir.x, 0.0, 1.0 );
  down = clamp( sdfDir.y, 0.0, 1.0 );
  glass = ( glass * vec3( pow( clamp( ( 1.0 - ( ( ( smoothstep( ( uBevel * -0.19 ), ( uBevel * -0.024 ), dist ) * ( ( ( up + ( left * 0.6 ) ) + ( right * 0.3 ) ) + ( down * 0.15 ) ) ) * uInner ) * 2.2 ) ), 0.0, 1.0 ), 0.45454545454545453 ) ) );
  glass = ( glass * vec3( pow( clamp( ( 1.0 - ( ( ( smoothstep( ( uBevel * -0.73 ), ( uBevel * -0.13 ), dist ) * left ) * uInner ) * 2.0 ) ), 0.0, 1.0 ), 0.45454545454545453 ) ) );
  glass = ( glass * vec3( pow( clamp( ( 1.0 - ( ( ( exp( ( - pow( ( ( dist + ( uBevel * 0.45 ) ) / ( uBevel * 0.26 ) ), 2.0 ) ) ) * ( ( ( ( right * 0.9 ) + ( up * 0.5 ) ) + ( left * 0.4 ) ) + ( down * 0.3 ) ) ) * uInner ) * 1.5 ) ), 0.0, 1.0 ), 0.45454545454545453 ) ) );

  // Rim light + fresnel. With a pointer on the page the rim faces the cursor instead: a bright
  // lit side and a faint cool bounce on the far side, so the highlight drifts a little as the
  // cursor moves. Only lean the fixed studio lighting toward the cursor (0.4): a full swing
  // reads as fake.
  lightCos = dot( sdfDir, uLightDir );
  facing = clamp( lightCos, 0.0, 1.0 );
  rimCol = mix( vec3( 1.0, 1.0, 1.0 ), mix( vec3( 0.82, 0.9, 1.08 ), vec3( 1.2, 0.95, 0.78 ), smoothstep( 0.1, -0.5, nx ) ), ( down * 0.6 ) );
  away = clamp( ( - lightCos ), 0.0, 1.0 );
  lean = ( uLightMix * 0.4 );
  rimCol = mix( rimCol, vec3( 0.12, 0.6, 1.2 ), ( mix( left, away, lean ) * 0.85 ) );
  rimW = max( ( uDevicePx * 1.1 ), 1.0 );
  glass = ( glass + ( rimCol * vec3( ( ( ( smoothstep( ( rimW * 1.6 ), 0.0, abs( ( dist + ( rimW * 1.8 ) ) ) ) * mix( ( ( ( ( pow( right, 2.0 ) * exp( ( - pow( ( local.y / 30.0 ), 2.0 ) ) ) ) * 0.9 ) + ( pow( down, 2.0 ) * 0.2 ) ) + ( pow( left, 2.0 ) * 0.55 ) ), ( ( pow( facing, 2.0 ) * 0.9 ) + ( pow( away, 2.0 ) * 0.55 ) ), lean ) ) * uRim ) + ( ( pow( clamp( ( 1.0 - normal.z ), 0.0, 1.0 ), 6.0 ) * mix( right, facing, lean ) ) * 0.02 ) ) ) ) );

  // Caustic
  glass = ( glass + ( vec3( 1.0, 0.92, 0.86 ) * vec3( ( ( smoothstep( 0.72, 0.98, depth ) * down ) * uCaustic ) ) ) );

  // Pointer light (LIGHT in engine.ts): white laid over the glass, strongest under the
  // pointer and falling off evenly to nothing at its radius.
  glass = mix( glass, vec3( 1.0, 1.0, 1.0 ), ( uLight.w * max( ( 1.0 - ( length( ( ( p - uCenter ) - uLight.xy ) ) / max( uLight.z, 0.001 ) ) ), 0.0 ) ) );

  // The edge of the lens, one pixel soft
  aa = max( fwidth( dist ), 0.0001 );
  mask = ( smoothstep( aa, ( - aa ), dist ) * uLensOn );

  // Foreground layer on top (optionally hidden inside the clear lens)
  stFg = vec2( vUv.x, vUv.y );
  stFront = stFg;
  fgTexel = texture( uFront, stFront );
  fg = ( fgTexel * vec4( ( 1.0 - ( ( mask * ( 1.0 - uFrost ) ) * uFgHide ) ) ) );

  // Glass drop shadow (tight + ambient), kept close to the glass and faded at the canvas border
  qNear = ( ( abs( ( local - vec2( 0.0, uShOff ) ) ) - uHalf ) + vec2( uRadius ) );
  qFar = ( ( abs( ( local - vec2( 0.0, ( uShOff * 1.6 ) ) ) ) - uHalf ) + vec2( uRadius ) );
  keep = pow( clamp( ( 1.0 - ( ( clamp( ( ( ( ( ( 1.0 - smoothstep( -6.0, uShSoft, ( ( length( max( qNear, 0.0 ) ) + min( max( qNear.x, qNear.y ), 0.0 ) ) - uRadius ) ) ) * uShOp ) + ( ( 1.0 - smoothstep( -10.0, ( uShSoft * 1.5 ), ( ( length( max( qFar, 0.0 ) ) + min( max( qFar.x, qFar.y ), 0.0 ) ) - uRadius ) ) ) * uShOp ) ) * ( ( smoothstep( -0.1, 0.9, ( local.y / uHalf.y ) ) * 0.92 ) + 0.08 ) ) * smoothstep( -4.0, 14.0, dist ) ), 0.0, 0.85 ) * smoothstep( 0.0, 14.0, min( min( px.x, px.y ), min( ( uSize.x - px.x ), ( uSize.y - px.y ) ) ) ) ) * uLensOn ) ), 0.0, 1.0 ), 0.45454545454545453 );

  // Outside the lens the backdrop under its shadow, inside it the glass, and the foreground over both
  col = ( fg + ( mix( vec4( ( base.xyz * vec3( keep ) ), ( base.w + ( ( 1.0 - base.w ) * ( 1.0 - keep ) ) ) ), vec4( clamp( glass, vec3( 0.0 ), vec3( 1.0 ) ), 1.0 ), mask ) * vec4( ( 1.0 - fg.w ) ) ) );
  outColor = max( vec4( col.xyz, col.w ), 0.0 );
}
`,cr,fr=null;var pr=Va(()=>{zn();ur();ri=new Float32Array([-1,1,0,1,-1,-1,0,0,1,1,1,1,-1,-1,0,0,1,-1,1,0,1,1,1,1]),cr=["uSize","uUnit","uCenter","uStretch","uHalf","uRadius","uBevel","uRefract","uShift","uMag","uDisp","uBlurC","uBlurE","uBlurShift","uSurface","uTopRefl","uFrostCenter","uFrostEdge","uFrost","uInner","uLightDir","uLightMix","uDevicePx","uRim","uCaustic","uLight","uLensOn","uFgHide","uShSoft","uShOff","uShOp"]});import{createElement as xn,useState as Dl,useEffect as Ol}from"react";import{createRoot as Es}from"react-dom/client";import{createPortal as Nl}from"react-dom";import{isValidElement as Yl,useEffect as Ma,useLayoutEffect as Kl,useRef as Fn,useState as jl,useSyncExternalStore as Jl}from"react";var oa=(t)=>!!t&&t!=="transparent"&&!/rgba\(.*,\s*0\)$/.test(t)&&!/\/\s*0\)$/.test(t);function Nn(t,e){let n=[],l=0,a=0;for(let o=0;o<t.length;o++){let d=t[o];if(d==="(")l++;else if(d===")")l--;else if(d===e&&l===0)n.push(t.slice(a,o)),a=o+1}return n.push(t.slice(a)),n.map((o)=>o.trim()).filter(Boolean)}var ra=(t,e)=>t.endsWith("%")?e*parseFloat(t)/100:parseFloat(t)||0;function Yn(t,e){if(!t)return e/2;let n=/^calc\(([-\d.]+)% ([+-]) ([\d.]+)px\)$/.exec(t);if(n)return e*Number(n[1])/100+(n[2]==="-"?-1:1)*Number(n[3]);if(/^-?[\d.]/.test(t))return ra(t,e);return t==="left"||t==="top"?0:t==="right"||t==="bottom"?e:e/2}function ja(t,e,n){let[l,a,o,d]=Nn(t," ");if(d)return[l==="right"?e-Yn(a,e):Yn(a,e),o==="bottom"?n-Yn(d,n):Yn(d,n)];if(l==="top"||l==="bottom"||a==="left"||a==="right")[l,a]=[a,l];return[Yn(l,e),Yn(a,n)]}var ko=new WeakMap;function Kn(t,e=""){let n=ko.get(t);if(n&&n.key===e)return n.ok;let l=!1;try{let a=document.createElement("canvas");a.width=a.height=1;let o=a.getContext("2d",{willReadFrequently:!0});if(o)o.drawImage(t,0,0,1,1),o.getImageData(0,0,1,1),l=!0}catch{}return ko.set(t,{key:e,ok:l}),l}var Ya=new WeakMap;function Ja(t,e){if(t.complete)return t.naturalWidth>0;if(!e)return!1;let n=Ya.get(t);if(!n){let l=n=new Set;Ya.set(t,l),t.addEventListener("load",()=>{Ya.delete(t),l.forEach((a)=>a())},{once:!0})}return n.add(e),!1}var Ts=(t)=>{try{let e=new URL(t,location.href);return e.protocol==="data:"||e.protocol==="blob:"||e.origin===location.origin}catch{return!1}},ga=new Map;function Do(t){let e=ga.get(t);if(!e){if(ga.size>200)ga.clear();if(e=new Image,!Ts(t))e.crossOrigin="anonymous";e.decoding="async",e.src=t,ga.set(t,e)}return e}function Co(t,e,n,l,a,o,d){let r=d.objectFit,{w:f,h:u}=a;if(r!=="fill"){let F=Math.min(a.w/n,a.h/l),k=r==="cover"?Math.max(a.w/n,a.h/l):r==="none"?1:r==="scale-down"?Math.min(1,F):F;f=n*k,u=l*k}let[c,w]=ja(d.objectPosition,a.w-f,a.h-u),T=o>0||f>a.w+0.5||u>a.h+0.5;if(T)t.save(),t.beginPath(),t.roundRect(a.x,a.y,a.w,a.h,o),t.clip();if(t.drawImage(e,a.x+c,a.y+w,f,u),T)t.restore()}var Lo=new WeakMap,Po=!1;function Rs(t,e,n,l,a,o){if(Po)return;let d=`${n}|${o}|${Math.round(l.w)}x${Math.round(l.h)}`,r=Lo.get(e);if(!r||r.key!==d){let f=e.cloneNode(!0),u=[e,...e.querySelectorAll("*")],c=[f,...f.querySelectorAll("*")];u.forEach((T,F)=>{let k=getComputedStyle(T),V=c[F];V.removeAttribute("class"),V.style.fill=k.fill,V.style.stroke=k.stroke,V.style.animation="none"}),f.setAttribute("xmlns","http://www.w3.org/2000/svg"),f.setAttribute("width",String(l.w)),f.setAttribute("height",String(l.h)),f.style.color=n;let w=new Image;w.src=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(f))}`,r={key:d,image:w},Lo.set(e,r)}if(!Ja(r.image,a))return;if(Kn(r.image))t.drawImage(r.image,l.x,l.y,l.w,l.h);else Po=!0}function Ao(t,e){let n=[];for(let l of t){let a=Nn(l," "),o=[];while(a.length&&/^-?[\d.]+(%|px)$/.test(a[a.length-1]))o.unshift(a.pop());if(!a.length)continue;let d=a.join(" ").replace(/currentcolor/gi,e);if(!o.length)n.push({color:d,at:null,px:!1});for(let r of o)n.push({color:d,at:parseFloat(r),px:r.endsWith("px")})}return n.length>1?n:null}function ks(t,e){let n=/^url\((['"]?)(.*)\1\)$/.exec(t);if(n)return{kind:"url",src:n[2]};let l=/^(repeating-)?(linear|radial)-gradient\(([\s\S]*)\)$/.exec(t);if(!l)return null;let a=!!l[1],o=Nn(l[3],","),d=o[0]??"",r=d.replace(/\bin\s+[\w-]+(\s+\w+\s+hue)?/i,"").trim(),f=r===""&&d!=="";if(l[2]==="linear"){let k=Math.PI,V="",P=f;if(/^to\s/.test(r)){let x=/top/.test(r)?"t":/bottom/.test(r)?"b":"",y=/left/.test(r)?"l":/right/.test(r)?"r":"";if(x&&y)V=x+y;else k={t:0,r:Math.PI/2,b:Math.PI,l:Math.PI*1.5}[x||y]??Math.PI;P=!0}else if(/^-?[\d.]+(deg|grad|rad|turn)$/.test(r)){let x=parseFloat(r);k=r.endsWith("turn")?x*Math.PI*2:r.endsWith("grad")?x*Math.PI/200:r.endsWith("rad")?x:x*Math.PI/180,P=!0}let _=Ao(P?o.slice(1):o,e);return _&&{kind:"linear",repeating:a,stops:_,angle:k,corner:V}}let u=f||/^(circle|ellipse|closest-|farthest-|at\s|-?[\d.]+(px|%))/.test(r),[c="",w="center"]=u?r.split(/\s*\bat\s+/):[],T=c.match(/-?[\d.]+(px|%)/g)??[],F=Ao(u?o.slice(1):o,e);return F&&{kind:"radial",repeating:a,stops:F,circle:/circle/.test(c)||T.length===1,extent:/(closest|farthest)-(side|corner)/.exec(c)?.[0]??"farthest-corner",size:T,at:w}}var ba=new Map;function Cs(t){let e=t.backgroundImage,n=/currentcolor/i.test(e)?`${e}|${t.color}`:e,l=ba.get(n);if(!l){if(ba.size>300)ba.clear();l=Nn(e,",").map((a)=>ks(a,t.color)),ba.set(n,l)}return l}function Fo(t){let e=/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/.exec(t);if(e)return`rgba(${e[1]}, ${e[2]}, ${e[3]}, 0)`;let n=/^([a-z-]+\([^/)]+?)\s*(\/[^)]*)?\)$/.exec(t);return n?`${n[1]} / 0)`:t}function Bo(t,e,n,l=1){let a=t.map((c)=>c.at===null?null:c.px?c.at/Math.max(e,0.000001):c.at/100);if(a[0]===null)a[0]=0;if(a[a.length-1]===null)a[a.length-1]=1;for(let c=1;c<a.length;c++){if(a[c]===null){let w=c;while(a[w]===null)w++;let T=a[c-1],F=Math.max(a[w],T);for(let k=c;k<w;k++)a[k]=T+(F-T)*(k-c+1)/(w-c+1)}a[c]=Math.max(a[c],a[c-1])}let o=[];t.forEach((c,w)=>{let T=a[w],F=t[w-1],k=t[w+1],V=!oa(c.color),P=V&&!!F&&oa(F.color),_=V&&!!k&&oa(k.color);if(P)o.push([T,Fo(F.color)]);if(_)o.push([T,Fo(k.color)]);if(!P&&!_)o.push([T,c.color])});let d=o[0][0],r=o[o.length-1][0],f=r-d;if(n&&f>0.0001){let c=Math.floor(-d/f),w=Math.ceil((l-d)/f)-c;if(w>200)return null;let T=o;o=[];for(let F=c;F<c+w;F++)for(let[k,V]of T)o.push([k+F*f,V]);d+=c*f,r=d+w*f}let u=Math.max(r-d,0.02/Math.max(e,0.000001));return{from:d,to:d+u,stops:o.map(([c,w])=>[Math.min(1,Math.max(0,(c-d)/u)),w])}}function Ls(t,e,n,l){if(e.kind==="linear"){let k=e.angle;if(e.corner){let Q=Math.atan2(l,n);k={tr:Q,br:Math.PI-Q,bl:Math.PI+Q,tl:-Q}[e.corner]??Q}let V=Math.sin(k),P=Math.cos(k),_=Math.abs(n*V)+Math.abs(l*P),x=Bo(e.stops,_,e.repeating);if(!x)return;let y=(Q)=>n/2+V*_*(Q-0.5),D=(Q)=>l/2-P*_*(Q-0.5),A=t.createLinearGradient(y(x.from),D(x.from),y(x.to),D(x.to));for(let[Q,re]of x.stops)A.addColorStop(Q,re);t.fillStyle=A,t.fillRect(0,0,n,l);return}let[a,o]=ja(e.at,n,l),d=[Math.abs(a),Math.abs(n-a)],r=[Math.abs(o),Math.abs(l-o)],f=e.extent.startsWith("closest")?Math.min:Math.max,u=f(...d),c=f(...r);if(e.size.length)u=ra(e.size[0],n),c=e.size[1]?ra(e.size[1],l):u;else if(e.circle)u=c=e.extent.endsWith("corner")?Math.hypot(u,c):f(u,c);else if(e.extent.endsWith("corner"))u*=Math.SQRT2,c*=Math.SQRT2;if(u<0.01||c<0.01)return;let w=Bo(e.stops,u,e.repeating,Math.hypot(Math.max(...d)/u,Math.max(...r)/c));if(!w)return;let T=Math.max(0,u*w.from),F=t.createRadialGradient(0,0,T,0,0,Math.max(u*w.to,T+0.001));for(let[k,V]of w.stops)F.addColorStop(k,V);t.save(),t.translate(a,o),t.scale(1,c/u),t.fillStyle=F,t.fillRect(-a,-o*u/c,n,l*u/c),t.restore()}function Ps(t,e,n,l,a){let o=Cs(e),d=Nn(e.backgroundSize,","),r=Nn(e.backgroundPosition,","),f=Nn(e.backgroundRepeat,",");for(let u=o.length-1;u>=0;u--){let c=o[u];if(!c)continue;let w=null,{w:T,h:F}=n;if(c.kind==="url"){if(w=Do(c.src),!Ja(w,a)||!Kn(w))continue;T=w.naturalWidth,F=w.naturalHeight}let k=d[u%d.length]??"auto";if(k==="cover"||k==="contain"){let C=(k==="cover"?Math.max:Math.min)(n.w/T,n.h/F);T*=C,F*=C}else{let[C="auto",v="auto"]=Nn(k," "),B=T/F;if(C!=="auto")T=ra(C,n.w);if(v!=="auto")F=ra(v,n.h);if(w&&C!=="auto"&&v==="auto")F=T/B;if(w&&C==="auto"&&v!=="auto")T=F*B}if(!(T>=0.5&&F>=0.5))continue;let[V,P]=ja(r[u%r.length]??"0% 0%",n.w-T,n.h-F),_=f[u%f.length]??"repeat",[x,y=x]=_.split(" "),D=_!=="repeat-y"&&x!=="no-repeat",A=_!=="repeat-x"&&y!=="no-repeat",Q=n.x+V,re=n.y+P,ie=D?Math.floor((l.x-Q)/T):0,he=D?Math.floor((l.x+l.w-Q-0.01)/T):0,Pe=A?Math.floor((l.y-re)/F):0,p=A?Math.floor((l.y+l.h-re-0.01)/F):0;if((he-ie+1)*(p-Pe+1)>400)continue;try{for(let C=Pe;C<=p;C++)for(let v=ie;v<=he;v++){if(t.save(),t.translate(Q+v*T,re+C*F),w)t.drawImage(w,0,0,T,F);else Ls(t,c,T,F);t.restore()}}catch{t.restore()}}}function As(t,e,n,l,a,o,d,r){let f=e.textContent??"",u=f.replace(/\s+/g," ").trim();if(!u)return;r.selectNodeContents(e);let c=[...r.getClientRects()].filter((y)=>y.width>0.5);if(!c.some(d))return;let w=n.textTransform;if(w==="uppercase")u=u.toLocaleUpperCase(o);else if(w==="lowercase")u=u.toLocaleLowerCase(o);else if(w==="capitalize")u=u.replace(/(^|\s)(\S)/g,(y,D,A)=>D+A.toUpperCase());let T=n.direction==="rtl";if(t.font=`${n.fontStyle} ${n.fontWeight} ${n.fontSize} ${n.fontFamily}`,"letterSpacing"in t)t.letterSpacing=n.letterSpacing==="normal"?"0px":n.letterSpacing;t.direction=T?"rtl":"ltr",t.textAlign="left",t.fillStyle=n.color,t.textBaseline="alphabetic";let F=t.measureText("Hgİş"),{fontBoundingBoxAscent:k,fontBoundingBoxDescent:V}=F,P=t.measureText(" ").width,_=u.split(" "),x=0;c.forEach((y,D)=>{let A="";if(D===c.length-1)A=_.slice(x).join(" ");else while(x<_.length){let ie=A?`${A} ${_[x]}`:_[x];if(A&&t.measureText(ie).width>y.width+1)break;A=ie,x++}if(!A||!d(y))return;let Q=D===0&&!T&&/^\s/.test(f)&&y.width-t.measureText(A).width>P*0.5?P:0,re=y.top-a+(y.height-(k+V))/2+k;t.fillText(A,y.left-l+Q,re)})}var Cn;function Fs(t,e,n,l){let a=t.getTransform(),{a:o,d}=a,r=Math.max(0,Math.floor(e.x*o+a.e)),f=Math.max(0,Math.floor(e.y*d+a.f)),u=Math.min(t.canvas.width,Math.ceil((e.x+e.w)*o+a.e))-r,c=Math.min(t.canvas.height,Math.ceil((e.y+e.h)*d+a.f))-f;if(u<1||c<1)return;let w=Math.ceil(l*o*3);Cn??=document.createElement("canvas"),Cn.width=u+2*w,Cn.height=c+2*w;let T=Cn.getContext("2d");if(!T)return;T.imageSmoothingEnabled=!1,T.drawImage(t.canvas,r,f,u,c,w,w,u,c),T.drawImage(Cn,w,w,1,c,0,w,w,c),T.drawImage(Cn,w+u-1,w,1,c,w+u,w,w,c),T.drawImage(Cn,0,w,u+2*w,1,0,0,u+2*w,w),T.drawImage(Cn,0,w+c-1,u+2*w,1,0,w+c,u+2*w,w),t.save(),t.beginPath(),t.roundRect(e.x,e.y,e.w,e.h,n),t.clip(),t.setTransform(1,0,0,1,0,0),t.globalAlpha=1,t.clearRect(r,f,u,c),t.filter=`blur(${l*o}px)`,t.drawImage(Cn,r-w,f-w),t.restore()}function Bs(t,e){let n=t.position!=="static",l=(n||e)&&t.zIndex!=="auto"?parseInt(t.zIndex,10)||0:0;if(l)return[l<0?0:3,l];return[n||t.opacity!=="1"||t.transform!=="none"||t.filter!=="none"||t.isolation==="isolate"||(t.backdropFilter||"none")!=="none"?2:1,0]}function Gs(t,e){if(!t||t==="none")return null;let n=/^path\((?:[a-z-]+\s*,\s*)?["'](.*)["']\)$/s.exec(t);if(n){let V=new Path2D;return V.addPath(new Path2D(n[1]),new DOMMatrix().translate(e.x,e.y)),V}let l=/^inset\((.*)\)$/s.exec(t);if(!l)return null;let[a,o=""]=l[1].split(/\s+round\s+/),d=(V,P)=>V.endsWith("%")?parseFloat(V)/100*P:parseFloat(V)||0,r=a.trim().split(/\s+/),f=d(r[0],e.h),u=d(r[1]??r[0],e.w),c=d(r[2]??r[0],e.h),w=d(r[3]??r[1]??r[0],e.w),T=Math.max(0,e.w-w-u),F=Math.max(0,e.h-f-c),k=new Path2D;return k.roundRect(e.x+w,e.y+f,T,F,Math.min(o?d(o.trim().split(/\s+/)[0],Math.min(T,F)):0,T/2,F/2)),k}var Go=(t)=>t.width<=0||t.height<=0||t.width<=1&&t.height<=1,Ka;function Ds(t){if(Ka?.of===t)return Ka.is;let e;try{e=Intl.getCanonicalLocales(t)[0]}catch{}return Ka={of:t,is:e},e}function Ln(t,e,n){let{origin:l,region:a,pinnedIn:o,skip:d,onStale:r,cacheKey:f=document.documentElement.className,found:u}=n,{left:c,top:w}=l,T=[],F=(x)=>!a||x.right>a.left&&x.left<a.right&&x.bottom>a.top&&x.top<a.bottom,k=Ds(document.documentElement.lang),V=document.createRange(),P=(x,y,D=!1,A=getComputedStyle(x),Q)=>{if(d?.(x))return;if(A.display==="none"||A.visibility==="hidden")return;let re=y*Number(A.opacity);if(re<0.01)return;if(!D&&x!==e&&(A.position==="fixed"||A.position==="sticky")){T.push({element:x,opacity:y}),u?.pinned.push(x);return}let ie=()=>{let C=/flex|grid/.test(A.display),v=[];for(let B of x.childNodes){if(!(B instanceof Element)){v.push({node:B,childStyle:null,layer:1,z:0});continue}let G=getComputedStyle(B),X;if(G.position!=="fixed"&&G.position!=="sticky"&&G.display!=="contents"){if(X=B.getBoundingClientRect(),Go(X)||!F(X))continue}let[q,j]=Bs(G,C);v.push({node:B,childStyle:G,layer:q,z:j,rect:X})}v.sort((B,G)=>B.layer-G.layer||B.z-G.z);for(let{node:B,childStyle:G,rect:X}of v)if(G)P(B,re,!1,G,X);else if(B.nodeType===Node.TEXT_NODE)t.globalAlpha=re,As(t,B,A,c,w,k,F,V)};if(A.display==="contents"){ie();return}let he=Q??x.getBoundingClientRect();if(Go(he)||!F(he))return;if(u){if(D)u.touched=!0;else if(!u.loose){let C=x.style;u.loose=A.animationName!=="none"||A.backgroundImage!=="none"&&A.backgroundAttachment.includes("fixed")||!!C&&!!(C.transform||C.translate||C.rotate||C.scale)}}let Pe={x:he.left-c,y:he.top-w,w:he.width,h:he.height},p=Gs(A.clipPath,Pe);if(p)t.save(),t.clip(p);try{_(x,A,he,Pe,re,ie)}finally{if(p)t.restore()}},_=(x,y,D,A,Q,re)=>{let ie=Math.min(parseFloat(y.borderTopLeftRadius)||0,D.width/2,D.height/2),he=/blur\(([\d.]+)px\)/.exec(y.backdropFilter);if(he)Fs(t,A,ie,Number(he[1]));t.globalAlpha=Q;let Pe=y.backgroundClip!=="text";if(Pe&&oa(y.backgroundColor))t.beginPath(),t.roundRect(A.x,A.y,A.w,A.h,ie),t.fillStyle=y.backgroundColor,t.fill();if(Pe&&y.backgroundImage!=="none"){let v={...A};if(a)v.x=Math.max(A.x,a.left-c),v.y=Math.max(A.y,a.top-w),v.w=Math.min(A.x+A.w,a.right-c)-v.x,v.h=Math.min(A.y+A.h,a.bottom-w)-v.y;let B=y.backgroundAttachment.includes("fixed")?{x:-c,y:-w,w:innerWidth,h:innerHeight}:A;t.save(),t.beginPath(),t.roundRect(A.x,A.y,A.w,A.h,ie),t.clip(),Ps(t,y,B,v,r),t.restore()}let p=parseFloat(y.borderTopWidth)||0;if(p>0&&y.borderTopStyle!=="none"&&oa(y.borderTopColor))t.beginPath(),t.roundRect(A.x+p/2,A.y+p/2,A.w-p,A.h-p,Math.max(0,ie-p/2)),t.lineWidth=p,t.strokeStyle=y.borderTopColor,t.setLineDash(y.borderTopStyle==="dashed"?[4,3]:[]),t.stroke(),t.setLineDash([]);if(x instanceof SVGSVGElement){Rs(t,x,y.color,A,r,f);return}if(x instanceof HTMLCanvasElement){if(x.width&&x.height&&Kn(x))t.drawImage(x,A.x,A.y,A.w,A.h);return}if(x instanceof HTMLImageElement){let v=x.currentSrc||x.src;if(!v)return;let B=x.complete&&x.naturalWidth&&Kn(x,v)?x:Do(v);if(Ja(B,r)&&Kn(B,v))Co(t,B,B.naturalWidth,B.naturalHeight,A,ie,y);return}if(x instanceof HTMLVideoElement){if(x.readyState>=2&&x.videoWidth&&Kn(x,x.currentSrc))Co(t,x,x.videoWidth,x.videoHeight,A,ie,y);return}let C=x!==e&&y.overflow!=="visible"&&x!==document.body&&x!==document.documentElement;if(C)t.save(),t.beginPath(),t.roundRect(A.x,A.y,A.w,A.h,ie),t.clip();if(re(),C)t.restore()};P(e,1);for(let x=0;x<T.length;x++){if(o){let y=T[x].element.getBoundingClientRect();if(!(y.right>o.left&&y.left<o.right&&y.bottom>o.top&&y.top<o.bottom))continue}P(T[x].element,T[x].opacity,!0)}t.globalAlpha=1}function jn(t,e,n,l,a){Ln(t,e,{...a,origin:n,region:{left:n.left-l,top:n.top-l,right:n.left+n.width+l,bottom:n.top+n.height+l}})}zn();import{jsx as no,jsxs as qs,Fragment as $s}from"react/jsx-runtime";var Io=1.08,Ws=1.04,Wo=0.08,Hs=6,Us=0.25,Ho=new WeakMap;var Uo=0.16,Xo=0.15,Sa={x:24,y:20},la={amount:0.5,in:30,out:5,even:4,back:12},Ea={after:120,apart:50},$o=0,qo=0;function ao(t,e){let n=()=>{let l=Math.max($o,qo+Ea.after)-performance.now();if(l>0)return t(window.setTimeout(n,l));$o=performance.now()+Ea.apart,t(0),e()};t(window.setTimeout(n,Ea.after))}var eo=24,to=128,Xs=`
${wa}
/* Layered, so a utility class on the host (absolute, fixed) still wins over relative. */
@layer components{:where([data-glass-host]){position:relative;isolation:isolate}}
/* Unlayered on purpose: once the glass draws, it must beat the host's own fill utilities. */
/* No grey flash on a tap: the glass answers the press itself. */
[data-glass-host],[data-glass-anchor]{-webkit-tap-highlight-color:transparent}
[data-glass-host][data-glass-ready]{background:transparent!important;border-color:transparent!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
@keyframes glass-marquee{to{transform:translateX(-50%)}}
[data-glass-marquee]{animation:glass-marquee var(--glass-marquee-duration,5s) linear infinite}
/* Swapped labels and icons rise from a soft blur; a check draws itself in. */
@keyframes glass-in{from{opacity:0;filter:blur(3px);transform:translateY(4px)}}
[data-glass-in]{animation:glass-in var(--glass-swap-time,.38s) var(--glass-swap-ease,cubic-bezier(.2,.8,.2,1)) both}
/* What a button says changes letter by letter, each letter out of a blur and the dark (GlassSwap). */
@keyframes glass-letter{from{opacity:0;filter:blur(10px) brightness(0)}}
[data-glass-letter]{animation:glass-letter var(--glass-letter-time,.4s) var(--glass-letter-ease,ease-out) both;animation-delay:calc(var(--glass-c,0) * .01s)}
@keyframes glass-draw{from{stroke-dashoffset:25}}
[data-glass-draw]{stroke-dasharray:25;animation:glass-draw .42s cubic-bezier(.65,0,.35,1) .12s both}
@keyframes glass-spin{to{transform:rotate(1turn)}}
[data-glass-spin]{animation:glass-spin .8s linear infinite}
[data-glass-ready] [data-glass-fallback]{visibility:hidden}
/* A hidden fallback stops moving too. Its marquee ran on unseen, on the main thread, and made the browser work out the page's layers again on every frame of anything else on the page. */
[data-glass-ready] [data-glass-fallback] [data-glass-marquee]{animation:none}
/* Reduced motion keeps what is not movement: a swap fades, a spinner breathes instead of turning. */
@keyframes glass-fade{from{opacity:0}}
@keyframes glass-breathe{50%{opacity:.35}}
@media (prefers-reduced-motion:reduce){[data-glass-marquee],[data-glass-draw]{animation:none}[data-glass-in],[data-glass-letter]{animation:glass-fade .15s ease-out both}[data-glass-spin]{animation:glass-breathe 1.6s ease-in-out infinite}}
`;function ua(){return no("style",{href:"liquid-glass",precedence:"default",children:Xs})}function Ta({material:t="clear",droplet:e="none",tint:n=0.6,blur:l=0,backdrop:a,live:o=!1,slack:d=0,except:r,trigger:f,disabled:u=!1,swell:c=!0,pulse:w,pulseHold:T,pull:F=!0,restHeight:k,optics:V}){let P=Fn(null),_=Fn(e);_.current=e;let x=Math.max(0,typeof d==="number"?d:d.x??0),y=Math.max(0,typeof d==="number"?d:d.y??0),D=typeof d==="object"&&!!d.fixedWidth,A=Fn({tint:n,blur:l,optics:V,restHeight:k});A.current={tint:n,blur:l,optics:V,restHeight:k};let Q=Fn(null);Ma(()=>Q.current?.(),[e,n,l,V,k]);let re=Fn(null),ie=Fn(T);ie.current=T;let he=Fn(null),Pe=Fn(e);Ma(()=>{let C=Pe.current;if(Pe.current=e,C!==e&&C!=="none"&&e!=="none")he.current?.()},[e]);let p=Fn(w);return Ma(()=>{if(Object.is(p.current,w))return;p.current=w,re.current?.()},[w]),Ma(()=>{let C=P.current,v=C?.parentElement,B=C?.getContext("2d"),G=u?null:dn();if(!C||!v||!B||!G)return;let X=t==="clear",q=0,j=0,O=!1,le=null,Ie=null,He=[1,1,1],J=[[1,1,1],[1,1,1]],ge=null,Re=1,L=null,Ae=!1,Fe=1,ke=!1,nt=!1,Ne=!1,rt=!1,yt=!1,I={canvas:document.createElement("canvas"),ctx:null,key:"",at:0,stale:!0,fill:"",size:"",lx:0,ly:0,sx:0,sy:0,pinned:[],painted:[],pins:[],rigid:!1,ex:0,ey:0,a:1,d:1,e:0,f:0,box:{left:0,top:0,right:0,bottom:0},read:"",scrolled:!1,timer:0,near:void 0},Tt={x:0,v:0},at={x:0,v:0},Ct={x:0,v:0},qe={x:1,v:0},Le={x:0,v:0},Ke=[],K=[],be=(et,$t,Bt,Gt)=>{let qt=`${$t.toFixed(1)}|${Bt.toFixed(3)}|${Gt.toFixed(3)}`;if(K[et]===qt)return;K[et]=qt;let an=Ke[et].el.style;an.setProperty("--glass-drop-x",`${$t.toFixed(1)}px`),an.setProperty("--glass-drop-size",Bt.toFixed(3)),an.setProperty("--glass-drop-out",Gt.toFixed(3))},ce=0,me=0,We=[],Qe=0,Ue=0,Ze=0,Ve=!1,Oe=()=>{if(Ve=!1,rt)at.v+=Sa.x,Ct.v+=Sa.y;else Ze=Uo},it=0,Pt=0,bt="",en="",At="",Nt=(et)=>{if(bt===et)return;if(bt=et,et)v.style.setProperty("--glass-bend",et);else v.style.removeProperty("--glass-bend")},Xt=()=>1+2*Hs/Math.max(q,1),W={canvas:C,ctx:B,dirty:!0,visible:!1,button:c,pull:F&&c,grow:1,step:(et,$t)=>{if($t){Tt.x=at.x=Ct.x=Tt.v=at.v=Ct.v=0,Le.x=O&&_.current==="apart"?1:0,Le.v=0;for(let ue of We)ue.x=Le.x,ue.v=0;if(Qe=Le.x?0:1,Pt=rt?1:0,Ue=Ze=it=0,Ve=!1,Nt(""),qe.x=1,W.grow=1,Fe!==1)W.dirty=!0;return Fe=1,!1}let Bt=Ue>0;Ue=Math.max(0,Ue-et);let Gt=Ze>0;Ze=Math.max(0,Ze-et);let qt=rt||Bt||Gt?1:0,an=Ne||c&&W.held===!0||Bt,nn=an?Math.min(Io,Xt()):qt?Math.min(Ws,Xt()):1,mn=ot(Tt,an?1:0,Jt.press,et),vn=ot(at,qt,Jt.hoverX,et),S=ot(Ct,qt,Jt.hoverY,et),N=ot(qe,nn,Jt.press,et),z=_.current==="apart"&&W.visible&&!Ne,Y=Ke.length>0,Z=O?ot(Le,z?1:0,Y?z?Jt.budBody:Jt.budIn:z?Jt.dropletOut:Jt.dropletIn,et):!1;me=Y&&z?me+et:0;for(let ue=0;ue<Ke.length;ue++){let je=z&&me>=yn.wait+(ue?yn.lead+(ue-1)*yn.stagger:0);if(ot(We[ue]??={x:0,v:0},je?1:0,je?Jt.budOut:Jt.budIn,et)||z&&!je)Z=!0}if(Qe=H(Qe+(z?-1:1)*et*12),Ve&&(z||Le.x<Xo))Oe();if(it=H(it+((Bt?1:0)-it)*Math.min(1,et*(Bt?la.in:la.out))),!Bt&&it<0.004)it=0;Pt=H(Pt+(qt-Pt)*Math.min(1,et*(qt>Pt?la.even:la.back)));let fe=it*la.amount*2*Wo;Nt(it?`${(1+fe*(at.x-Pt)*j/Math.max(q,1)).toFixed(4)} ${(1+fe*(Ct.x-Pt)).toFixed(4)}`:""),W.grow=qe.x;let ee=1-Fe>0.004;return Fe=ee?Fe+(1-Fe)*Math.min(1,et*14):1,mn||vn||S||N||Z||Bt||Gt||Ve||it>0||ee||X&&o&&W.visible},lens:(et)=>{if(et){q=v.offsetWidth,j=v.offsetHeight;let ve=getComputedStyle(v),lt=(Ce)=>Ce.endsWith("%")?Math.min(q,j)*parseFloat(Ce)/100:parseFloat(Ce)||0,de=lt(ve.borderTopLeftRadius);le=de>=Math.min(q,j)/2-0.5?null:de;let ht=[de,lt(ve.borderTopRightRadius),lt(ve.borderBottomRightRadius),lt(ve.borderBottomLeftRadius)];Ie=le!==null&&ht.some((Ce)=>Math.abs(Ce-de)>0.01)?ht:null;let vt=O,st=_.current==="none"?[]:[...v.children].filter((Ce)=>Ce.hasAttribute("data-glass-drop"));if(O=st.length>0,Ke=st.length>1?st.map((Ce)=>({x:Ce.offsetLeft+v.clientLeft+Ce.offsetWidth/2-q/2,y:Ce.offsetTop+v.clientTop+Ce.offsetHeight/2-j/2,r:Ce.offsetWidth/2,el:Ce})).sort((Ce,_t)=>Ce.x-_t.x).slice(0,4):[],K.length=0,ce=Ke.length?Math.max(0,q/2-(Ke[0].x-Ke[0].r-Math.max(0,Ke[1].x-Ke[1].r-Ke[0].x-Ke[0].r))):0,O!==vt)G.wake();let wt=G.resolveColor(En(v.parentElement));if(He=[wt[0],wt[1],wt[2]],X){let Ce=A.current.optics,_t=0.2126*He[0]+0.7152*He[1]+0.0722*He[2],St=Ce?.tintColor||getComputedStyle(v).getPropertyValue("--glass-tint").trim()||(_t>0.5?"":Ce?.dark?.tintColor??""),_e=St?G.resolveColor(St):null,It=_e?[_e[0],_e[1],_e[2]]:_t>0.5?[1,1,1]:[0,0,0],Je=0.2126*It[0]+0.7152*It[1]+0.0722*It[2]>0.5?"light":"dark";if(v.dataset.glassTone!==Je)v.dataset.glassTone=Je;Ae=Je==="dark",J=[It,It];let kt=Ae?{...Ce,...Ce?.dark}:Ce,Dt=kt?.borderColor&&(kt.borderAlpha??0)>0?G.resolveColor(kt.borderColor):null;ge=Dt?[[Dt[0],Dt[1],Dt[2]],[Dt[0],Dt[1],Dt[2]]]:null,Re=Dt?H((kt?.borderAlpha??0)*Dt[3]):1;let mt=(kt?.outlineAlpha??0)>0?G.resolveColor(kt?.outlineColor||"#000000"):null;L=mt?{color:[mt[0],mt[1],mt[2]],alpha:H((kt?.outlineAlpha??0)*mt[3])}:null,Fe=1,nt=!0}else{let Ce="glassReady"in v.dataset,_t=v.style.transition;if(v.style.transition="none",Ce)delete v.dataset.glassReady;let St=getComputedStyle(v),_e=G.resolveColor(St.backgroundColor),It=St.borderTopStyle==="solid"?parseFloat(St.borderTopWidth)||0:0,Je=G.resolveColor(St.borderTopColor),kt=St.backgroundImage!=="none"||St.borderTopStyle!=="solid"&&St.borderTopStyle!=="none";if(Ce)v.dataset.glassReady="",getComputedStyle(v).backgroundColor;v.style.transition=_t;let Dt=An(He,[_e[0],_e[1],_e[2]],_e[3]),mt=It>0&&Je[3]>0.02?An(Dt,[Je[0],Je[1],Je[2]],Je[3]):null;ke=kt||_e[3]<0.02&&!mt;let Wt=nt?An(J[0],J[1],Fe):Dt,aa=nt&&ge?An(ge[0],ge[1],Fe):mt??Dt,Rn=nt&&(Wt.some((Dn,_n)=>Math.abs(Dn-Dt[_n])>0.004)||!!ge!==!!mt);if(J=[Wt,Dt],ge=mt?[aa,mt]:null,Fe=Rn?0:1,nt=!0,Rn)G.wake()}}if(q<2||j<2)return null;if(ke){if(yt)yt=!1,delete v.dataset.glassReady;return null}let $t=H(Tt.x,-0.12,1.15),Bt=Math.max(0.5,qe.x),Gt=se(1,Math.min(Io,Xt()),$t)/Bt,qt=j*Wo/Bt,an=Ke.length>0,nn=O?H(Le.x,0,an?1.2:1.06):0,mn=an?ce*nn:j*(1+Us)*nn,vn=Math.max(1,A.current.restHeight??j),S=j/2*Gt+qt*Ct.x,N=(q/2-j/2)*Gt+qt*se(at.x-Ct.x,at.x*0.5,ut(0,0.15,nn)),z=an?Math.ceil((Ke[Ke.length-1].x-(q/2-ce))*yn.overshoot)+2:0,Y=Math.max(q/2*Gt+qt*at.x,!an&&nn>0.001?N+S:0),Z=W.pulled?.sx??1,fe=W.pulled?.sy??1,ee=Z===1&&fe===1?0:Math.max(q,j)<=Lt.smallUntil?Lt.smallStretchMax:Lt.stretchMax,ue=c?Math.ceil(Za(j)/4)+3:0,je=A.current.optics,$e=(je?.shadow??1)>0,tt=(c?34:20.4)*Math.max(0.05,je?.shadowSoftness??1)*1.5,Ge=((c?22:11)*Math.max(0,je?.shadowOffset??1)*1.6+tt)/Jn,pt=$e&&(je?.shadowSoftness??1)>1?Math.ceil(vn*tt/Jn)+8:0,Ft=je?.bendMode!=="bezel"?0:je.bendDepth===void 0?Math.min(0.3*Math.min(q,j),36):H(je.bendDepth)*Math.min(q,j)/2,Vt=Ft>0?{depth:Ft,bend:(je?.refraction??2)*0.5*Ft,zoom:je?.zoom,split:0.2*Math.max(0,je?.dispersion??0.6),shine:je?.rimShine}:void 0,i=Vt&&Vt.bend<0?Math.ceil(-Vt.bend)+2:0,s=Math.max(8,Math.ceil(Y*(1+ee)-q/2+2),ue,z,pt,i),g=Math.max(10,Math.ceil(S*(1+ee)-j/2+2),ue,Math.ceil(pt/3),i),b=Math.max(!$e?g:Math.round(vn*Math.max(0.8,Ge+0.08)+4)+(pt?8:0),i),h=g+(x>0||y>0?(eo-(Math.ceil(j)+g+b)%eo)%eo:0),M=x>0&&!D?(to-(Math.ceil(q)+2*s)%to)%to:0,m=`${s+q/2}px ${h+j/2}px`,E=Z===1&&fe===1?"":`${(1/Z).toFixed(6)} ${(1/fe).toFixed(6)}`;if(E!==en||E&&m!==At)C.style.transformOrigin=At=m,C.style.scale=en=E;let R=v.getBoundingClientRect(),te=H(Tt.x),U=vn/Jn,Se=se(Jn*0.42,62,te),ae=le===null?999:le*(S/(j/2)),ne=Ie?Ie.map((ve)=>ve*(S/(j/2))):void 0,{tint:Ye,blur:dt,optics:ye}=A.current,zt=Math.max(H(ye?.light??1,0,3),0.0001),pe=j*0.34*fe*ut(0,0.15,nn)*(1-ut(0.8,1,nn)),Te=Math.hypot(S*fe,mn*Gt*Z/2)-S*fe,ze=!an?void 0:Ke.flatMap((ve,lt)=>{let de=Math.min(We[lt]?.x??0,1+yn.overshoot),ht=se(yn.seed,1,ut(0,Math.min(1,yn.grown+lt*yn.grownStep),de)),vt=se(se(Ke[0].x,ve.x,H(yn.from)),ve.x,de);if(be(lt,vt-ve.x,ht,H(de)),de<=0.001)return[];let st=vn*yn.softness*ut(0,0.15,de)*(1-ut(0.8,1,de));return[{x:vt,y:ve.y,r:ve.r*ht,k:st*(1-0.6*Qe)}]});return{left:-s-v.clientLeft,top:-h-v.clientTop,width:q+2*s+M,height:j+h+b,unit:U,cx:s+q/2,cy:h+j/2,hx:((q/2-mn/2)*Gt+qt*at.x)*Z,hy:S*fe,radius:ae,corners:ne,bodyX:-mn/2*Gt*Z,droplets:ze,droplet:!an&&nn>0.001?{x:N*Z,r:S*fe,k:se(pe,Math.min(pe,4*Te),Qe)}:void 0,bevel:(le===null?Se:Math.min(Se,ae/U*1.2))*Math.max(0.05,ye?.bevel??1),band:le===null||O?void 0:Se*0.35*Math.max(0.05,ye?.bendDepth??1),shadow:0.12*se(0.55,1,te)*Math.max(0,ye?.shadow??1)/zt,shadowSoftness:34*se(0.6,1,te)*Math.max(0.05,ye?.shadowSoftness??1),shadowOffset:22*se(0.5,1,te)*Math.max(0,ye?.shadowOffset??1),shadowFlush:ye?.shadowFlush,strength:zt,tune:ye&&{rim:ye.rim,rimWidth:ye.rimWidth,fresnel:ye.fresnel,inner:ye.inner,reflection:ye.reflection,caustic:ye.caustic,mirror:ye.mirror,bendCurve:ye.bendCurve,bendDepth:ye.bendDepth,saturation:ye.saturation,frostEdge:ye.frostEdge},color:An(J[0],J[1],Fe),border:ge?An(ge[0],ge[1],Fe):void 0,borderAlpha:X?Re:void 0,borderWidth:X?ye?.borderWidth:void 0,outline:X&&L?{...L,width:Math.max(0,ye?.outlineWidth??1)}:void 0,surface:He,edgeClear:0.2,cursorLight:ye?.cursorLight??!0,pointerLight:!0,reflection:!X?void 0:{height:vn,live:o,paint:(ve,lt)=>{let de=v.getBoundingClientRect(),ht={left:de.left+(de.width-q)/2-s,top:de.top+(de.height-j)/2-h,width:q+2*s+M,height:j+h+b};jn(ve,(a?v.closest(a):null)??document.body,ht,lt,{skip:(vt)=>vt===v||vt.hasAttribute("data-glass-skip")||!!r&&vt.matches(r),onStale:we})}},refraction:X?{paint:(ve)=>{ve.translate(s,h);let lt=ya(He),de=lt!==I.fill;I.fill=lt,ve.fillStyle=lt,ve.fillRect(-s,-h,q+2*s+M,j+h+b);let ht=(a?v.closest(a):null)??document.body,vt=v.getBoundingClientRect(),st=vt.left+(vt.width-q)/2,wt=vt.top+(vt.height-j)/2,Ce=ve.canvas,_t=`${Ce.width}:${Ce.height}:${Math.round(st*2)}:${Math.round(wt*2)}:${Math.round(scrollX)}:${Math.round(scrollY)}`,St=performance.now();if(!I.ctx)I.ctx=I.canvas.getContext("2d");let _e={left:st-s,top:wt-h,right:st+q+s,bottom:wt+j+b},It=st-I.lx+scrollX-I.sx,Je=wt-I.ly+scrollY-I.sy,kt=I.pinned.filter((tn)=>{let Yt=tn.getBoundingClientRect();return Yt.width>0&&Yt.height>0&&Yt.right>_e.left&&Yt.left<_e.right&&Yt.bottom>_e.top&&Yt.top<_e.bottom}),Dt=scrollX===I.sx&&scrollY===I.sy?kt.every((tn)=>I.painted.includes(tn)):I.rigid&&!kt.length&&!I.pins.some((tn)=>tn.right>It-s&&tn.left<It+q+s&&tn.bottom>Je-h&&tn.top<Je+j+b),mt=!o&&Dt&&I.size===`${Ce.width}:${Ce.height}`&&Math.abs(It)<0.05&&Math.abs(Je)<0.05,Wt=ve.getTransform(),aa=_t!==I.key,Rn=!o&&I.ex+I.ey>0&&Dt&&Wt.a===I.a&&Wt.d===I.d&&It-s>I.box.left-0.05&&Je-h>I.box.top-0.05&&It+q+s<I.box.right+0.05&&Je+j+b<I.box.bottom+0.05,Dn=I.scrolled;if(I.scrolled=!1,I.near!==W.near)I.near=W.near,I.stale=!0;let _n=St-I.at>(o?12:120),ma=mt&&Dn,cn=!!I.ctx&&(I.stale||(Rn?de:aa&&!mt||_n&&!ma));if(clearTimeout(I.timer),I.timer=0,I.ctx&&cn){I.stale=!1,I.key=_t,I.at=St,I.size=`${Ce.width}:${Ce.height}`,I.lx=st,I.ly=wt,I.sx=scrollX,I.sy=scrollY;let tn=o?0:x,Yt=o?0:y,Wn=Math.round(tn*Wt.a),Hn=Math.round(Yt*Wt.d);I.ex=Wn,I.ey=Hn,I.a=Wt.a,I.d=Wt.d,I.e=Wt.e,I.f=Wt.f,I.box={left:-s-tn,top:-h-Yt,right:q+s+tn,bottom:j+b+Yt};let on={left:_e.left-tn,top:_e.top-Yt,right:_e.right+tn,bottom:_e.bottom+Yt};if(I.canvas.width!==Ce.width+2*Wn||I.canvas.height!==Ce.height+2*Hn)I.canvas.width=Ce.width+2*Wn,I.canvas.height=Ce.height+2*Hn;let oe=I.ctx;oe.setTransform(1,0,0,1,0,0),oe.clearRect(0,0,I.canvas.width,I.canvas.height),oe.setTransform(Wt.a,Wt.b,Wt.c,Wt.d,Wt.e+Wn,Wt.f+Hn);let Kt={pinned:[],touched:!1,loose:!1};Ln(oe,ht,{origin:{left:st,top:wt},region:on,pinnedIn:_e,skip:(Ht)=>Ht===v||Ht.hasAttribute("data-glass-skip")||!!W.near?.includes(Ht)||!!r&&Ht.matches(r),onStale:()=>{I.stale=!0,W.dirty=!0,G.wake()},found:Kt}),I.pinned=Kt.pinned,I.rigid=!Kt.loose,I.painted=[],I.pins=[];for(let Ht of Kt.touched?Kt.pinned:[]){let Ot=Ht.getBoundingClientRect();if(!(Ot.width>0&&Ot.height>0&&Ot.right>_e.left&&Ot.left<_e.right&&Ot.bottom>_e.top&&Ot.top<_e.bottom))continue;I.painted.push(Ht),I.pins.push({left:Ot.left-st,top:Ot.top-wt,right:Ot.right-st,bottom:Ot.bottom-wt})}}ve.save(),ve.setTransform(1,0,0,1,0,0);let Et=Rn&&!cn,Mn=Et?-Math.round(I.ex+I.a*It+I.e-Wt.e):-I.ex,On=Et?-Math.round(I.ey+I.d*Je+I.f-Wt.f):-I.ey;if(ve.drawImage(I.canvas,Mn,On),ve.restore(),Et?!mt||!Dn&&St-I.at>Ea.after:ma&&_n&&!cn)ao((tn)=>I.timer=tn,()=>{I.stale=!0,W.repaint=!0,G.wake()});let wn=`${Ce.width}:${Ce.height}:${Mn}:${On}`,In=wn!==I.read;if(I.read=wn,Et&&In)qo=St;return cn||de||In},refract:se(44,37,te)*Math.max(0,ye?.refraction??1),magnify:Math.max(0,ye?.magnify??0),dispersion:Math.max(0,ye?.dispersion??0.12),blurCenter:Math.max(0,ye?.clearBlur??0.35),blurEdge:Math.max(0,ye?.clearBlurEdge??2.2),frost:H(Ae?ye?.dark?.tint??Ye:Ye),blur:dt,blurMix:ye?.frostMix,radial:ye?.bendMode==="radial"?0.065*Math.max(0,ye?.refraction??1):void 0,bezel:Vt}:void 0,screenX:R.left+R.width/2,screenY:R.top+R.height/2,scale:R.width/Math.max(q*Z,0.001)}},drawn:()=>{if(yt)return;yt=!0,v.dataset.glassReady=""},lost:()=>{delete v.dataset.glassReady,W.grow=1}},xe=()=>v.matches(":disabled, [aria-disabled='true']"),we=()=>{W.dirty=!0,G.wake()};Q.current=we,he.current=()=>{if(!c||v.matches(":disabled"))return;if(O&&_.current==="merged"&&Le.x>=Xo)Ve=!0;else Oe();we()},re.current=()=>{if(!c||v.matches(":disabled"))return;if(rt)at.v+=Sa.x,Ct.v+=Sa.y;Ue=Math.max(0,ie.current??Uo),G.light(W),we()},Ho.set(v,()=>{G.light(W),we()});let Me=()=>Ho.delete(v),ft=()=>{if(!c||xe())return;Ne=!0,G.wake()},ct=()=>{Ne=!1,G.wake()},Xe=(et)=>{if(!c||et.pointerType!=="mouse"||xe())return;rt=!0,we()},Be=()=>{Ne=!1,rt=!1,we()},Ee=(f?v.closest(f):null)??v;if(Ee!==v)W.pressArea=Ee;Ee.addEventListener("pointerdown",ft),Ee.addEventListener("pointerup",ct),Ee.addEventListener("pointercancel",ct),Ee.addEventListener("pointerenter",Xe),Ee.addEventListener("pointerleave",Be);let Rt=new IntersectionObserver(([et])=>{W.visible=et.isIntersecting,we()});Rt.observe(v);let jt=new ResizeObserver(we);jt.observe(v),v.addEventListener("glass-measure",we);let un=new MutationObserver(we);un.observe(v,{childList:!0,attributes:!0,attributeFilter:["class","disabled","aria-pressed","aria-checked","aria-selected","aria-expanded","data-state"]});let hn=(et)=>{let $t=et.target instanceof Element?et.target:null;if(!$t)I.scrolled=!0;else if($t.contains(v))I.stale=!0;else{let Bt=$t.getBoundingClientRect(),Gt=C.getBoundingClientRect();if(!(Bt.right>Gt.left&&Bt.left<Gt.right&&Bt.bottom>Gt.top&&Bt.top<Gt.bottom))return}W.repaint=!0,G.wake()};if(X)addEventListener("scroll",hn,{passive:!0,capture:!0});return G.add(W),()=>{G.remove(W),clearTimeout(I.timer),B.clearRect(0,0,C.width,C.height),Rt.disconnect(),jt.disconnect(),v.removeEventListener("glass-measure",we),un.disconnect(),removeEventListener("scroll",hn,{capture:!0}),Ee.removeEventListener("pointerdown",ft),Ee.removeEventListener("pointerup",ct),Ee.removeEventListener("pointercancel",ct),Ee.removeEventListener("pointerenter",Xe),Ee.removeEventListener("pointerleave",Be),delete v.dataset.glassReady,delete v.dataset.glassTone,v.style.removeProperty("--glass-bend");for(let et of Ke)for(let $t of["--glass-drop-x","--glass-drop-size","--glass-drop-out"])et.el.style.removeProperty($t);C.style.scale="",Q.current=null,re.current=null,he.current=null,Me()}},[t,a,o,x,y,D,r,f,u,c,F]),qs($s,{children:[no(ua,{}),no("canvas",{ref:P,"aria-hidden":!0,style:{position:"absolute",zIndex:-1,maxWidth:"none",pointerEvents:"none",width:0,height:0}})]})}import{SegmentedControl as ei,SegmentedControlItem as ti}from"@ui-sdk/react/segmented-control";import{useEffect as Vo,useRef as Yo}from"react";zn();import{jsx as Qo,jsxs as Qs,Fragment as Zs}from"react/jsx-runtime";var oo=80,Ra=oo*1.35/120,Vs=0.12,Ys=0.35,Ks=100,js=80;function Ko(t,e,n){let l=getComputedStyle(t).borderTopLeftRadius;return l.endsWith("%")?Math.min(e,n)*parseFloat(l)/100:parseFloat(l)||0}var jo=new WeakMap;function Jo(t,e,n,l,a,o,d,r){let f=jo.get(e);if(!f)jo.set(e,f=new Map);let u=f.get(n);if(!u){let c=e.cloneNode(!0);c.removeAttribute("class"),c.setAttribute("xmlns","http://www.w3.org/2000/svg"),c.setAttribute("width",String(o)),c.setAttribute("height",String(d)),c.style.color=n,u=new Image,u.onload=r,u.src=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(c))}`,f.set(n,u)}if(u.complete&&u.naturalWidth)t.drawImage(u,l,a,o,d)}var Zo=(t)=>!!t&&t!=="transparent"&&!/rgba\(.*,\s*0\)$/.test(t)&&!/\/\s*0\)$/.test(t);function Js(t,e,n,l,a,o){let d=n.getBoundingClientRect(),r;try{r=Intl.getCanonicalLocales(document.documentElement.lang)[0]}catch{}let f=(u)=>{if(u instanceof HTMLCanvasElement||u.hasAttribute("data-glass-highlight"))return;let c=getComputedStyle(u);if(c.display==="none"||c.visibility==="hidden")return;let w=u.getBoundingClientRect(),T=w.left-d.left,F=w.top-d.top;if(u instanceof SVGSVGElement){if(w.width<1||w.height<1)return;Jo(t,u,a(c.color),T,F,w.width,w.height,o),Jo(e,u,l,T,F,w.width,w.height,o);return}if(c.display!=="contents"&&w.width>1&&w.height>1){let k=Math.min(parseFloat(c.borderTopLeftRadius)||0,w.width/2,w.height/2);if(Zo(c.backgroundColor))t.beginPath(),t.roundRect(T,F,w.width,w.height,k),t.fillStyle=c.backgroundColor,t.fill();let V=parseFloat(c.borderTopWidth)||0;if(V>0&&c.borderTopStyle!=="none"&&Zo(c.borderTopColor))t.beginPath(),t.roundRect(T+V/2,F+V/2,w.width-V,w.height-V,Math.max(0,k-V/2)),t.lineWidth=V,t.strokeStyle=c.borderTopColor,t.stroke()}for(let k of u.childNodes)if(k instanceof Element)f(k);else if(k.nodeType===Node.TEXT_NODE&&k.textContent?.trim()){let V=document.createRange();V.selectNodeContents(k);let P=V.getBoundingClientRect();if(P.width<1)continue;let _=k.textContent.trim(),x=c.textTransform==="uppercase"?_.toLocaleUpperCase(r):c.textTransform==="lowercase"?_.toLocaleLowerCase(r):_;for(let[y,D]of[[t,a(c.color)],[e,l]]){y.font=`${c.fontStyle} ${c.fontWeight} ${c.fontSize} ${c.fontFamily}`,y.letterSpacing=c.letterSpacing==="normal"?"0px":c.letterSpacing,y.textAlign="left",y.textBaseline="alphabetic";let A=y.measureText(x);y.fillStyle=D,y.fillText(x,P.left-d.left,P.top-d.top+(P.height-A.fontBoundingBoxAscent-A.fontBoundingBoxDescent)/2+A.fontBoundingBoxAscent)}}};f(n)}function er({value:t,disabled:e=!1}){let n=Yo(null),l=Yo(null);return Vo(()=>{let a=n.current,o=a?.parentElement,d=a?.getContext("2d"),r=e?null:dn();if(!a||!o||!d||!r)return;let f=window.matchMedia("(prefers-reduced-motion: reduce)"),u=null,c=!1,w=!1,T=-1,F=!1,k=null,V=null,P=!1,_=!1,x=0,y=0,D=null,A=[0,0,0],Q=[1,1,1],re="white",ie=[1,1,1],he=(K)=>{let[be,ce,me]=K.map((We)=>We<=0.04045?We/12.92:((We+0.055)/1.055)**2.4);return 0.2126*be+0.7152*ce+0.0722*me},Pe=(K)=>{let be=r.resolveColor(K),ce=he([0,1,2].map((We)=>se(ie[We],be[We],be[3]))),me=he(ie);return(Math.max(ce,me)+0.05)/(Math.min(ce,me)+0.05)},p=(K)=>Pe(re)>=Pe(K)?re:K,C={x:0,v:0},v={x:0,v:0},B={x:0,v:0},G={x:0,v:0},X={x:0,v:0},q={x:0,v:0},j={x:1,v:0},O=(K)=>{C.x=K.x,v.x=K.y,B.x=K.w,G.x=K.h,X.x=K.r??Math.min(K.w,K.h)/2,C.v=v.v=B.v=G.v=X.v=0},le=()=>[...o.querySelectorAll('[role="radio"], [role="tab"]')].map((K)=>{let be=o.getBoundingClientRect(),ce=K.getBoundingClientRect();return{el:K,x:ce.left-be.left+ce.width/2,y:ce.top-be.top+ce.height/2,w:ce.width,h:ce.height}}),Ie=(K,be)=>{let ce=null,me=1/0;for(let We of le()){let Qe=Math.abs(We.x-K)+Math.abs(We.y-be)*4;if(Qe<me)me=Qe,ce=We}return ce},He=()=>{if(c=!1,q.x=q.v=0,P=_=!1,j.x=1,j.v=0,D?.cancel(),D=null,u)O(u);delete o.dataset.glassMoving,delete o.dataset.glassTraveling,Re.dirty=!0,setTimeout(()=>{let K=o.querySelector("[data-glass-highlight]")?.parentElement;if(!c&&K)re=getComputedStyle(K).color},400)},J=!1,ge=()=>{if(c||!u)return;O(u),c=!0},Re={canvas:a,ctx:d,dirty:!1,visible:!1,step:(K,be)=>{if(!c||!u)return!1;if(be)return He(),!1;let ce=u;if(k!==null){let At=le(),Nt=Ie(k,V??v.x);if(Nt&&At.length){let Xt=At.map((W)=>W.x);ce={x:H(k,Math.min(...Xt),Math.max(...Xt)),y:Nt.y,w:Nt.w,h:Nt.h,r:u.r}}}else if(P)ce={x:C.x,y:v.x,w:B.x,h:G.x,r:u.r};let me=k!==null?Jt.drag:Jt.slide,We=ot(C,ce.x,me,K),Qe=ot(v,ce.y,me,K),Ue=ot(B,ce.w,me,K),Ze=ot(G,ce.h,me,K),Ve=ce.r!==null&&ot(X,ce.r,me,K),Oe=k===null&&Math.hypot(C.x-ce.x,v.x-ce.y)>u.w*0.06;if(J&&!Oe&&!w&&!P&&!_)r.light(Re);J=Oe;let it=w||Oe||P;if(!it||_)delete o.dataset.glassTraveling;else if("glassMoving"in o.dataset)o.dataset.glassTraveling="";let Pt=ot(q,it?1:0,Jt.press,K),bt=ot(j,_?0:1,Jt.press,K);if(_&&j.x<0.02)return He(),!1;let en=We||Qe||Ue||Ze||Pt||Ve||bt;if(!en&&!w&&!P&&!r.lit(Re))He();return en},lens:()=>{if(!c||!u)return null;let K=H(j.x,0,1.15);if(K<0.02)return null;let be=H(q.x,-0.12,1.15),ce=H(q.x),me=1-ce,We=16,Qe=Math.max(u.h,G.x),Ue=Math.round(Qe*0.3+6),Ze=Math.round(Qe*1.1+8),Ve=o.getBoundingClientRect(),Oe=G.x/oo*K,it=1+Ys*be,Pt=B.x/2*(1+Vs*be)*K,bt=G.x/2*it*K,en=se(oo*0.42,62*Ra,ce),At=u.r===null,Nt=At?999:Math.min(X.x*it*K,Pt,bt);return{left:-We,top:-Ue,width:o.offsetWidth+2*We,height:o.offsetHeight+Ue+Ze,unit:Oe,cx:We+C.x,cy:Ue+v.x,hx:Pt,hy:bt,radius:Nt,bodyX:0,bevel:At?en:Math.min(en,Nt/Oe*1.2),band:At?void 0:en*0.35,shadow:0.12*se(0.55,1,ce),shadowSoftness:34*Ra*se(0.6,1,ce),shadowOffset:22*Ra*se(0.5,1,ce),strength:ce,color:A,surface:Q,edgeClear:0,refraction:{paint:(Xt,W)=>{Xt.translate(We,Ue),W.translate(We,Ue),Js(Xt,W,o,re,p,()=>{Re.dirty=!0,r.wake()})},refract:se(6,37,ce)*Ra*se(0.06,1,ce),magnify:0.12*ce,dispersion:0.12*ce,blurCenter:se(0.35,4,me),blurEdge:se(2.2,4,me),frost:me},cursorLight:!0,pointerLight:!0,reflection:{height:Qe,paint:(Xt,W)=>{jn(Xt,document.body,{left:Ve.left-We,top:Ve.top-Ue,width:o.offsetWidth+2*We,height:o.offsetHeight+Ue+Ze},W,{skip:(xe)=>xe===a||xe.hasAttribute("data-glass-skip"),onStale:()=>{Re.dirty=!0,r.wake()}})}},screenX:Ve.left+C.x,screenY:Ve.top+v.x}},drawn:()=>{if(!c||"glassMoving"in o.dataset)return;o.dataset.glassMoving="",o.dataset.glassTraveling=""},lost:()=>{clearTimeout(x),clearTimeout(y),w=!1,T=-1,k=V=null,He()}},L=()=>{let K=o.querySelector("[data-glass-highlight]"),be=K?.parentElement;if(!K||!be)return null;let ce=o.getBoundingClientRect(),me=be.getBoundingClientRect();if(me.width<2||me.height<2)return null;let We=r.resolveColor(getComputedStyle(K).backgroundColor);A=[We[0],We[1],We[2]];let Qe=r.resolveColor(En(o.parentElement));Q=[Qe[0],Qe[1],Qe[2]];let Ue=r.resolveColor(getComputedStyle(o).backgroundColor);ie=[se(Qe[0],Ue[0],Ue[3]),se(Qe[1],Ue[1],Ue[3]),se(Qe[2],Ue[2],Ue[3])];let Ze=getComputedStyle(be);if(!c)re=Ze.color;let Ve=Ko(K,me.width,me.height);if(Ze.overflowX!=="visible"||Ze.overflowY!=="visible")Ve=Math.max(Ve,Ko(be,me.width,me.height));let{width:Oe,height:it}=me;return{x:me.left-ce.left+Oe/2,y:me.top-ce.top+it/2,w:Oe,h:it,r:Ve>=Math.min(Oe,it)/2-0.5?null:Ve}},Ae=(K)=>{let be=re,ce=u,me=L();if(!!me&&!!ce&&Math.abs(me.x-ce.x)<0.5&&Math.abs(me.y-ce.y)<0.5&&Math.abs(me.w-ce.w)<0.5&&Math.abs(me.h-ce.h)<0.5&&me.r===ce.r)return;if(P)P=_=!1,clearTimeout(y),D?.cancel(),D=null;if(!K||F||!me||!ce||!Re.visible||f.matches){if(u=me,c&&!w)He();return}re=be,ge(),u=me,r.wake()};l.current=Ae,Ae(!1);let Fe=0,ke=0,nt=!1,Ne=(K)=>K.clientX-o.getBoundingClientRect().left,rt=()=>{if(x=0,!w||c||!u||!Re.visible)return;let K=k??Fe,be=Ie(K,ke);if(!be)return;let ce=le().map((We)=>We.x);O({x:H(K,Math.min(...ce),Math.max(...ce)),y:be.y,w:be.w,h:be.h,r:u.r}),j.x=j.v=0,q.x=1,q.v=0,P=c=!0,k=K,V=ke;let me=o.querySelector("[data-glass-highlight]");D=me?.animate([{opacity:getComputedStyle(me).opacity},{opacity:0}],{duration:140,easing:"ease-out",fill:"both"})??null,r.wake()},yt=()=>{if(y=0,!P||w)return;_=!0,D?.reverse(),r.wake()},I=(K)=>{if(K.pointerId!==T)return;let be=Ne(K);if(!nt&&Math.abs(be-Fe)<4)return;if(nt=!0,k=be,x)clearTimeout(x),rt();r.wake()},Tt=(K)=>{if(K.pointerId!==T)return;if(T=-1,removeEventListener("pointermove",I),removeEventListener("pointerup",Tt),removeEventListener("pointercancel",Tt),clearTimeout(x),x=0,w=!1,nt&&k!==null&&K.type==="pointerup"){let be=Ie(k,V??v.x);if(be&&!be.el.querySelector("[data-glass-highlight]"))be.el.dispatchEvent(new MouseEvent("mousedown",{bubbles:!0,cancelable:!0,button:0})),be.el.click();else P=!1}if(P)if(K.type==="pointercancel")yt();else y=window.setTimeout(yt,js);k=V=null,r.wake()},at=(K)=>{if(F=!1,K.button!==0||T!==-1||f.matches||!u||!Re.visible)return;let be=K.target instanceof Element?K.target.closest('[role="radio"], [role="tab"]'):null;if(!be)return;if(clearTimeout(x),clearTimeout(y),_)He();if(w=!0,T=K.pointerId,nt=!1,Fe=Ne(K),ke=K.clientY-o.getBoundingClientRect().top,!c&&!be.querySelector("[data-glass-highlight]")&&!be.matches(':disabled, [aria-disabled="true"], [data-disabled]'))x=window.setTimeout(rt,Ks);else ge();addEventListener("pointermove",I),addEventListener("pointerup",Tt),addEventListener("pointercancel",Tt),r.wake()},Ct=()=>{F=!0};o.addEventListener("pointerdown",at),o.addEventListener("keydown",Ct,{capture:!0});let qe=o.style.touchAction;o.style.touchAction="pan-y";let Le=new IntersectionObserver(([K])=>{Re.visible=K.isIntersecting});Le.observe(o);let Ke=new ResizeObserver(()=>{if(!c)Ae(!1)});return Ke.observe(o),r.add(Re),()=>{r.remove(Re),d.clearRect(0,0,a.width,a.height),Le.disconnect(),Ke.disconnect(),o.removeEventListener("pointerdown",at),o.removeEventListener("keydown",Ct,{capture:!0}),removeEventListener("pointermove",I),removeEventListener("pointerup",Tt),removeEventListener("pointercancel",Tt),clearTimeout(x),clearTimeout(y),D?.cancel(),o.style.touchAction=qe,l.current=null,delete o.dataset.glassMoving,delete o.dataset.glassTraveling}},[e]),Vo(()=>{l.current?.(!0)},[t]),Qs(Zs,{children:[Qo(ua,{}),Qo("canvas",{ref:n,"aria-hidden":!0,style:{position:"absolute",zIndex:30,maxWidth:"none",pointerEvents:"none",width:0,height:0}})]})}import{jsx as ka,jsxs as tr}from"react/jsx-runtime";var ni={sm:"h-7 px-3 text-xs gap-1.5 [&_svg]:size-3.5",md:"h-8 px-3.5 text-[13px] gap-1.5 [&_svg]:size-4",lg:"h-10 px-4 text-sm gap-2 [&_svg]:size-4"};function nr({options:t,value:e,onValueChange:n,name:l,size:a="md",highlightClassName:o="bg-white dark:bg-neutral-700",className:d="",...r}){return tr(ei,{"aria-label":r["aria-label"],value:e,onValueChange:(f)=>{if(f!==null)n(f)},name:l,"data-glass-host":"",className:`relative isolate inline-flex items-center gap-1 rounded-full bg-black/[0.05] p-1 dark:bg-white/[0.08] ${d}`,children:[ka(er,{value:e}),t.map((f)=>{let u=f.value===e;return tr(ti,{value:f.value,"aria-label":f["aria-label"],className:`relative inline-flex cursor-pointer items-center justify-center rounded-full font-semibold whitespace-nowrap transition-colors duration-200 outline-none [[data-glass-moving]_&]:transition-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] [&_svg]:shrink-0 ${ni[a]} ${u?"text-neutral-900 dark:text-white [[data-glass-traveling]_&]:text-neutral-500 dark:[[data-glass-traveling]_&]:text-neutral-400":"text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"}`,children:[u&&ka("span",{"aria-hidden":!0,"data-glass-highlight":"",className:`absolute inset-0 rounded-full [[data-glass-moving]_&]:opacity-0 ${o}`}),f.icon&&ka("span",{className:"relative z-20 flex",children:f.icon}),f.label!==void 0&&f.label!==null&&f.label!==""&&ka("span",{className:"relative z-20",children:f.label})]},f.value)})]})}import{Switch as di}from"@ui-sdk/react/switch";import{useId as hi,useRef as uo}from"react";function ar(t,e,n,l,a,o){let d=Math.max(0,Math.min(o,l/2,a/2));t.beginPath(),t.roundRect(e,n,Math.max(l,0),Math.max(a,0),d)}function or(t,e){let{x:n,y:l,length:a,height:o,fillEnd:d}=e;ar(t,n,l-o/2,a,o,o/2),t.fillStyle=e.track,t.fill();let r=Math.max(n+o,d);if(d<=n||(e.fillOpacity??1)<=0)return;t.save(),t.globalAlpha=e.fillOpacity??1,ar(t,n,l-o/2,r-n,o,o/2),t.fillStyle=e.accent,t.fill(),t.restore()}function rr(t,e){return{...t,refraction:t.refraction*e,restRefraction:t.restRefraction*e,bevelWidth:t.bevelWidth*e,shadowSoftness:t.shadowSoftness*e,shadowOffset:t.shadowOffset*e}}function Ca(t,e,n,l,a){let o=t.x-e;if(l>0.9995){let r=t.v+n*o,f=Math.exp(-n*a);t.x=e+(o+r*a)*f,t.v=(t.v-n*r*a)*f}else{let r=n*Math.sqrt(1-l*l),f=(t.v+l*n*o)/r,u=Math.exp(-l*n*a),c=Math.cos(r*a),w=Math.sin(r*a),T=(o*c+f*w)*u;t.x=e+T,t.v=u*r*(f*c-o*w)-l*n*T}let d=Math.abs(t.x-e)<0.0005*Math.max(1,Math.abs(e))&&Math.abs(t.v)<0.005;if(d)t.x=e,t.v=0;return!d}var ro={omega:16,zeta:0.6};var pn=(t,e,n)=>t+(e-t)*n,La=(t)=>Math.max(0,Math.min(1,t)),so={refraction:37,restRefraction:6,bevelWidth:62,cornerRadius:126,magnification:0,dispersion:0.12,blurCenter:0.35,blurEdge:2.2,frostBlur:4,rimIntensity:0.55,topReflection:0.3,innerShading:0.1,causticStrength:0.08,shadowOpacity:0.12,shadowSoftness:34,shadowOffset:22};function sr(t,e,n,l,a=so){let o=Math.max(-0.12,Math.min(1.15,t)),d=La(t),r=pn(e.w/2,n.w/2,o),f=pn(e.h/2,n.h/2,o),u=l*(1-d),c=1-u;return{hx:r,hy:f,radius:Math.min(pn(e.h/2,a.cornerRadius,d),Math.min(r,f)-1),bevel:Math.max(pn(e.h*0.42,a.bevelWidth,d),2),refract:pn(a.restRefraction,a.refraction,d)*pn(0.06,1,c),mag:a.magnification*d,disp:a.dispersion*c,blurCenter:pn(a.blurCenter,a.frostBlur,u),blurEdge:pn(a.blurEdge,a.frostBlur,u),frost:u,rim:a.rimIntensity*pn(0.04,1,c),caustic:a.causticStrength*c,inner:a.innerShading*c,topRefl:a.topReflection*c,shadowOpacity:a.shadowOpacity*pn(0.55,1,d)*c,shadowSoftness:a.shadowSoftness*pn(0.6,1,d),shadowOffset:a.shadowOffset*pn(0.5,1,d)}}import{useCallback as gr,useEffect as br,useRef as lo}from"react";function xr(t){let e=lo(null),n=lo(t);n.current=t;let l=lo(null);br(()=>{let d=e.current;if(!d)return;let r=!1;return Promise.resolve().then(() => (pr(),{})).then(({})=>mr()).then((f)=>f.createView(d,()=>n.current)).then((f)=>{if(r)f.dispose();else l.current=f}).catch((f)=>console.warn("Liquid glass renderer unavailable",f)),()=>{r=!0,l.current?.dispose(),l.current=null}},[]),br(()=>{l.current?.invalidate()});let a=gr(()=>l.current?.invalidate(),[]),o=gr(()=>l.current?.stats()??{renders:0,ms:0},[]);return{canvasRef:e,invalidate:a,stats:o}}import{useEffect as ui,useRef as yu,useState as ci}from"react";function vr(t,e){let[n,l]=ci(t);return ui(()=>l(t),[t]),[n,(o)=>{l(o),e?.(o)}]}var wr="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF]";import{jsx as ca,jsxs as Mr}from"react/jsx-runtime";var gn={w:137,h:60},Xn={w:81,h:51},yr=(gn.h-Xn.h)/2,fn={x:60,top:50,bottom:130},fi={sm:22,md:28,lg:36},co={speed:0.11,window:80};function Sr({checked:t=!1,onChange:e,label:n="Notifications",description:l,theme:a,color:o,size:d="md",labelSide:r="right",disabled:f=!1,name:u,lensScale:c=1.55,refraction:w=26,knobBounce:T=0.3}){let F=hi(),[k,V]=vr(t,e),P=fi[d]/gn.h,_=gn.w*P,x=gn.h*P,y=gn.w-Xn.w-yr*2,D=uo({pos:{x:k?1:0,v:0},press:{x:0,v:0},pressed:!1,dragPos:null}),A=uo(null),Q=uo(!1),{canvasRef:re}=xr({width:(gn.w+fn.x*2)*P,height:(gn.h+fn.top+fn.bottom)*P,unit:P,cursorLight:!0,step(v,B){let G=D.current,X=G.dragPos??(k?1:0);if(B)return G.pos={x:X,v:0},G.press={x:G.pressed?1:0,v:0},!1;let q=G.dragPos===null&&Math.abs(G.pos.x-X)>0.08,j=G.dragPos!==null?Ca(G.pos,X,40,1,v):Ca(G.pos,X,15,1-T,v),O=Ca(G.press,G.pressed||q?1:0,ro.omega,ro.zeta,v);return j||O},draw(v,B,G){let X=D.current;or(v,{x:fn.x*P,y:(fn.top+gn.h/2)*P,length:_,height:x,fillEnd:(fn.x+gn.w)*P,track:G.track,accent:o??G.accent,fillOpacity:La(X.pos.x)});let q=Xn.h*c/120,j={...rr(so,q),refraction:w,cornerRadius:999};return{...sr(X.press.x,Xn,{w:Xn.w*c,h:Xn.h*c},1,j),x:fn.x+yr+Xn.w/2+X.pos.x*y,y:fn.top+gn.h/2,stretchX:1,stretchY:1,shiftX:0,frostCenter:"#ffffff",frostEdge:"#e9ebef"}}}),ie=(v)=>v.clientX-v.currentTarget.getBoundingClientRect().left,he=(v)=>{if(f||v.button!==0||A.current)return;v.currentTarget.setPointerCapture(v.pointerId),D.current.pressed=!0,A.current={id:v.pointerId,startX:ie(v),startPos:k?1:0,moved:!1,trail:[{x:ie(v),t:v.timeStamp}]}},Pe=(v)=>{let B=A.current;if(!B||v.pointerId!==B.id)return;B.trail.push({x:ie(v),t:v.timeStamp});while(B.trail.length>2&&v.timeStamp-B.trail[0].t>co.window)B.trail.shift();let G=ie(v)-B.startX;if(!B.moved&&Math.abs(G)<3)return;B.moved=!0,D.current.dragPos=La(B.startPos+G/(y*P))},p=(v)=>{let B=A.current;if(B&&v.pointerId!==B.id)return;A.current=null;let G=D.current;if(G.pressed=!1,!B)return;if(v.type==="pointercancel"){G.dragPos=null;return}let X=B.trail[0],q=v.timeStamp-X.t,j=q>0&&q<=co.window*2?(ie(v)-X.x)/q:0,O=!B.moved?!k:Math.abs(j)>=co.speed?j>0:(G.dragPos??0)>0.5;G.dragPos=null,Q.current=!0,V(O)},C=ca(di,{id:F,checked:k,onCheckedChange:(v,B)=>{if(!Q.current)return V(v);Q.current=!1,B.cancel()},disabled:f,name:u,onPointerDown:he,onPointerMove:Pe,onPointerUp:p,onPointerCancel:p,className:`relative shrink-0 cursor-pointer touch-none rounded-full disabled:cursor-not-allowed disabled:opacity-40 ${wr}`,style:{width:_,height:x},children:ca("canvas",{ref:re,"aria-hidden":"true",className:"pointer-events-none absolute",style:{left:-fn.x*P,top:-fn.top*P,width:(gn.w+fn.x*2)*P,height:(gn.h+fn.top+fn.bottom)*P}})});if(!n)return ca("span",{"data-theme":a,className:"inline-flex",children:C});return Mr("div",{"data-theme":a,className:`inline-flex items-center gap-3 ${r==="left"?"flex-row-reverse":""}`,children:[C,Mr("label",{htmlFor:F,className:"relative flex cursor-pointer flex-col select-none",children:[ca("span",{className:"text-[13px] font-medium text-neutral-900 dark:text-white",children:n}),l&&ca("span",{className:"text-[12px] text-neutral-500",children:l})]})]})}import{useEffect as Na,useRef as za,useState as fa}from"react";import{flushSync as Zi}from"react-dom";zn();zn();var rn={span:420,reach:1.15,in:360,release:220,run:1100,ramp:140,ringIn:120,peek:0.08,tight:28,pull:0.16,falloff:0.45,haze:16,crest:22,trough:8,wake:14,split:2},mi=120,pi=`#version 300 es
in vec2 aPos;
out vec2 vUV;
void main() {
  vUV = aPos * 0.5 + 0.5;
  vUV.y = 1.0 - vUV.y;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`,gi=`#version 300 es
precision highp float;
in vec2 vUV;
out vec4 outColor;
uniform sampler2D uPage;
uniform vec2  uRes;     // the field, CSS px
uniform float uDpr;
uniform vec2  uO;       // the point, CSS px from the field's top left
uniform float uSpan;    // the length the lean is measured by, CSS px
uniform float uReach;   // where the field ends, CSS px from the point
uniform float uScale;   // 0..1, how hard the page moves, by the span
uniform float uGather;  // 0..1, pull towards the point (a lean its caller drives: up to 2)
uniform float uHaze;    // 0..1, how much the gather softens
uniform float uFront;   // the crest, CSS px from the point
uniform float uWidth;   // crest half-width, CSS px
uniform float uRing;    // 0..1, ripple strength (fades as it travels)
uniform vec2  uLean;    // the pull at the point, and the share of the span it fades over
uniform vec4  uWave;    // the haze, the crest, the trough and the wake, CSS px
uniform float uSplit;   // how far apart the colours are read at the crest, CSS px
uniform vec4  uKeep;    // what is left as it is: its centre and its half size, CSS px (no size: nothing is)
uniform float uKeepR;   // its corner radius, CSS px

vec4 page(vec2 p, float lod) {
  return textureLod(uPage, clamp(p / uRes, vec2(0.0), vec2(1.0)), lod);
}

vec4 soft(vec2 p, float r) {
  if (r < 0.4) return page(p, 0.0);
  float lod = max(0.0, log2(r * uDpr / 5.0));
  vec4 acc = page(p, lod);
  for (int i = 1; i < 16; i++) {
    float fi = float(i);
    float a = fi * 2.39996;
    acc += page(p + vec2(cos(a), sin(a)) * sqrt(fi / 16.0) * r, lod);
  }
  return acc / 16.0;
}

void main() {
  vec2 px = vUV * uRes;
  vec2 d = px - uO;
  float dist = length(d);
  vec2 dir = dist > 0.001 ? d / dist : vec2(0.0);
  // The field ends where nothing is moved any more: past it the page itself shows.
  float within = 1.0 - smoothstep(0.6 * uReach, uReach, dist);

  // Gather: read further out near the point, so the page there is drawn in towards it. The
  // softening rings it: the point is where something is about to stand, and the blur comes in around it.
  float near = exp(-dist / (uLean.y * uSpan));
  vec2 move = d * uGather * uLean.x * near;
  float blur = uHaze * uWave.x * uScale * near * near * smoothstep(48.0, 48.0 + 0.22 * uSpan, dist);

  // The crest pushes the page on as it passes and a weaker trough behind it pulls back, so the
  // surface ripples and springs flat. It runs out of the point, every way alike.
  float u = (dist - uFront) / uWidth;
  float crest = exp(-u * u);
  float trough = exp(-pow((u + 2.6) / 1.4, 2.0));
  move -= dir * (crest * uWave.y - trough * uWave.z) * uRing * uScale;
  // Heaviest just behind the crest, easing out ahead of it and over a longer run behind.
  blur += uWave.w * uScale * uRing * exp(-pow((u * 0.5 + 0.2) / 0.9, 2.0));

  move *= within;
  blur *= within;

  // The picture shows only where it differs from the page under it.
  float shown = smoothstep(0.2, 1.2, length(move) + blur);
  // What was pressed is left as it is, live: the page leans in around it.
  if (uKeep.z > 0.0) {
    vec2 q = abs(px - uKeep.xy) - uKeep.zw + uKeepR;
    shown *= smoothstep(-0.5, 0.5, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uKeepR);
  }
  // Where it does not show, the picture is not read at all. (Only this: the lines above stay as
  // they are written. Keeping the ripple's own lines for when a ripple runs would spare three
  // exponentials a pixel, and the compiler then rounds one value in two million another way.)
  if (shown <= 0.0) {
    outColor = vec4(0.0);
    return;
  }

  vec2 sp = px + move;
  vec4 col = soft(sp, blur);

  // A hairline of colour either side of the crest, as soft as the page around it.
  float split = crest * uRing * uSplit * uScale * within;
  if (split > 0.3) {
    float lod = max(0.0, log2(blur * uDpr / 5.0));
    col.r = page(sp + dir * split, lod).r;
    col.b = page(sp - dir * split, lod).b;
  }

  outColor = vec4(col.rgb * shown, shown);
}`,Pa=0.19;function bi(t,e,n,l){let a=(r)=>r*t*Math.exp(-r/n)+e*Math.exp(-2*r/n);if(t*n/Math.E+e*Math.exp(-96/n)<Pa)return 0;if(a(l)>=Pa)return l;let o=Math.min(n,l);if(a(o)<Pa)return o;let d=l;for(let r=0;r<24;r++){let f=(o+d)/2;if(a(f)>=Pa)o=f;else d=f}return d}var Zn;function Tr(){if(Zn!==void 0)return Zn;Zn=null;let t=document.createElement("canvas"),e=t.getContext("webgl2",{alpha:!0,premultipliedAlpha:!0,antialias:!1}),n=document.createElement("canvas"),l=n.getContext("2d");if(!e||!l)return null;let a=(c,w)=>{let T=e.createShader(c);if(!T)return null;return e.shaderSource(T,w),e.compileShader(T),T},o=a(e.VERTEX_SHADER,pi),d=a(e.FRAGMENT_SHADER,gi),r=e.createProgram();if(!o||!d||!r)return null;if(e.attachShader(r,o),e.attachShader(r,d),e.linkProgram(r),!e.getProgramParameter(r,e.LINK_STATUS)){for(let c of[o,d])if(!e.getShaderParameter(c,e.COMPILE_STATUS))console.warn("[liquid-glass] gather shader failed to compile",e.getShaderInfoLog(c));return null}e.useProgram(r),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),e.STATIC_DRAW);let f=e.getAttribLocation(r,"aPos");e.enableVertexAttribArray(f),e.vertexAttribPointer(f,2,e.FLOAT,!1,0,0),e.uniform1i(e.getUniformLocation(r,"uPage"),0);let u={};for(let c of["uRes","uDpr","uO","uSpan","uReach","uScale","uGather","uHaze","uFront","uWidth","uRing","uLean","uWave","uSplit","uKeep","uKeepR"])u[c]=e.getUniformLocation(r,c);return t.setAttribute("aria-hidden","true"),t.setAttribute("data-glass-skip",""),t.setAttribute("data-glass-gather",""),t.style.cssText="position:fixed;z-index:2147482999;pointer-events:none;margin:0",t.addEventListener("webglcontextlost",()=>{Qn?.end(),Zn=null}),Zn={canvas:t,gl:e,at:u,tex:null,tw:0,th:0,picture:n,ctx:l},Zn}var Qn=null;function xi(t,e,n,l){if(!vi())return null;let a=dn(),o=Tr();if(!a||!o)return null;let{canvas:d,gl:r,at:f,picture:u,ctx:c}=o,w=Math.max(120,e.span??rn.span),T=w*rn.reach,F=Math.max(0,Math.floor(t.x-T)),k=Math.max(0,Math.ceil(e.above??0),Math.floor(t.y-T)),V=Math.min(innerWidth,Math.ceil(t.x+T)),P=Math.min(innerHeight,Math.ceil(t.y+T)),_=V-F,x=P-k;if(_<8||x<8)return null;let y=Math.min(2,devicePixelRatio||1),D=Qn?.gather??0;Qn?.end();let A=(L)=>L.hasAttribute("data-glass-skip")||!!e.skip?.(L),Q=!1,re=()=>{Q=!1,c.setTransform(y,0,0,y,0,0),c.fillStyle=En(document.body),c.fillRect(0,0,_,x),Ln(c,document.body,{origin:{left:F,top:k},region:{left:F,top:k,right:V,bottom:P},skip:A,onStale:()=>void(Q=!0)}),r.texSubImage2D(r.TEXTURE_2D,0,0,0,r.RGBA,r.UNSIGNED_BYTE,u),r.generateMipmap(r.TEXTURE_2D)},ie=()=>document.getAnimations().some((L)=>{if(L.playState!=="running")return!1;let Ae=L.effect?.target;if(!Ae)return!1;for(let ke=Ae;ke;ke=ke.parentElement)if(A(ke))return!1;let Fe=Ae.getBoundingClientRect();return Fe.width>0&&Fe.height>0&&Fe.right>F&&Fe.left<V&&Fe.bottom>k&&Fe.top<P});if(u.width=Math.round(_*y),u.height=Math.round(x*y),d.width=u.width,d.height=u.height,d.style.left=`${F}px`,d.style.top=`${k}px`,d.style.width=`${_}px`,d.style.height=`${x}px`,r.viewport(0,0,d.width,d.height),r.activeTexture(r.TEXTURE0),!o.tex||o.tw!==u.width||o.th!==u.height){if(o.tex)r.deleteTexture(o.tex);o.tex=r.createTexture(),r.bindTexture(r.TEXTURE_2D,o.tex),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_WRAP_S,r.CLAMP_TO_EDGE),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_WRAP_T,r.CLAMP_TO_EDGE),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_MAG_FILTER,r.LINEAR),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_MIN_FILTER,r.LINEAR_MIPMAP_LINEAR),r.texStorage2D(r.TEXTURE_2D,Math.floor(Math.log2(Math.max(u.width,u.height)))+1,r.RGBA8,u.width,u.height),o.tw=u.width,o.th=u.height}else r.bindTexture(r.TEXTURE_2D,o.tex);re();let he=performance.now(),Pe=H(w/600,0.25,1),p=0.5*T/Math.sqrt(rn.tight);r.uniform2f(f.uRes,_,x),r.uniform1f(f.uDpr,y),r.uniform2f(f.uO,t.x-F,t.y-k),r.uniform1f(f.uSpan,w),r.uniform1f(f.uReach,T),r.uniform1f(f.uScale,Pe),r.uniform1f(f.uWidth,p);let C=rn.pull,v=rn.falloff*w,B=(e.haze??rn.haze)*Pe;r.uniform2f(f.uLean,C,rn.falloff),r.uniform4f(f.uWave,e.haze??rn.haze,rn.crest,rn.trough,rn.wake),r.uniform1f(f.uSplit,rn.split);let G=e.keep?parseFloat(getComputedStyle(e.keep).borderTopLeftRadius)||0:0,X="",q=()=>{let L=e.keep?.getBoundingClientRect(),Ae=L?`${L.left},${L.top},${L.width},${L.height}`:"";if(!L||Ae===X)return;X=Ae,r.uniform4f(f.uKeep,L.left+L.width/2-F,L.top+L.height/2-k,L.width/2,L.height/2),r.uniform1f(f.uKeepR,Math.min(L.width/2,L.height/2,G))};r.uniform4f(f.uKeep,0,0,0,0),r.uniform1f(f.uKeepR,0),q();let j=performance.now(),O=!1,le=()=>{},Ie=()=>{if(O)return;if(O=!0,le(),removeEventListener("scroll",He,{capture:!0}),removeEventListener("resize",Ie),d.remove(),Qn===J)Qn=null},He=()=>{if(!l?.())Ie()},J={end:Ie,gather:D};Qn=J;let ge=!0,Re=()=>{if(O)return!1;let L=performance.now();if(!l?.()){if(Q)re();else if(L-he>=mi){if(he=L,ie())re()}}if(e.keep?.isConnected&&!l?.())q();let Ae=n(L-j,D,T);if(!Ae)return Ie(),!1;J.gather=Ae.gather;let Fe=Ae.ring>0?T:bi(Math.abs(Ae.gather)*C,Math.abs(Ae.haze)*B,v,T);if(Fe<=0){if(!ge)ge=!0,r.clearColor(0,0,0,0),r.clear(r.COLOR_BUFFER_BIT);return!0}ge=!1,r.uniform1f(f.uGather,Ae.gather),r.uniform1f(f.uHaze,Ae.haze),r.uniform1f(f.uFront,Ae.front),r.uniform1f(f.uRing,Ae.ring),r.clearColor(0,0,0,0),r.clear(r.COLOR_BUFFER_BIT);let ke=Math.max(0,Math.floor((t.x-F-Fe-1)*y)),nt=Math.min(d.width,Math.ceil((t.x-F+Fe+1)*y)),Ne=Math.max(0,Math.floor((t.y-k-Fe-1)*y)),rt=Math.min(d.height,Math.ceil((t.y-k+Fe+1)*y)),yt=nt-ke<d.width||rt-Ne<d.height;if(yt)r.enable(r.SCISSOR_TEST),r.scissor(ke,d.height-rt,Math.max(0,nt-ke),Math.max(0,rt-Ne));if(r.drawArrays(r.TRIANGLES,0,3),yt)r.disable(r.SCISSOR_TEST);return!0};return addEventListener("scroll",He,{capture:!0,passive:!0}),addEventListener("resize",Ie),r.clearColor(0,0,0,0),r.clear(r.COLOR_BUFFER_BIT),document.body.appendChild(d),le=a.drive(Re),{end:Ie,canvas:d}}function vi(){if(typeof window>"u"||document.hidden)return!1;if(matchMedia("(prefers-reduced-motion: reduce)").matches)return!1;return!!dn()&&!!Tr()}var Er=2;function Rr(t,e={}){let n=0,l=0,a=0,o=0,d=!1,r=xi(t,e,(f,u,c)=>({gather:n,haze:l,front:a*c,ring:o}),()=>d);return r&&{lean:(f,u=f)=>{n=H(f,0,Er),l=H(u)},ripple:(f,u)=>{a=H(f),o=H(u,0,Er)},still:()=>void(d=!0),end:r.end,canvas:r.canvas}}var kr={colorful:{colors:[[255,201,21],[126,196,255],[180,40,230],[235,100,160],[255,176,122],[154,160,255],[127,217,238]],ahead:[255,122,182],behind:[90,190,255]},green:{colors:[[53,186,0],[140,235,90],[0,196,110],[190,250,130],[40,160,60],[110,225,160],[90,210,40]],ahead:[196,255,120],behind:[0,150,70]},ocean:{colors:[[40,120,255],[90,200,255],[20,80,200],[120,230,240],[60,150,255],[150,180,255],[0,180,220]],ahead:[150,230,255],behind:[30,70,220]},sunset:{colors:[[255,140,60],[255,90,120],[255,200,80],[240,70,90],[255,170,120],[220,90,200],[255,120,80]],ahead:[255,220,120],behind:[200,60,160]},mono:{colors:[[240,240,245],[200,205,215],[255,255,255],[170,175,190],[225,228,235],[190,195,205],[245,245,250]],ahead:[255,255,255],behind:[160,165,180]}};function Pr(t){let e={type:t,anticipation:0.5,travel:2.28,launchGap:0,linger:-0.35,rimFade:3.03,returnSpeed:1.45,pull:24,inhale:56,gatherGlow:0.33,gatherDots:1,amplitude:34,lensWidth:150,aberration:0.78,swell:22,blur:18,blurAhead:90,blurBehind:240,lead:130,tail:300,strength:0.92,rimWidth:14,rimUnevenness:1,rimStrength:0.82,rimSoftness:343,cornerRadius:62,rimPulse:0.6,hairlineWidth:1.5,hairlineOpacity:0.9,hairlineWhite:0.95,hairlineLinger:0.47,hairlineFade:3,orientation:0.5,particleCount:64,particleSize:1.8,particleReach:150,particleFlight:30,particleGap:24,particleLife:2.19,particleSpread:1,palette:kr.colorful};if(t!=="center")return e;return{...e,anticipation:0.25,travel:3.43,rimFade:2.51,hairlineLinger:0.96,strength:0.6,rimStrength:0.6,aberration:0,gatherGlow:0,gatherDots:0,particleCount:89,particleLife:3.93,particleSpread:0.64,palette:kr.green,cornerRadius:48,pull:14.4,inhale:33.6,amplitude:20.4,lensWidth:90,swell:13.2,blur:10.8,blurAhead:54,blurBehind:144,lead:78,tail:180,rimSoftness:205.8,particleReach:90,particleFlight:18,particleGap:11}}function fo(t){return t.anticipation+Math.max(t.travel*0.6,t.linger+t.rimFade,t.linger+t.hairlineLinger+t.hairlineFade,t.particleLife)}function mo(t,e,n,l){let a=(o,d,r)=>{let f=1-o;return 3*f*f*o*d+3*f*o*o*r+o*o*o};return(o)=>{if(o<=0)return 0;if(o>=1)return 1;let d=0,r=1;for(let f=0;f<24;f++){let u=(d+r)/2;if(a(u,t,n)<o)d=u;else r=u}return a((d+r)/2,e,l)}}var Ar=mo(0.22,1,0.36,1),da=[0.22,1,0.36,1],Cr=Ar;function wi(t){let e=t.easeX1??0.22,n=t.easeY1??1,l=t.easeX2??0.36,a=t.easeY2??1;if(e===0.22&&n===1&&l===0.36&&a===1)return Ar;if(e!==da[0]||n!==da[1]||l!==da[2]||a!==da[3])da=[e,n,l,a],Cr=mo(Math.min(Math.max(e,0),1),n,Math.min(Math.max(l,0),1),a);return Cr}var Lr=mo(0.42,0,0.58,1),ln=(t,e,n)=>{let l=Math.min(Math.max((n-t)/(e-t),0),1);return l*l*(3-2*l)};function po(){return{ox:0,oy:0,tilt:0,spine:0,radius:0,moved:0,squash:1,time:0,energy:0,swell:0,width:0,height:0,gravity:0,glow:0,clearRadius:0,hairClearRadius:0,rim:0,sparkle:0,flying:0,launched:!1,hasCleared:!1,ring:!1,sideways:!1,hold:0}}var ea=60,yi=1.4,Mi=0.22,Si=0.5,Ei=100,Ti=0.45,Ri=0.2,ki=0.55;function Fr(t,e,n,l,a,o,d){let r=fo(a),f=Math.min(Math.max(t,0),1)*r,u=f-a.anticipation,c=ln(0,Math.max(a.anticipation,0.001),f),w=Math.min(Math.max(u/a.travel,0),1),T=wi(a)(w),F=a.type==="center",k=a.type==="horizontal",V=F?1:yi,P=e.x+e.w/2,_=e.y+e.h/2,x=Math.min(e.w,e.h)/2,y=k?e.h:e.w,D=F?0:Math.max(0,y/2-x),A=k?Math.PI/2:0,Q=Math.cos(A),re=Math.sin(A),ie=0;if(!F&&o){let Re=k?o.y-_:o.x-P;ie=Math.min(Math.max(Re/Math.max(y/2,1),-1),1)}let he=ie*y/2*a.orientation,Pe=ie*a.orientation*Ti,p=A+Pe,C=ln(0,0.45,T),v=Math.cos(p),B=Math.sin(p),G=0;for(let Re=0;Re<4;Re++){let L=(Re&1?n:0)-P-he*Q,Ae=(Re&2?l:0)-_-he*re;G=Math.max(G,Math.hypot((v*L+B*Ae)*V,-B*L+v*Ae))}let X=G+(a.swell+ea)*V,q=1-ln(Ri,ki,w),j=x+Math.max(a.launchGap,0),O=u<0?j+a.inhale*(1-c):j+(X+Ei-j)*T,le=Math.min(Si*Math.max(a.gatherGlow,0),1),Ie=x-a.rimSoftness,He=G+(a.rimSoftness+a.swell)*V,J=d??po(),ge=ln(0,0.1,T);return J.ox=P+he*ge*Q,J.oy=_+he*ge*re,J.tilt=A+Pe*ge,J.spine=D*(1-C),J.radius=O,J.moved=T,J.squash=1+(V-1)*ln(0,0.5,T),J.time=f,J.energy=ln(0,0.05,w)*q,J.swell=a.swell*ln(0,0.3,T),J.width=n,J.height=l,J.gravity=a.pull*c*(1-ln(0,Mi,u)),J.glow=u<0?le*c:(le+(1-le)*ln(0,0.07,w))*q,J.clearRadius=Ie+(He-Ie)*Lr((u-a.linger)/Math.max(a.rimFade,0.01)),J.hairClearRadius=Ie+(He-Ie)*Lr((u-a.linger-a.hairlineLinger)/Math.max(a.hairlineFade,0.01)),J.rim=a.rimStrength*ln(0,0.1,w)*(1-ln(0.9,1,f/r)),J.sparkle=ln(0,Math.max(a.anticipation,0.001)*0.35,f),J.flying=Math.max(u,0),J.launched=u>0,J.hasCleared=O>X,J.ring=F,J.sideways=k,J.hold=F?x:0,J}var $n=7,Ci=new Float32Array($n*3),ho=(t,e,n)=>{let l=Math.sin(t*e+n)*43758.5453;return l-Math.floor(l)};function Br(t,e,n,l,a){let o=Math.max(e/2-l,0),d=Math.max(n/2-l,0),r=4*(o+d+0.5*Math.PI*l),f=Ci;for(let u=0;u<$n;u++){let c=ho(u,12.9898,1.3),w=ho(u,78.233,4.1),T=ho(u,39.425,2.7),F=r*(u+0.35*c)/$n+t*(-22+44*w)*(1+2*a),k=r/$n*(0.2+0.25*T),V=(0.25+0.3*a)*Math.sin(t*(1.1+1.2*c)*(1+a)+u*2.4);f[u*3]=F,f[u*3+1]=k,f[u*3+2]=(0.2+2.6*w)*(1+V)}return f}var Li=0.22,Pi=0.3,Aa=(t,e,n)=>{let l=Math.sin(t*12.9898+e*78.233+n*37.719)*43758.5453;return l-Math.floor(l)};function Gr(t){let e=[];for(let n=0;n<Math.round(t.particleCount);n++){let l=n+1,a=(d)=>l*d%1,o=a(0.5497004779);e.push({index:l,column:(a(0.7548776662)*2-1)*0.92,heading:a(0.7548776662)*2*Math.PI,pace:0.35+0.72*Math.sqrt(a(0.8191725134)),drift:15+50*a(0.6710436067),sway:3+11*a(0.4142135624),swayRate:2.5+3.5*a(0.7320508076),twinkleRate:8+12*a(0.2360679775),phase:a(0.6180339887)*2*Math.PI,life:t.particleLife*(0.4+0.6*a(0.6457513111)),size:t.particleSize*(0.55+0.45*o*o),brightness:0.3+0.7*a(0.6055512755),hop:0.16+0.14*a(0.1231056256),hopOffset:a(0.472135955)})}return e}function Dr(t,e,n,l,a={x:0,y:0,a:0}){let o=0.5+0.5*Math.sin(e.time*t.twinkleRate+t.phase),d=t.brightness*(0.7+0.3*o),r=Math.min(Math.max(l.particleSpread,0),1),f=n.x+n.w/2,u=n.y+n.h/2;if(!e.launched){let y=e.time/t.hop+t.hopOffset,D=Math.floor(y),A=y-D,Q=ln(0,0.25,A)*(1-ln(0.55,1,A)),re=1-ln(l.anticipation*0.75,l.anticipation,e.time),ie=e.sparkle*Q*re*d*l.gatherDots;if(e.ring){let J=Aa(t.index,D,1)*2*Math.PI,ge=Math.min(n.w,n.h)/2+l.particleGap+l.particleFlight,L=ge+Math.max(l.particleReach-ge,0)*Aa(t.index,D,2)-l.particleFlight*A*A;return a.x=f+Math.cos(J)*L,a.y=u+Math.sin(J)*L,a.a=ie,a}let he=(e.sideways?n.h:n.w)/2,Pe=(e.sideways?n.w:n.h)/2,p=(Aa(t.index,D,1)*2-1)*(he+24),C=l.particleGap+l.particleFlight,v=C+Math.max(l.particleReach-C,0)*Aa(t.index,D,2),B=Math.min(n.w,n.h)/2,G=Pe+v,X=Math.min(Math.max(p,-he+B),he-B),q=e.sideways?f+G:f+p,j=e.sideways?u+p:u-G,O=(e.sideways?f+Pe:f+X)-q,le=(e.sideways?u+X:u-Pe)-j,Ie=Math.max(Math.hypot(O,le),1),He=l.particleFlight*A*A;return a.x=q+O/Ie*He,a.y=j+le/Ie*He,a.a=ie,a}let w=(1-ln(t.life*0.55,t.life,e.flying))*d,T=t.sway*Math.sin(t.swayRate*e.flying+t.phase)*Math.min(e.flying/0.25,1);if(e.ring){let y=Math.min(n.w,n.h)/2,D=y+((e.radius-y)*t.pace+t.drift*e.flying)*r,A=Math.cos(t.heading),Q=Math.sin(t.heading);return a.x=e.ox+A*D-Q*T,a.y=e.oy+Q*D+A*T,a.a=w,a}let F=Math.min(n.w,n.h)/2,k=1+Li*e.moved*t.pace*r,V=t.column*(e.sideways?n.h:n.w)/2*k+T,P=(F+(e.radius-F)*t.pace*r)*(1-Pi*t.column*t.column)+t.drift*e.flying*r,_=Math.cos(e.tilt),x=Math.sin(e.tilt);return a.x=e.ox+_*V+x*P,a.y=e.oy+x*V-_*P,a.a=w,a}function Fa(t){let e=(f)=>{let u=f/255;return u<=0.04045?u/12.92:Math.pow((u+0.055)/1.055,2.4)},[n,l,a]=[e(t[0]),e(t[1]),e(t[2])],o=Math.cbrt(0.4122214708*n+0.5363325363*l+0.0514459929*a),d=Math.cbrt(0.2119034982*n+0.6806995451*l+0.1073969566*a),r=Math.cbrt(0.0883024619*n+0.2817188376*l+0.6299787005*a);return[0.2104542553*o+0.793617785*d-0.0040720468*r,1.9779984951*o-2.428592205*d+0.4505937099*r,0.0259040371*o+0.7827717662*d-0.808675766*r]}var go=`#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`,Ai=`#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uStep;
uniform float uSigma;
out vec4 outColor;
void main() {
  float r = ceil(uSigma * 3.0);
  vec4 acc = vec4(0.0);
  float wsum = 0.0;
  for (float i = -48.0; i <= 48.0; i += 1.0) {
    if (abs(i) > r) continue;
    float w = exp(-0.5 * i * i / (uSigma * uSigma));
    acc += texture(uTex, vUv + uStep * i) * w;
    wsum += w;
  }
  outColor = acc / wsum;
}`,Fi=`#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform float uLod;
out vec4 outColor;
void main() { outColor = textureLod(uTex, vUv, uLod); }`,Bi=`#version 300 es
precision highp float;
uniform vec2 uSize;
uniform vec2 uPx;
uniform float uF[19];
uniform sampler2D uC0;
uniform sampler2D uC1;
uniform sampler2D uC2;
uniform sampler2D uR0;
uniform sampler2D uR1;
uniform sampler2D uR2;
uniform int uContent;
uniform int uRevealed;
uniform int uLens;
uniform int uLive;
uniform int uSame;
uniform int uRound;
uniform float uFloor;
uniform float uRelease;
uniform float uAmplitude;
uniform float uLensWidth;
uniform float uAberration;
uniform float uBlur;
uniform float uBlurAhead;
uniform float uBlurBehind;
uniform float uNear;
uniform vec3 uPal[9];
uniform int uPalCount;
uniform vec3 uAhead;
uniform vec3 uBehind;
uniform float uLead;
uniform float uTail;
uniform float uStrength;
uniform float uRimWidth;
uniform float uRimSoftness;
uniform float uCorner;
uniform float uUneven;
uniform float uPulse;
uniform float uHairW;
uniform float uHairO;
uniform float uHairWhite;
uniform vec3 uLumps[${$n}];
out vec4 outColor;

const float coverZone = ${ea.toFixed(1)};
const float PI = 3.14159265;

struct Field { float d; vec2 n; vec2 q; vec2 raw; float g; };

float heldAt(vec2 p) {
  if (uF[16] <= 0.0) return 1.0;
  return smoothstep(uF[16] * 0.9, uF[16] * 1.8, length(p - vec2(uF[0], uF[1])));
}

Field fieldAt(vec2 p) {
  vec2 raw = p - vec2(uF[0], uF[1]);
  float cs = cos(uF[14]), sn = sin(uF[14]);
  vec2 q = vec2(cs * raw.x + sn * raw.y, -sn * raw.x + cs * raw.y);
  float spine = uF[2], radius = uF[3], squash = uF[4], time = uF[5], swell = uF[7];
  float mx = q.x * squash;
  vec2 v = vec2(max(abs(mx) - spine, 0.0), q.y);
  float l = max(length(v), 1e-3);
  vec2 grad = vec2(v.x * sign(q.x) * squash, v.y) / l;
  float g = max(length(grad), 1e-3);
  float bend;
  if (uF[15] > 0.5) {
    float a = atan(q.y, q.x);
    bend = 0.62 * sin(2.0 * a + time * 1.1) + 0.38 * sin(3.0 * a - time * 1.5 + 1.7);
  } else {
    float s = mx * 0.0058;
    bend = 0.62 * sin(s + time * 1.1) + 0.38 * sin(s * 2.1 - time * 1.5 + 1.7);
  }
  vec2 n = grad / g;
  Field o;
  o.d = (l - radius) / g + swell * bend;
  o.n = vec2(cs * n.x - sn * n.y, sn * n.x + cs * n.y);
  o.q = q;
  o.raw = raw;
  o.g = g;
  return o;
}

/* The progressive blur, as the stacked blurred copies: near over sharp, far
   over that, each taking over where the last ends.

   Every read names its level. These calls sit inside branches that differ
   from one pixel to the next, where the derivatives a plain texture() picks
   its mip level from are undefined: along each branch's boundary it would
   read a far smaller level, and draw the boundary as a thin dotted line. */
vec3 side(sampler2D a, sampler2D b, sampler2D c, vec2 s, float tn, float tf) {
  vec2 uv = clamp(s, vec2(0.5), uSize - 0.5) / uSize;
  vec3 col = textureLod(a, uv, 0.0).rgb;
  if (tn > 0.0) col = mix(col, textureLod(b, uv, 0.0).rgb, tn);
  if (tf > 0.0) col = mix(col, textureLod(c, uv, 0.0).rgb, tf);
  return col;
}

const vec3 spectrum[5] = vec3[5](
  vec3(0.571, 0.0, 0.0), vec3(0.343, 0.206, 0.0), vec3(0.086, 0.588, 0.086), vec3(0.0, 0.206, 0.343), vec3(0.0, 0.0, 0.571)
);

vec3 lensed(int which, vec2 s, vec2 split, float tn, float tf) {
  if (dot(split, split) < 0.0625) {
    return which == 0 ? side(uC0, uC1, uC2, s, tn, tf) : side(uR0, uR1, uR2, s, tn, tf);
  }
  vec3 o = vec3(0.0);
  for (int i = 0; i < 5; i++) {
    float along = float(i) / 4.0 * 2.0 - 1.0;
    vec3 c = which == 0 ? side(uC0, uC1, uC2, s + split * along, tn, tf) : side(uR0, uR1, uR2, s + split * along, tn, tf);
    o += c * spectrum[i];
  }
  return o;
}

float continuousRectSDF(vec2 p, vec2 halfSize, float radius) {
  float a = min(radius * 1.528665, min(halfSize.x, halfSize.y));
  vec2 q = abs(p) - (halfSize - a);
  if (q.x <= 0.0 || q.y <= 0.0) return max(abs(p.x) - halfSize.x, abs(p.y) - halfSize.y);
  const float n = 3.26;
  vec2 u = q / a;
  float norm = pow(pow(u.x, n) + pow(u.y, n), 1.0 / n);
  vec2 gg = pow(u / max(norm, 1e-4), vec2(n - 1.0));
  return (norm - 1.0) * a / max(length(gg), 1e-3);
}

/* The area's edge: the continuous corners of an iOS screen, or the circular
   ones CSS draws. */
float edgeSDF(vec2 p, vec2 halfSize, float radius) {
  if (uRound == 0) return continuousRectSDF(p, halfSize, radius);
  float r = min(radius, min(halfSize.x, halfSize.y));
  vec2 q = abs(p) - (halfSize - r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec2 perimeterAt(vec2 p, vec2 halfSize, float r) {
  float ex = max(halfSize.x - r, 0.0);
  float ey = max(halfSize.y - r, 0.0);
  float arc = 0.5 * PI * r;
  float P = 4.0 * (ex + ey + arc);
  float ax = abs(p.x), ay = abs(p.y);
  if (ax > ex && ay > ey) {
    vec2 v = p - vec2(sign(p.x) * ex, sign(p.y) * ey);
    float a, base;
    if (p.x >= 0.0 && p.y < 0.0) { a = atan(v.x, -v.y); base = ex; }
    else if (p.x >= 0.0) { a = atan(v.y, v.x); base = ex + arc + 2.0 * ey; }
    else if (p.y >= 0.0) { a = atan(-v.x, v.y); base = 3.0 * ex + 2.0 * arc + 2.0 * ey; }
    else { a = atan(-v.y, -v.x); base = 3.0 * ex + 3.0 * arc + 4.0 * ey; }
    return vec2(base + r * clamp(a, 0.0, 0.5 * PI), P);
  }
  bool sideHit = ax > ex ? true : (ay > ey ? false : (halfSize.x - ax) < (halfSize.y - ay));
  if (sideHit) return vec2(p.x >= 0.0 ? ex + arc + (p.y + ey) : 3.0 * ex + 3.0 * arc + 2.0 * ey + (ey - p.y), P);
  return vec2(p.y < 0.0 ? (p.x >= 0.0 ? p.x : P + p.x) : ex + 2.0 * arc + 2.0 * ey + (ex - p.x), P);
}

float rimThickness(float s, float P) {
  float t = 0.08;
  for (int i = 0; i < ${$n}; i++) {
    float ds = s - uLumps[i].x;
    ds -= P * floor(ds / P + 0.5);
    float k = ds / uLumps[i].y;
    t += uLumps[i].z * exp(-k * k);
  }
  return t / 1.0498;
}

float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))) - 0.5; }

vec3 paletteAt(float u) {
  float x = fract(u) * float(uPalCount);
  int i = min(int(x), uPalCount - 1);
  int j = i + 1 == uPalCount ? 0 : i + 1;
  float m = fract(x);
  m = m * m * (3.0 - 2.0 * m);
  return mix(uPal[i], uPal[j], m);
}

vec3 oklabToSRGB(vec3 c) {
  float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
  float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
  float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
  l = l * l * l; m = m * m * m; s = s * s * s;
  vec3 lin = clamp(vec3(
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
  ), 0.0, 1.0);
  return mix(12.92 * lin, 1.055 * pow(lin, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), lin));
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uPx.y - gl_FragCoord.y) * (uSize.x / uPx.x);

  if (uLive == 0) {
    outColor = vec4(uRevealed == 1 ? textureLod(uR0, p / uSize, 0.0).rgb : textureLod(uC0, p / uSize, 0.0).rgb, 1.0);
    return;
  }

  Field w = fieldAt(p);
  float energy = uF[6], gravity = uF[10];
  float held = heldAt(p);

  // ─── The two screens, through the swell (waveLens) ───
  vec2 s = p;
  vec2 split = vec2(0.0);
  if (uLens == 1) {
    float u = w.d / (uLensWidth * (w.d > 0.0 ? 0.85 : 1.5));
    float lift = exp(-u * u);
    float r = max(length(w.raw), 1.0);
    vec2 swollen = w.n * energy * uAmplitude * lift * held;
    vec2 inward = w.raw / r;
    s = p - swollen + inward * gravity * exp(-r / 900.0) * held;
    split = (swollen - inward * gravity * exp(-r / 240.0) * held) * uAberration;
  }
  // The progressive blur, read where the pixel is (waveBlurMask).
  float bu = w.d / (w.d > 0.0 ? uBlurAhead : uBlurBehind);
  float radius = energy * uBlur * exp(-bu * bu) * held;
  float tn = clamp(radius / max(uNear, 1e-3), 0.0, 1.0);
  tn = tn * tn * (3.0 - 2.0 * tn);
  float tf = clamp((radius - uNear) / max(uBlur - uNear, 1e-3), 0.0, 1.0);
  tf = tf * tf * (3.0 - 2.0 * tf);

  float cover = 1.0;
  if (uContent == 1 && uF[17] > 0.5) cover = smoothstep(-coverZone, coverZone, w.d);
  if (uContent == 0) cover = 0.0;

  // How much of this pixel the canvas owns. All of it when opaque; over a
  // page, only what the wave changes: where the lens moves, splits or blurs
  // the screen, and where the revealed screen has taken over from the
  // content the page is still showing. Each reaches 1 well before its
  // effect can be seen, so the hand-over to the page has no seam.
  float own = uFloor;
  if (own < 1.0) {
    float moved = max(smoothstep(0.03, 0.4, length(s - p)), smoothstep(0.03, 0.4, length(split)));
    own = max(own, max(moved, smoothstep(0.0, 0.6, radius)));
    // (Ours, for a whole page: behind the front the page itself is the revealed screen already, so
    // the canvas lets go of it uRelease points behind the front. 0: it keeps all of it, as the package does.)
    float kept = uRelease > 0.0 ? smoothstep(-uRelease - 40.0, -uRelease, w.d) : 1.0;
    if (uSame == 0 && uContent == 1) own = max(own, (1.0 - smoothstep(0.9, 1.0, cover)) * kept);
  }

  vec3 col = vec3(0.0);
  if (own > 0.0) {
    if (uSame == 1) {
      col = lensed(0, s, split, tn, tf);
    } else {
      bool showRevealed = uRevealed == 1 && w.d <= coverZone + 6.0 && cover < 1.0;
      if (showRevealed) col = lensed(1, s, split, tn, tf);
      if (cover > 0.0) col = mix(col, lensed(0, s, split, tn, tf), cover);
    }
  }

  // ─── The colour (waveBand) ───
  float d = w.d, time = uF[5], glow = uF[11], rim = uF[13];
  vec2 c = p - uSize * 0.5;
  float inset = max(-edgeSDF(c, uSize * 0.5, uCorner), 0.0);
  bool nearEdge = rim > 0.0 && inset < max(uRimWidth * 2.2 * (1.0 + 1.9 * uUneven), uHairW * 0.5 + 0.75);
  if (glow <= 0.0 && !nearEdge) {
    outColor = vec4((col + dither(gl_FragCoord.xy) / 255.0) * own, own);
    return;
  }
  bool ring = uF[15] > 0.5;
  float turn = atan(w.q.y, w.q.x);
  float along = w.q.x * 0.0068;
  float lobes = ring
    ? 0.5 + 0.5 * sin(2.0 * turn + time * 1.4) * cos(turn - time * 0.7 + 1.2)
    : 0.5 + 0.5 * sin(along * 1.3 + time * 1.4) * cos(along * 0.6 - time * 0.7 + 1.2);
  float bandA = 0.0;
  if (glow > 0.0 && d < uLead) {
    if (d >= 0.0) {
      float k = 1.0 - d / uLead;
      bandA = k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
    } else {
      bandA = pow(1.0 - clamp(-d / (uTail * mix(0.6, 1.3, lobes)), 0.0, 1.0), 2.3);
    }
    bandA *= glow * uStrength * mix(0.6, 1.0, exp(-inset / 140.0)) * held;
  }
  float aroundA = atan(c.y / uSize.y, c.x / uSize.x);
  float rimA = 0.0;
  float hairA = 0.0;
  float shimmer = 0.5;
  if (nearEdge) {
    vec2 edge = perimeterAt(c, uSize * 0.5, uCorner);
    float thickness = 1.0;
    if (uUneven > 0.0) thickness = max(1.0 + (rimThickness(edge.x, edge.y) - 1.0) * uUneven, 0.04);
    float hk = inset / (uRimWidth * thickness);
    float hug = exp(-hk * hk);
    float reached = 1.0 - smoothstep(-uLead * 0.7, uLead * 0.5, d);
    float kept = smoothstep(-uRimSoftness, uRimSoftness, d + (uF[3] - uF[12]) / w.g);
    shimmer = 0.5 + 0.5 * sin(time * 3.4 - edge.x / edge.y * 4.0 * PI);
    rimA = hug * reached * kept * rim * mix(1.0, 0.7 + 0.3 * shimmer, uPulse);
    if (uHairW > 0.0) {
      float line = 1.0 - smoothstep(uHairW * 0.5, uHairW * 0.5 + 0.75, inset);
      float hairKept = smoothstep(-uRimSoftness, uRimSoftness, d + (uF[3] - uF[18]) / w.g);
      hairA = line * reached * hairKept * rim * uHairO
        * mix(0.5, 1.0, smoothstep(0.1, 1.5, thickness))
        * mix(1.0, 0.55 + 0.45 * shimmer, uPulse);
    }
  }
  float a = 1.0 - (1.0 - bandA) * (1.0 - rimA);
  float total = 1.0 - (1.0 - a) * (1.0 - hairA);
  if (total <= 0.0005) {
    outColor = vec4((col + dither(gl_FragCoord.xy) / 255.0) * own, own);
    return;
  }
  float flow = 0.62 + (ring ? turn / (2.0 * PI) : along * 0.2) + time * 0.13 + d * 0.0015 + (ring ? 0.0 : 0.05 * sin(w.q.y * 0.009 + time));
  vec3 lab = paletteAt(flow);
  lab = mix(lab, uAhead, 0.5 * exp(-pow((d - 30.0) / 50.0, 2.0)));
  lab = mix(lab, uBehind, 0.5 * exp(-pow((d + 84.0) / 72.0, 2.0)));
  lab.yz *= 1.22;
  lab = mix(lab, vec3(0.99, 0.0, 0.0), 0.7 * exp(-pow((d + 8.0) / 26.0, 2.0)));
  vec3 rimLab = paletteAt(aroundA / (2.0 * PI) + time * (0.12 + 0.25 * uPulse) + inset * 0.0012);
  rimLab.yz *= 1.1;
  lab = mix(lab, rimLab, rimA / (rimA + bandA + 1e-4));
  vec3 rgb = oklabToSRGB(lab);
  if (hairA > 0.0) {
    vec3 hair = mix(oklabToSRGB(rimLab), vec3(1.0), uHairWhite * (0.5 + 0.5 * shimmer));
    rgb = (rgb * a * (1.0 - hairA) + hair * hairA) / total;
  }
  float noise = dither(gl_FragCoord.xy) * 2.0 / 255.0;
  // The colour over the screens, as the band view over the transition —
  // premultiplied, so it lies as well over the page where the canvas is clear.
  float over = clamp(total + noise, 0.0, 1.0);
  outColor = vec4(col * own * (1.0 - over) + clamp(rgb + noise, 0.0, 1.0) * over, 1.0 - (1.0 - own) * (1.0 - over));
}`,Gi=`#version 300 es
in vec3 aDot;
uniform vec2 uSize;
uniform float uPoint;
out float vA;
void main() {
  vec2 clip = vec2(aDot.x / uSize.x * 2.0 - 1.0, 1.0 - aDot.y / uSize.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
  gl_PointSize = uPoint;
  vA = aDot.z;
}`,Di=`#version 300 es
precision highp float;
in float vA;
uniform float uScale;
uniform float uPoint;
out vec4 outColor;
void main() {
  float a = fract(vA);
  float size = floor(vA) / 10.0;
  float r = length(gl_PointCoord - 0.5) * uPoint;
  float edge = size * uScale * 0.5;
  float cov = clamp(edge - r + 0.5, 0.0, 1.0);
  outColor = vec4(vec3(1.0) * a * cov, a * cov);
}`;function Or(t,e,n){let l=t.createShader(e);if(t.shaderSource(l,n),t.compileShader(l),!t.getShaderParameter(l,t.COMPILE_STATUS))throw Error(`${e===t.VERTEX_SHADER?"vertex":"fragment"} shader: ${t.isContextLost()?"context lost":t.getShaderInfoLog(l)}`);return l}function Ba(t,e,n){let l=t.createProgram();if(t.attachShader(l,Or(t,t.VERTEX_SHADER,e)),t.attachShader(l,Or(t,t.FRAGMENT_SHADER,n)),t.bindAttribLocation(l,0,"aPos"),t.bindAttribLocation(l,0,"aDot"),t.linkProgram(l),!t.getProgramParameter(l,t.LINK_STATUS))throw Error(t.getProgramInfoLog(l)||"link");let a=new Map;return{p:l,loc:(d)=>{if(!a.has(d))a.set(d,t.getUniformLocation(l,d));return a.get(d)}}}var Oi=["uC0","uC1","uC2","uR0","uR1","uR2"],qn=7;function Nr(t){let e=t;return{w:e.naturalWidth||e.videoWidth||e.displayWidth||e.width||1,h:e.naturalHeight||e.videoHeight||e.displayHeight||e.height||1}}class bo{canvas;gl;quad;dots;main;blur;copy;dot;screens={content:null,revealed:null};blank=null;sizePt={w:1,h:1};farBlur=-1;field=new Float32Array(19);dotsSize=0;pal=new Float32Array(27);palKey=null;ahead=new Float32Array(3);behind=new Float32Array(3);alpha;ok;constructor(t,e={}){this.canvas=t;this.alpha=!!e.alpha;let n=t.getContext("webgl2",{antialias:!1,premultipliedAlpha:!0,alpha:this.alpha,depth:!1,stencil:!1,preserveDrawingBuffer:!1});if(this.ok=!!n,this.gl=n,!n){this.quad=this.dots=null,this.main=this.blur=this.copy=this.dot=null;return}this.main=Ba(n,go,Bi),this.blur=Ba(n,go,Ai),this.copy=Ba(n,go,Fi),this.dot=Ba(n,Gi,Di),this.quad=n.createBuffer(),n.bindBuffer(n.ARRAY_BUFFER,this.quad),n.bufferData(n.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),n.STATIC_DRAW),this.dots=n.createBuffer()}get lost(){return!this.ok||this.gl.isContextLost()}get maxTextureSize(){return this.ok?this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE):0}has(t){return!!this.screens[t]}texture(t,e,n,l=!1){let a=this.gl,o=a.createTexture();if(a.bindTexture(a.TEXTURE_2D,o),a.pixelStorei(a.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),n)a.texImage2D(a.TEXTURE_2D,0,a.RGBA,a.RGBA,a.UNSIGNED_BYTE,n);else a.texImage2D(a.TEXTURE_2D,0,a.RGBA,t,e,0,a.RGBA,a.UNSIGNED_BYTE,null);if(a.texParameteri(a.TEXTURE_2D,a.TEXTURE_MIN_FILTER,l?a.LINEAR_MIPMAP_LINEAR:a.LINEAR),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_MAG_FILTER,a.LINEAR),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_WRAP_S,a.CLAMP_TO_EDGE),a.texParameteri(a.TEXTURE_2D,a.TEXTURE_WRAP_T,a.CLAMP_TO_EDGE),l)a.generateMipmap(a.TEXTURE_2D);return o}target(t,e){let n=this.gl,l=this.texture(t,e),a=n.createFramebuffer();return n.bindFramebuffer(n.FRAMEBUFFER,a),n.framebufferTexture2D(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,l,0),{tex:l,fb:a,w:t,h:e}}drop(t){if(!t)return;this.gl.deleteTexture(t.tex),this.gl.deleteFramebuffer(t.fb)}quadDraw(t){let e=this.gl;e.useProgram(t.p),e.bindBuffer(e.ARRAY_BUFFER,this.quad),e.enableVertexAttribArray(0),e.vertexAttribPointer(0,2,e.FLOAT,!1,0,0),e.drawArrays(e.TRIANGLE_STRIP,0,4)}blurred(t,e,n,l,a){let o=this.gl,d=e/this.sizePt.w,r=l*d,f=Math.max(1,Math.round(r/5)),u=Math.max(1,Math.round(e/f)),c=Math.max(1,Math.round(n/f)),w=a;if(!w||w.w!==u||w.h!==c)this.drop(w),w=this.target(u,c);let T=this.scratch(u,c);o.viewport(0,0,u,c),o.bindFramebuffer(o.FRAMEBUFFER,w.fb),o.activeTexture(o.TEXTURE0),o.bindTexture(o.TEXTURE_2D,t),o.useProgram(this.copy.p),o.uniform1i(this.copy.loc("uTex"),0),o.uniform1f(this.copy.loc("uLod"),Math.log2(f)),this.quadDraw(this.copy);let F=r/f;return o.useProgram(this.blur.p),o.uniform1i(this.blur.loc("uTex"),0),o.uniform1f(this.blur.loc("uSigma"),Math.max(F,0.01)),o.bindFramebuffer(o.FRAMEBUFFER,T.fb),o.bindTexture(o.TEXTURE_2D,w.tex),o.uniform2f(this.blur.loc("uStep"),1/u,0),this.quadDraw(this.blur),o.bindFramebuffer(o.FRAMEBUFFER,w.fb),o.bindTexture(o.TEXTURE_2D,T.tex),o.uniform2f(this.blur.loc("uStep"),0,1/c),this.quadDraw(this.blur),o.bindFramebuffer(o.FRAMEBUFFER,null),w}scratches=new Map;scratch(t,e){let n=`${t}x${e}`,l=this.scratches.get(n);if(!l)l=this.target(t,e),this.scratches.set(n,l);return l}setScreen(t,e,n,l,a="content"){if(!this.ok)return;let o=this.gl,{w:d,h:r}=Nr(t);this.sizePt.w=e,this.sizePt.h=n;let f=this.screens[a];if(f&&(f.w!==d||f.h!==r))this.dropScreen(f),f=null;if(!f)f={sharp:this.texture(d,r,t,!0),near:null,far:null,w:d,h:r};else o.bindTexture(o.TEXTURE_2D,f.sharp),o.pixelStorei(o.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),o.texImage2D(o.TEXTURE_2D,0,o.RGBA,o.RGBA,o.UNSIGNED_BYTE,t),o.generateMipmap(o.TEXTURE_2D);f.near=this.blurred(f.sharp,f.w,f.h,qn,f.near),f.far=this.blurred(f.sharp,f.w,f.h,Math.max(l,qn),f.far),this.screens[a]=f,this.farBlur=l}setSize(t,e){this.sizePt.w=Math.max(t,1),this.sizePt.h=Math.max(e,1)}clearScreen(t){if(!this.ok)return;this.dropScreen(this.screens[t]),this.screens[t]=null}dropScreen(t){if(!t)return;this.gl.deleteTexture(t.sharp),this.drop(t.near),this.drop(t.far)}patchScreen(t,e,n,l){if(!this.ok)return;let a=this.screens[t];if(!a)return;let{w:o,h:d}=Nr(e);if(n<0||l<0||n+o>a.w||l+d>a.h)return;let r=this.gl;r.bindTexture(r.TEXTURE_2D,a.sharp),r.pixelStorei(r.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),r.texSubImage2D(r.TEXTURE_2D,0,n,l,r.RGBA,r.UNSIGNED_BYTE,e),r.generateMipmap(r.TEXTURE_2D)}reblur(t){if(!this.ok)return;let e=this.screens[t];if(!e)return;e.near=this.blurred(e.sharp,e.w,e.h,qn,e.near),e.far=this.blurred(e.sharp,e.w,e.h,Math.max(this.farBlur,qn),e.far)}setBlur(t){if(!this.ok||t===this.farBlur)return;this.farBlur=t;for(let e of[this.screens.content,this.screens.revealed])if(e)e.far=this.blurred(e.sharp,e.w,e.h,Math.max(t,qn),e.far)}clear(){if(!this.ok)return;let t=this.gl;t.bindFramebuffer(t.FRAMEBUFFER,null),t.viewport(0,0,this.canvas.width,this.canvas.height),t.clearColor(0,0,0,0),t.clear(t.COLOR_BUFFER_BIT)}blankTexture(){if(!this.blank){let t=this.gl;this.blank=t.createTexture(),t.bindTexture(t.TEXTURE_2D,this.blank),t.texImage2D(t.TEXTURE_2D,0,t.RGBA,1,1,0,t.RGBA,t.UNSIGNED_BYTE,new Uint8Array(4)),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,t.NEAREST),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.NEAREST)}return this.blank}render(t,e,n,l,a={}){if(!this.ok)return;let o=this.screens.content;if(!o&&!this.alpha)return;if(!t&&this.alpha){this.clear();return}let d=a.same?o:this.screens.revealed??o,r=this.gl,f=this.canvas.width,u=this.canvas.height;r.bindFramebuffer(r.FRAMEBUFFER,null),r.viewport(0,0,f,u),r.disable(r.BLEND);let c=this.main;r.useProgram(c.p);let w=o?null:this.blankTexture();for(let y=0;y<6;y++){let D=y<3?o:d,A=!D?w:y%3===0?D.sharp:y%3===1?D.near.tex:D.far.tex;r.activeTexture(r.TEXTURE0+y),r.bindTexture(r.TEXTURE_2D,A),r.uniform1i(c.loc(Oi[y]),y)}r.uniform2f(c.loc("uSize"),this.sizePt.w,this.sizePt.h),r.uniform2f(c.loc("uPx"),f,u);let T=!!t;if(r.uniform1i(c.loc("uLive"),T?1:0),!t){r.uniform1i(c.loc("uRevealed"),0),this.quadDraw(c);return}let F=o?Math.min(Math.max(a.gain??1,0),1):0,k=t.energy*F,V=t.gravity*F,P=this.field;P[0]=t.ox,P[1]=t.oy,P[2]=t.spine,P[3]=t.radius,P[4]=t.squash,P[5]=t.time,P[6]=k,P[7]=t.swell,P[8]=t.width,P[9]=t.height,P[10]=V,P[11]=t.glow,P[12]=t.clearRadius,P[13]=t.rim,P[14]=t.tilt,P[15]=t.ring?1:0,P[16]=t.hold,P[17]=t.launched?1:0,P[18]=t.hairClearRadius,r.uniform1fv(c.loc("uF"),P);let _=k>0;r.uniform1i(c.loc("uContent"),t.hasCleared?0:1),r.uniform1i(c.loc("uRevealed"),t.launched?1:0),r.uniform1i(c.loc("uLens"),_||V>0?1:0),r.uniform1i(c.loc("uSame"),a.same||d===o?1:0),r.uniform1i(c.loc("uRound"),a.round?1:0),r.uniform1f(c.loc("uFloor"),Math.min(Math.max(a.floor??(this.alpha?0:1),0),1)),r.uniform1f(c.loc("uRelease"),Math.max(a.release??0,0)),r.uniform1f(c.loc("uAmplitude"),e.amplitude),r.uniform1f(c.loc("uLensWidth"),e.lensWidth),r.uniform1f(c.loc("uAberration"),e.aberration),r.uniform1f(c.loc("uBlur"),_?Math.max(e.blur,qn):0),r.uniform1f(c.loc("uBlurAhead"),e.blurAhead),r.uniform1f(c.loc("uBlurBehind"),e.blurBehind),r.uniform1f(c.loc("uNear"),qn);let x=Math.min(e.palette.colors.length,9);if(this.palKey!==e.palette){this.palKey=e.palette;for(let y=0;y<x;y++)this.pal.set(Fa(e.palette.colors[y]),y*3);this.ahead.set(Fa(e.palette.ahead)),this.behind.set(Fa(e.palette.behind))}if(r.uniform3fv(c.loc("uPal"),this.pal),r.uniform1i(c.loc("uPalCount"),Math.max(x,1)),r.uniform3fv(c.loc("uAhead"),this.ahead),r.uniform3fv(c.loc("uBehind"),this.behind),r.uniform1f(c.loc("uLead"),e.lead),r.uniform1f(c.loc("uTail"),e.tail),r.uniform1f(c.loc("uStrength"),e.strength),r.uniform1f(c.loc("uRimWidth"),e.rimWidth),r.uniform1f(c.loc("uRimSoftness"),e.rimSoftness),r.uniform1f(c.loc("uCorner"),e.cornerRadius),r.uniform1f(c.loc("uUneven"),e.rimUnevenness),r.uniform1f(c.loc("uPulse"),e.rimPulse),r.uniform1f(c.loc("uHairW"),e.hairlineWidth),r.uniform1f(c.loc("uHairO"),e.hairlineOpacity),r.uniform1f(c.loc("uHairWhite"),e.hairlineWhite),r.uniform3fv(c.loc("uLumps"),n),this.quadDraw(c),l&&l.count>0){let y=this.dot;r.enable(r.BLEND),r.blendFunc(r.ONE,r.ONE_MINUS_SRC_ALPHA),r.useProgram(y.p),r.uniform2f(y.loc("uSize"),this.sizePt.w,this.sizePt.h);let D=f/this.sizePt.w;if(r.uniform1f(y.loc("uScale"),D),r.uniform1f(y.loc("uPoint"),Math.ceil((e.particleSize+1)*D)+2),r.bindBuffer(r.ARRAY_BUFFER,this.dots),this.dotsSize<l.data.length)r.bufferData(r.ARRAY_BUFFER,l.data.byteLength,r.DYNAMIC_DRAW),this.dotsSize=l.data.length;r.bufferSubData(r.ARRAY_BUFFER,0,l.data,0,l.count*3),r.enableVertexAttribArray(0),r.vertexAttribPointer(0,3,r.FLOAT,!1,0,0),r.drawArrays(r.POINTS,0,l.count),r.disable(r.BLEND)}}prime(t,e,n,l,a={}){if(!this.ok)return;let o=this.gl;o.enable(o.SCISSOR_TEST),o.scissor(0,0,1,1),this.render(t,e,n,l,a),o.disable(o.SCISSOR_TEST),this.clear()}dispose(){if(!this.ok)return;let t=this.gl;if(this.dropScreen(this.screens.content),this.dropScreen(this.screens.revealed),this.screens={content:null,revealed:null},this.blank)t.deleteTexture(this.blank);this.blank=null;for(let e of this.scratches.values())this.drop(e);this.scratches.clear();for(let e of[this.main,this.blur,this.copy,this.dot])t.deleteProgram(e.p);t.deleteBuffer(this.quad),t.deleteBuffer(this.dots)}}var Ni=["top","bottom","left","right","center"],_r={look:"wave",wave:{},letGo:240,from:"top",colors:null,edge:0,tones:1,soft:0,dusk:0,wake:600,line:30,dots:0.5,linger:0.5,drag:0.2,dragCurve:3,dragHaze:1,warm:3000,gather:1500,hold:1.35,strike:1.8,sink:0,beat:0,snap:700,ripple:1,rippleRun:900,release:1200,run:1700,ramp:140,peek:0.08,tight:15,curve:0.4,alpha:1.1,brightness:1.8,dim:1.8,swell:0.3,palette:{a:[0.3868,0.4775,0.9051],b:[0.3987,0.2431,0.0931],c:[0.5,0.5,0.5],d:[0.4333,0.0268,0.7671]}},zi=`
html[data-sweep] { view-transition-name: root !important; }
html[data-sweep] [data-sweep-unnamed] { view-transition-name: none !important; }
html[data-sweep] [data-glass-gather] { view-transition-name: sweep-lean !important; }
html[data-sweep] [data-sweep-band] { view-transition-name: sweep-band !important; }
html[data-sweep] [data-sweep-kept] { view-transition-name: sweep-keep !important; }
@keyframes sweep-hold { from { opacity: 1; } to { opacity: 1; } }
html[data-sweep]::view-transition { pointer-events: none; }
html[data-sweep]::view-transition-group(*) { animation: sweep-hold 86400s linear both; }
html[data-sweep]::view-transition-image-pair(*) { isolation: auto; }
html[data-sweep]::view-transition-old(*),
html[data-sweep]::view-transition-new(*) { animation: none; mix-blend-mode: normal; opacity: 1; }
html[data-sweep]::view-transition-old(root) { z-index: 2; }
html[data-sweep]::view-transition-new(root) { z-index: 1; }
html[data-sweep]::view-transition-group(sweep-lean) { z-index: 2147483645; }
html[data-sweep]::view-transition-group(sweep-band) { z-index: 2147483646; }
html[data-sweep]::view-transition-group(sweep-keep) { z-index: 2147483647; }
html[data-sweep]::view-transition-old(sweep-lean),
html[data-sweep]::view-transition-old(sweep-band),
html[data-sweep]::view-transition-old(sweep-keep) { display: none; }
html[data-sweep]::view-transition-old(sweep-keep):only-child { display: block; }
`,Ir=200,Da=["pointerdown","wheel","keydown"],_i=`
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`,Ii=`
precision mediump float;
uniform vec2  uRes;
uniform float uTime;
uniform float uProgress;    // 0..1 along the travel
uniform float uAlpha;
uniform float uTight;
uniform vec2  uTravel;      // where the crest starts and ends, in screens from the side it leaves
uniform float uFrom;        // 0 top, 1 bottom, 2 left, 3 right, 4 a ring from uOrigin
uniform vec2  uOrigin;      // where the ring opens, in pixels from the top left corner
uniform float uEdge;        // how far in from the edges its colour is left, in pixels (0: none)
uniform float uWake;        // how long the wake behind the front is, in pixels (0: a crest)
uniform float uLine;        // how thick the pale line at the front is, in pixels
uniform float uDots;        // how many specks of light the wake carries, 0..1
uniform float uDpr;
uniform float uLinger;      // how far past an edge the front is when its colour has gone, in screens
uniform vec4  uUnder;       // what a ring comes out from under: its centre and half size, in pixels (no size: nothing)
uniform float uUnderR;      // its corner radius, in pixels
uniform float uUnderA;      // 0..1, how much of it is still kept clear of the band
uniform float uDusk;        // 0..1, how much the page away from uOrigin darkens (while it leans in)
uniform float uTones;       // how far the colours run across the band and along it
uniform float uStops;       // 1: four colours of its own, 0: the palette
uniform vec3  uC0;
uniform vec3  uC1;
uniform vec3  uC2;
uniform vec3  uC3;
uniform float uHue;
uniform float uBrightness;
uniform float uSwell;
uniform float uCurve;       // how far the ends trail the middle, in screen heights
uniform float uCenter;      // where the curve centres, 0..1 across
uniform vec3  uPalA;
uniform vec3  uPalB;
uniform vec3  uPalC;
uniform vec3  uPalD;

#define PI 3.14159265359

vec3 pal(float t) {
  if (uStops < 0.5) return uPalA + uPalB * cos(2.0 * PI * (uPalC * t + uPalD));
  // Four colours in a ring, each run into the next.
  float f = fract(t) * 4.0;
  float k = smoothstep(0.0, 1.0, fract(f));
  if (f < 1.0) return mix(uC0, uC1, k);
  if (f < 2.0) return mix(uC1, uC2, k);
  if (f < 3.0) return mix(uC2, uC3, k);
  return mix(uC3, uC0, k);
}

// The page under the band darkens a little while it leans in, least at the point it leans towards.
vec4 dusked(vec4 c) {
  if (uDusk <= 0.0) return c;
  vec2 at = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  float near = exp(-distance(at, uOrigin) / (0.45 * min(uRes.x, uRes.y)));
  return vec4(c.rgb, c.a + (1.0 - c.a) * uDusk * (1.0 - near));
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 s = vec2(uv.x, 1.0 - uv.y);   // from the top left corner
  // What a ring comes out from under is left clear: the band is drawn around it, not over it.
  float clear = 1.0;
  if (uUnder.z > 0.0) {
    vec2 q = abs(s * uRes - uUnder.xy) - uUnder.zw + uUnderR;
    float edge = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uUnderR;
    clear = mix(1.0, smoothstep(-0.5 * uDpr, 0.5 * uDpr, edge), uUnderA);
  }
  float pos = uTravel.x + uProgress * (uTravel.y - uTravel.x);
  float cross = s.x;
  float unit = uRes.y;   // what d is measured in, in pixels
  float d;
  if (uFrom > 3.5) {
    // A ring: how far out from where it opened, in screen heights.
    d = distance(s * uRes, uOrigin) / uRes.y - pos;
  } else {
    // A band: away from the side it leaves, down the screen from the top.
    bool sideways = uFrom > 1.5;
    float axis = sideways ? s.x : s.y;
    if (sideways) cross = s.y;
    if (mod(uFrom, 2.0) > 0.5) axis = 1.0 - axis;
    float shape = sideways ? uRes.x / uRes.y : uRes.y / uRes.x;
    if (sideways) unit = uRes.x;

    // The ends trail the middle on a parabola.
    float c = (cross - uCenter) / 0.5;
    float cc = clamp(c, -1.0, 1.0);
    d = axis - pos + uCurve * cc * cc;
    // Measured square to the band, not along its travel: its slanted ends would come out thinner.
    // Past the end of the curve (a band centred on something near a side of the screen runs
    // straight from there on) the measure is let go over a quarter of the screen, not at once:
    // the band would change its width along a line.
    float bend = 2.0 * uCurve * cc / 0.5 * (1.0 - smoothstep(1.0, 1.5, abs(c))) * shape;
    d /= sqrt(1.0 + bend * bend);
  }
  if (uWake > 0.5 && uStops > 0.5) {
    // A front with a wake. From the front back: a pale line, the light colour, the vivid one,
    // then the deep one thinning out; ahead of it, a faint dark haze.
    float far = d * unit;
    vec2 at = s * uRes;
    float turn = uFrom > 3.5 ? atan(at.y - uOrigin.y, at.x - uOrigin.x) / (2.0 * PI) : cross;
    float uneven = 1.0 + uTones * (sin(turn * 2.0 * PI * 3.0 + uTime * 0.6) * 0.18 + sin(turn * 2.0 * PI * 7.0 - uTime * 0.4) * 0.08);
    float b = max(-far, 0.0) / (uWake * uneven);
    float a = max(far, 0.0) / (uWake * 0.3);
    vec3 wakeCol = b < 0.07 ? mix(uC3, uC2, b / 0.07) : b < 0.22 ? mix(uC2, uC1, (b - 0.07) / 0.15) : mix(uC1, uC0, clamp((b - 0.22) / 0.4, 0.0, 1.0));
    float wakeA = step(far, 0.0) * min(0.9 * exp(-b * 4.5) + 0.35 * (1.0 - smoothstep(0.35, 1.0, b)), 1.0);
    float hazeA = step(0.0, far) * 0.45 * exp(-a * a * 1.6);
    vec3 rgb = uC0 * 0.45 * hazeA + wakeCol * wakeA;
    float alpha = hazeA + wakeA;

    // Specks of light in the wake, each in a cell of its own, coming and going.
    vec2 cell = floor(at / (16.0 * uDpr));
    float h = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
    vec2 spot = (cell + 0.2 + 0.6 * vec2(fract(h * 17.0), fract(h * 71.0))) * 16.0 * uDpr;
    float speck = step(1.0 - uDots * 0.35, h) * (1.0 - smoothstep(0.5 * uDpr, 1.5 * uDpr, distance(at, spot)));
    speck *= (0.5 + 0.5 * sin(uTime * 3.0 + h * 40.0)) * step(far, 0.0) * (1.0 - smoothstep(0.1, 1.0, b));
    rgb = rgb * (1.0 - speck) + vec3(speck);
    alpha = alpha * (1.0 - speck) + speck;

    // The colour it leaves on the edges of the screen: pale as it arrives, then vivid, then deep, then gone.
    float behindIt = max(-d, 0.0);
    float inset = min(min(at.x, uRes.x - at.x), min(at.y, uRes.y - at.y)) / max(uEdge, 1.0);
    float age = clamp(behindIt / uLinger, 0.0, 1.0);
    vec3 rimCol = age < 0.12 ? mix(uC3, uC2, age / 0.12) : age < 0.4 ? mix(uC2, uC1, (age - 0.12) / 0.28) : mix(uC1, uC0, (age - 0.4) / 0.6);
    rimCol = mix(rimCol, uC0, clamp(inset * 0.6, 0.0, 1.0));
    float rimA = exp(-inset * inset) * smoothstep(0.0, 0.04, behindIt) * (1.0 - smoothstep(0.55, 1.0, age)) * step(0.5, uEdge);
    rgb = rgb * (1.0 - rimA) + rimCol * rimA;
    alpha = alpha * (1.0 - rimA) + rimA;

    // The line at the front, over all of it.
    float line = 0.85 * exp(-far * far / (uLine * uLine));
    rgb = rgb * (1.0 - line) + mix(uC3, vec3(1.0), 0.6) * line;
    alpha = alpha * (1.0 - line) + line;

    float k = min(uAlpha, 1.0);
    gl_FragColor = dusked(vec4(rgb * uBrightness * k, alpha * k) * clear);
    return;
  }

  float band = exp(-d * d * uTight);

  // The slope of the crest, as if it stood up from the page: the colours turn with it.
  float slope = -2.0 * d * uTight * band;
  vec3 N = normalize(vec3(0.0, -slope * 0.18, 1.0));

  // A short, faint wake behind the crest, and a halo while it is mid-screen.
  float behind = max(-d, 0.0);
  float trail = smoothstep(0.0, 0.08, behind) * (1.0 - smoothstep(0.12, 0.65, behind)) * 0.10;
  float halo = exp(-d * d * 2.5) * 0.05 * 4.0 * uProgress * (1.0 - uProgress);
  // The colour it leaves on the edges of the screen, where it has passed.
  vec2 px = s * uRes;
  float inset = min(min(px.x, uRes.x - px.x), min(px.y, uRes.y - px.y)) / max(uEdge, 1.0);
  float rim = exp(-inset * inset) * smoothstep(0.0, 0.12, behind) * step(0.5, uEdge);
  float intensity = clamp(max(band, trail) + halo * (1.0 - band) + rim, 0.0, 1.0);

  float ripple = sin(cross * 12.0 + uv.y * 3.0 + uTime * 0.40) * 0.015;
  float t = N.y * 0.08 + uv.y * 0.90 + cross * 0.16 + ripple + uHue + uTime * 0.04;
  // Several tones at once: the colours run across the band, front to back, and drift along it.
  float along = uFrom > 3.5 ? atan(s.y * uRes.y - uOrigin.y, s.x * uRes.x - uOrigin.x) / (2.0 * PI) : cross;
  t += uTones * (d * 2.4 + sin(along * 2.0 * PI * 2.0 + uTime * 0.30) * 0.14 + sin(along * 2.0 * PI * 5.0 - uTime * 0.22) * 0.06);
  // Neighbouring hues run into one another instead of standing in lanes (less so with tones on: they would run into one).
  float near = mix(0.18, 0.05, clamp(uTones, 0.0, 1.0));
  vec3 col = (pal(t) * 0.50 + pal(t - near) * 0.25 + pal(t + near) * 0.25) * uBrightness;

  vec3 H = normalize(normalize(vec3(0.35, 0.55, 0.9)) + vec3(0.0, 0.0, 1.0));
  float fresnel = pow(1.0 - clamp(N.z, 0.0, 1.0), 3.0);
  float spec = pow(clamp(dot(N, H), 0.0, 1.0), 80.0);

  // Weaker as it comes on and as it leaves the screen.
  float entry = mix(0.2, 1.0, 4.0 * uProgress * (1.0 - uProgress));
  float bodyA = intensity * uAlpha * entry;
  float high = band * uAlpha * entry * uSwell;
  vec3 emit = (col * fresnel * 0.55 + vec3(spec) * 1.1) * high;
  gl_FragColor = dusked(vec4(col * bodyA + emit, min(bodyA + (fresnel * 0.4 + spec * 0.9) * high, 1.0)) * clear);
}`,ta;function Wi(){if(ta!==void 0)return ta;ta=null;let t=document.createElement("canvas"),e=t.getContext("webgl",{alpha:!0,antialias:!1,premultipliedAlpha:!0});if(!e)return null;let n=(f,u)=>{let c=e.createShader(f);if(!c)return null;return e.shaderSource(c,u),e.compileShader(c),c},l=n(e.VERTEX_SHADER,_i),a=n(e.FRAGMENT_SHADER,Ii),o=e.createProgram();if(!l||!a||!o)return null;if(e.attachShader(o,l),e.attachShader(o,a),e.linkProgram(o),!e.getProgramParameter(o,e.LINK_STATUS))return console.warn("[sweep] the band shader failed to compile",e.getShaderInfoLog(a)),null;e.useProgram(o),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),e.STATIC_DRAW);let d=e.getAttribLocation(o,"a");e.enableVertexAttribArray(d),e.vertexAttribPointer(d,2,e.FLOAT,!1,0,0);let r={};for(let f of["uRes","uTime","uProgress","uAlpha","uTight","uTravel","uHue","uBrightness","uSwell","uCurve","uCenter","uFrom","uOrigin","uEdge","uWake","uLine","uDots","uDpr","uLinger","uUnder","uUnderR","uUnderA","uDusk","uTones","uStops","uC0","uC1","uC2","uC3","uPalA","uPalB","uPalC","uPalD"])r[f]=e.getUniformLocation(o,f);return t.setAttribute("aria-hidden","true"),t.setAttribute("data-glass-skip",""),t.setAttribute("data-sweep-band",""),t.style.cssText="position:fixed;left:0;top:0;z-index:2147483000;pointer-events:none;margin:0",t.addEventListener("webglcontextlost",()=>{t.remove(),ta=void 0}),Wr(),ta={canvas:t,gl:e,at:r,hue:Math.random()*0.4,born:performance.now()},ta}function Wr(){if(document.querySelector("style[data-sweep-css]"))return;let t=document.createElement("style");t.setAttribute("data-sweep-css",""),t.textContent=zi,document.head.appendChild(t)}function Oa(t){let e=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_ELEMENT),n=e.nextNode();while(n){let l=!0;if(!t.has(n)&&!n.hasAttribute("data-glass-gather")&&!n.hasAttribute("data-sweep-band")){let a=getComputedStyle(n),o=a.getPropertyValue("view-transition-name");if(o&&o!=="none")n.setAttribute("data-sweep-unnamed",""),t.add(n);l=a.display!=="none"}n=l?e.nextNode():Hi(e)}}function Hi(t){do if(t.nextSibling())return t.currentNode;while(t.parentNode());return null}function Hr(t){for(let e of t)e.removeAttribute("data-sweep-unnamed");t.clear()}var ha,Ui=334836,Xi=9000000,$i={anticipation:0,pull:0,inhale:0,gatherGlow:0,gatherDots:0};function qi(){if(ha!==void 0)return ha;ha=null;let t=document.createElement("canvas"),e=new bo(t,{alpha:!0});if(!e.ok)return null;t.setAttribute("aria-hidden","true"),t.setAttribute("data-glass-skip",""),t.setAttribute("data-sweep-band",""),t.style.cssText="position:fixed;left:0;top:0;z-index:2147483000;pointer-events:none;margin:0";let n=()=>{let a=document.createElement("canvas");return a.setAttribute("aria-hidden","true"),a.setAttribute("data-glass-skip",""),a.style.cssText="position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none",a},l={canvas:t,renderer:e,pictures:[n(),n()],cut:null};t.addEventListener("webglcontextlost",()=>{t.remove();for(let a of l.pictures)a.remove();ha=void 0}),Wr();try{let a=document.createElement("style");a.setAttribute("data-sweep-cut",""),document.head.appendChild(a);let o=a.sheet;if(o)o.insertRule("html[data-sweep]::view-transition-old(root) {}",0),o.insertRule("html[data-sweep]::view-transition-new(sweep-lean) {}",1),l.cut=[o.cssRules[0],o.cssRules[1]]}catch{}return ha=l,l}var Vi=(t)=>{let[e,n,l]=Xr(t);return[e*255,n*255,l*255]},Ga=(t,e,n)=>[t[0]+(e[0]-t[0])*n,t[1]+(e[1]-t[1])*n,t[2]+(e[2]-t[2])*n];function Yi(t,e){if(t){let[l,a,o,d]=[0,1,2,3].map((r)=>Vi(t[r%t.length]));return{colors:[a,o,l,d,a,Ga(o,d,0.5),Ga(a,l,0.5)],ahead:d,behind:l}}let n=(l)=>[0,1,2].map((a)=>H(e.a[a]+e.b[a]*Math.cos(2*Math.PI*(e.c[a]*l+e.d[a])))*255);return{colors:[0,1,2,3,4,5,6].map((l)=>n(l/7)),ahead:Ga(n(0.2),[255,255,255],0.45),behind:Ga(n(0.7),[0,0,0],0.3)}}function Ki({point:t,keep:e,under:n,span:l,above:a,work:o,change:d,S:r,from:f,colors:u,taken:c,engine:w,w:T}){Vn=!0;let F=e instanceof HTMLElement?e:null,k=F?.contains(document.activeElement)?document.activeElement:null;if(F)F.inert=!0;let V=()=>{if(!F||!F.inert)return;if(F.inert=!1,k?.isConnected&&document.activeElement===document.body)k.focus({preventScroll:!0})},{canvas:P,renderer:_,pictures:x}=T,y=document.documentElement,D=innerWidth,A=innerHeight,Q=c?.lean.canvas.isConnected?c:null,re=Q?Q.lean:qr(t,l,e,a),ie=Q?.gather??0,he=Q?.haze??0,Pe=Vr(e,t,r.sink,ie),p=()=>r.beat>0?na(r.beat):void 0,C=f==="center",v=C?"center":f==="left"||f==="right"?"horizontal":"vertical",B=f==="right",G=f==="top",X=H(Math.sqrt(D*A/Ui),0.6,2.2),q=D/X,j=A/X,O=Pr(v),le=O;for(let[W,xe]of Object.entries({...$i,...r.wave}))if(typeof xe==="number"&&Number.isFinite(xe))le[W]=xe;O.palette=Yi(u,r.palette),O.cornerRadius=0,O.hairlineWidth/=Math.sqrt(X),O.particleSize/=Math.sqrt(X);let Ie=fo(O),He=Gr(O),J={data:new Float32Array(He.length*3),count:0},ge=po(),Re={x:0,y:0,a:0},L=C&&n?.isConnected?n.getBoundingClientRect():null,Ae=B?D-t.x:t.x,Fe=G?A-t.y:t.y,ke;if(C)ke=L&&L.width>0?{x:L.left,y:L.top,w:L.width,h:L.height}:{x:Ae-29*X,y:Fe-29*X,w:58*X,h:58*X};else if(v==="horizontal"){let W=Math.min(A*0.5,240*X);ke={x:-20*X,y:Fe-W/2,w:40*X,h:W}}else{let W=Math.min(D-48*X,345*X);ke={x:Ae-W/2,y:A-20*X,w:W,h:40*X}}let nt={x:ke.x/X,y:ke.y/X,w:ke.w/X,h:ke.h/X},Ne=Math.min(2,devicePixelRatio||1,Math.sqrt(Xi/(D*A))),rt=Math.max(1,Math.round(D*Ne)),yt=Math.max(1,Math.round(A*Ne)),I=(W)=>W.hasAttribute("data-glass-skip")||W===e,Tt=(W,xe)=>{let we=x[W];if(!we.isConnected)document.body.appendChild(we);if(we.width!==rt||we.height!==yt)we.width=rt,we.height=yt;let Me=we.getContext("2d");if(!Me)return!1;return Me.setTransform(B?-Ne:Ne,0,0,G?-Ne:Ne,B?rt:0,G?yt:0),Me.globalAlpha=1,Me.fillStyle=En(document.body),Me.fillRect(0,0,D,A),Ln(Me,document.body,{origin:{left:0,top:0},region:{left:0,top:0,right:D,bottom:A},skip:I}),_.setScreen(we,q,j,O.blur,xe),!0};P.width=rt,P.height=yt,P.style.width=`${D}px`,P.style.height=`${A}px`,P.style.transform=B||G?`scale(${B?-1:1}, ${G?-1:1})`:"",_.clear();let at=(W=0,xe=0)=>{let we=ge.radius-ea;if(we<=0)return"none";let Me=[],ft=(Be,Ee)=>Me.push(`${(Be-W).toFixed(1)}px ${(Ee-xe).toFixed(1)}px`);for(let[Be,Ee]of[[-0.02,-0.02],[1.02,-0.02],[1.02,1.02],[-0.02,1.02],[-0.02,-0.02]])ft(Be*D,Ee*A);let ct=Math.cos(ge.tilt),Xe=Math.sin(ge.tilt);for(let Be=0;Be<=56;Be++){let Ee=Be/56*Math.PI*2,Rt=((Math.cos(Ee)>=0?ge.spine:-ge.spine)+we*Math.cos(Ee))/ge.squash,jt=we*Math.sin(Ee),un=(ge.ox+ct*Rt-Xe*jt)*X,hn=(ge.oy+Xe*Rt+ct*jt)*X;ft(B?D-un:un,G?A-hn:hn)}return`polygon(evenodd, ${Me.join(", ")})`},Ct=ea+O.swell+12,qe="waiting",Le=performance.now(),Ke=0,K=0,be=0,ce=1,me={gather:ie,haze:he},We=!1,Qe=null,Ue=null,Ze=new Set,Ve=()=>{for(let W of T.cut??[])W.style.clipPath=""},Oe=()=>{let W=!!Qe&&!ge.hasCleared;if(Qe?.skipTransition(),re?.end(),re=null,V(),W&&We)We=!1,Tt(1,"content")},it=(W)=>{if(Oe(),W instanceof PointerEvent&&W.isPrimary&&W.button===0)$r(W)},Pt=()=>{Qe=null,Ue?.cancel(),Ue=null,Ve();for(let W of Da)removeEventListener(W,it,!0);if(y.removeAttribute("data-sweep"),Hr(Ze),e?.removeAttribute("data-sweep-kept"),qe==="run")Oe()},bt=()=>{be=performance.now(),ce=me.gather,qe="run"},en=(W)=>W.catch(()=>{}).then(()=>{Oe(),We=!1,Tt(0,"content"),requestAnimationFrame(bt)}),At=()=>{if(qe="turn",re?.still(),Tt(0,"content"),document.body.appendChild(P),Oa(Ze),y.setAttribute("data-sweep",""),L)e?.setAttribute("data-sweep-kept","");let W=Promise.resolve(),xe=!1,we=document.startViewTransition(async()=>{if(W=Promise.resolve().then(d),xe=!await Promise.race([W.then(()=>!0,()=>!0),na(Ir).then(()=>!1)]),!xe)We=Tt(1,"revealed"),Oa(Ze)});Qe=we,we.finished.catch(()=>{}).then(Pt),we.ready.then(()=>{if(xe){we.skipTransition(),en(W);return}if(L)try{Ue=y.animate({opacity:[1,0]},{duration:1000,fill:"both",easing:"linear",pseudoElement:"::view-transition-old(sweep-keep)"}),Ue.pause()}catch{}for(let Me of Da)addEventListener(Me,it,{capture:!0,passive:!0});bt()},()=>void en(W))},Nt=()=>{if(re?.end(),re=null,Pe.end(),Qe?.skipTransition(),Ve(),!_.lost)_.clear();P.remove(),Vn=!1,V()};Promise.all([o,na(r.gather)]).then(p).then(()=>{Ke=performance.now(),K=me.gather,qe="snap"},Nt);let Xt=L?Math.max(...[L.left,L.right].flatMap((W)=>[L.top,L.bottom].map((xe)=>Math.hypot(W-(L.left+L.width/2),xe-(L.top+L.height/2))))):0;return w.drive(()=>{if(!Vn)return!1;let W=performance.now(),{gather:xe,haze:we}=me;if(qe==="waiting"||qe==="snap"){let Me=H((W-Le)/(r.gather+r.beat));if(xe=ie+Math.max(0,r.hold-ie)*bn(Me)*Me,we=he,qe==="snap"){let ft=Math.max(r.strike,K),ct=ft>0?r.snap*(1-K/ft):0,Xe=ct>0?H((W-Ke)/ct):1;if(xe=K+(ft-K)*Ur(Xe),we=he+(1-he)*bn(Xe),Xe>=1)return me={gather:xe,haze:we},re?.lean(xe,we),Pe.to(xe),At(),!0}}else if(qe==="run"){if(_.lost)return Nt(),!1;let Me=W-be,ft=H(Me/(Ie*1000)),ct=Math.max(0,1-Me/Math.max(1,r.letGo))**2;if(xe=ce*ct,we=Math.min(1,ce)*ct,ft>=1)return Nt(),!1;if(Fr(ft,nt,q,j,O,null,ge),Qe){if(ge.hasCleared)Oe();else if(T.cut){T.cut[0].style.clipPath=at();let Be=re?.canvas.getBoundingClientRect();T.cut[1].style.clipPath=Be?at(Be.left,Be.top):""}if(Ue)Ue.currentTime=bn(H((ge.radius*X-Xt-24)/(0.3*A)))*1000}let Xe=0;for(let Be of He){if(Dr(Be,ge,nt,O,Re),Re.a<=0.002)continue;J.data[Xe*3]=Re.x,J.data[Xe*3+1]=Re.y,J.data[Xe*3+2]=Math.floor(Be.size*10)+Math.min(Re.a,0.999),Xe++}J.count=Xe,_.setSize(q,j),_.setBlur(O.blur),_.render(ge,O,Br(ft*Ie,q,j,0,O.rimPulse),J,{floor:0,gain:1,round:!0,same:!We,release:We?Ct:0})}return me={gather:xe,haze:we},re?.lean(xe,we),Pe.to(xe),!0}),!0}var bn=(t)=>t*t*(3-2*t),Ur=(t)=>1-(1-t)**3,Xr=(t)=>{let e=t.replace("#",""),n=parseInt(e.length===3?e.replace(/./g,"$&$&"):e,16)||0;return[(n>>16)/255,(n>>8&255)/255,(n&255)/255]},na=(t)=>new Promise((e)=>setTimeout(e,t));function $r(t){let e=(a)=>{if(l(),a.target!==document.documentElement)return;let o=document.elementFromPoint(t.clientX,t.clientY);if(!(o instanceof HTMLElement)||o===document.documentElement)return;a.stopImmediatePropagation(),o.closest("a[href], button, input, select, textarea, summary, [tabindex]")?.focus({preventScroll:!0}),o.click()},n=setTimeout(()=>l(),1500),l=()=>{clearTimeout(n),removeEventListener("click",e,!0)};addEventListener("click",e,!0)}function ji({zone:t,along:e,lag:n,center:l,sideways:a,far:o}){let f=n+t,u=Math.ceil((f+t+1.5*e)/4),c=u*4,w=document.createElement("canvas");w.width=a?u:96,w.height=a?96:u;let T=w.getContext("2d");if(!T)return null;let F=T.createImageData(w.width,w.height);for(let P=0;P<96;P++){let _=H(((P+0.5)/96-l)/0.5,-1,1),x=f-n*_*_;for(let y=0;y<u;y++){let D=H(((y+0.5)*4-x+t)/(2*t)),A=o?u-1-y:y;F.data[(a?P*w.width+A:A*w.width+P)*4+3]=Math.round(255*D*D*(3-2*D))}}T.putImageData(F,0,0);let k=w.toDataURL("image/png"),V=new Image;return V.src=k,V.decode?.().catch(()=>{}),{url:k,length:c,crest:f,read:V}}var Vn=!1,Ji=()=>typeof document<"u"&&!document.hidden&&typeof document.startViewTransition==="function"&&!matchMedia("(prefers-reduced-motion: reduce)").matches,qr=(t,e,n,l)=>Rr(t,{span:e??Math.min(innerWidth,innerHeight),keep:n,above:l,skip:n&&((a)=>a===n)});function Vr(t,e,n,l){let a=n>0&&t instanceof HTMLElement?t:null;if(!a)return{to:(r)=>{},end:()=>{}};let o=a.getBoundingClientRect(),d={origin:a.style.transformOrigin,transform:a.style.transform};return a.style.transformOrigin=`${e.x-o.left}px ${e.y-o.top}px`,{to:(r)=>void(a.style.transform=`scale(${(1/(1+n*rn.pull*Math.max(0,r-l))).toFixed(4)})`),end:()=>{a.style.transformOrigin=d.origin,a.style.transform=d.transform}}}var zr=null;function Yr({at:t,keep:e,under:n=e,span:l,above:a,tune:o,work:d,change:r,...f}){let u={..._r,...o},c=f.from??u.from,w=f.colors!==void 0?f.colors:u.colors,T=zr;zr=null;let F=Ji()&&!Vn?dn():null,k=F&&(f.look??u.look)==="wave"?qi():null;if(F&&k)return Ki({point:t,keep:e,under:n,span:l,above:a,work:d,change:r,S:u,from:c,colors:w?.length?w:null,taken:T,engine:F,w:k});let V=F&&Wi();if(!F||!V)return T?.lean.end(),!1;Vn=!0;let P=e instanceof HTMLElement?e:null,_=P?.contains(document.activeElement)?document.activeElement:null;if(P)P.inert=!0;let{canvas:x,gl:y,at:D}=V,A=document.documentElement,Q=innerWidth,re=innerHeight,ie=Math.min(2,devicePixelRatio||1),he=T?.lean.canvas.isConnected?T:null,Pe=he?he.lean:qr(t,l,e,a),p=he?.gather??0,C=he?.haze??0,v=Vr(e,t,u.sink,p),B=()=>u.beat>0?na(u.beat):void 0,G=w?.length?w:null,X=c==="center",q=c==="left"||c==="right",j=c==="bottom"||c==="right",O=u.wake>0&&!!G,le=Math.max(0.2,u.linger),Ie=O?le:Math.max(0.2,Math.sqrt(4.6/u.tight)),He=Math.hypot(Math.max(t.x,Q-t.x),Math.max(t.y,re-t.y))/re,J=X?{start:0,end:He+Ie}:{start:-0.2,end:1+Ie+u.curve},ge=H(q?t.y/re:t.x/Q),Re=(W,xe)=>{let we=j?1-xe:xe;return q?[we*Q,W*re]:[W*Q,we*re]},L=(W,xe=0,we=0)=>{let Me=J.start+(J.end-J.start)*W,ft=[],ct=(Xe,Be)=>ft.push(`${(Xe-xe).toFixed(1)}px ${(Be-we).toFixed(1)}px`);if(X){let Xe=[[-0.02,-0.02],[1.02,-0.02],[1.02,1.02],[-0.02,1.02],[-0.02,-0.02]];for(let[Be,Ee]of Xe)ct(Be*Q,Ee*re);for(let Be=0;Be<=48;Be++){let Ee=Be/48*Math.PI*2;ct(t.x+Math.cos(Ee)*Me*re,t.y+Math.sin(Ee)*Me*re)}return`polygon(evenodd, ${ft.join(", ")})`}for(let Xe=0;Xe<=32;Xe++){let Be=-0.02+1.04*Xe/32,Ee=H((Be-ge)/0.5,-1,1);ct(...Re(Be,Me-u.curve*Ee*Ee))}return ct(...Re(1.02,Me+3)),ct(...Re(-0.02,Me+3)),`polygon(${ft.join(", ")})`},Ae=q?Q:re,Fe=X?0:Math.max(0,u.soft)*0.5*Ae/Math.sqrt(u.tight),ke=Fe>0?ji({zone:Fe,along:Ae,lag:u.curve*Ae,center:ge,sideways:q,far:j}):null,nt=((X?He:1+u.curve+Fe/Ae)-J.start)/(J.end-J.start);x.width=Math.round(Q*ie),x.height=Math.round(re*ie),x.style.width=`${Q}px`,x.style.height=`${re}px`,y.viewport(0,0,x.width,x.height),y.uniform2f(D.uRes,x.width,x.height),y.uniform1f(D.uTight,u.tight),y.uniform2f(D.uTravel,J.start,J.end),y.uniform1f(D.uHue,V.hue),y.uniform1f(D.uBrightness,A.getAttribute("data-theme")==="dark"?u.dim:u.brightness),y.uniform1f(D.uSwell,u.swell),y.uniform1f(D.uCurve,u.curve),y.uniform1f(D.uCenter,ge),y.uniform1f(D.uFrom,Ni.indexOf(c)),y.uniform2f(D.uOrigin,t.x*ie,t.y*ie),y.uniform1f(D.uEdge,u.edge*ie),y.uniform1f(D.uTones,u.tones),y.uniform1f(D.uWake,u.wake*ie),y.uniform1f(D.uLine,Math.max(0.5,u.line)*ie),y.uniform1f(D.uDots,u.dots),y.uniform1f(D.uDpr,ie),y.uniform1f(D.uLinger,le);let Ne=X&&n?n.getBoundingClientRect():null,rt=()=>{let W=n?.isConnected?n.getBoundingClientRect():null;if(!n||!W||W.width<=0)return;let xe=Math.min(W.width/2,W.height/2,parseFloat(getComputedStyle(n).borderTopLeftRadius)||0);y.uniform4f(D.uUnder,(W.left+W.width/2)*ie,(W.top+W.height/2)*ie,W.width/2*ie,W.height/2*ie),y.uniform1f(D.uUnderR,xe*ie)};if(y.uniform4f(D.uUnder,0,0,0,0),Ne)rt();let yt=Ne?Math.max(Math.hypot(Ne.left-t.x,Ne.top-t.y),Math.hypot(Ne.right-t.x,Ne.top-t.y),Math.hypot(Ne.left-t.x,Ne.bottom-t.y),Math.hypot(Ne.right-t.x,Ne.bottom-t.y)):0,I=[(yt+24)/(J.end*re),(yt+24)/(J.end*re)+0.3/J.end].map((W)=>H(W,0,0.98)),Tt=(W)=>1-bn(H((W-I[0])/Math.max(0.001,I[1]-I[0])));if(y.uniform1f(D.uStops,G?1:0),G)for(let W=0;W<4;W++)y.uniform3f(D[`uC${W}`],...Xr(G[W%G.length]));let{a:at,b:Ct,c:qe,d:Le}=u.palette;y.uniform3f(D.uPalA,at[0],at[1],at[2]),y.uniform3f(D.uPalB,Ct[0],Ct[1],Ct[2]),y.uniform3f(D.uPalC,qe[0],qe[1],qe[2]),y.uniform3f(D.uPalD,Le[0],Le[1],Le[2]),y.clearColor(0,0,0,0),y.clear(y.COLOR_BUFFER_BIT),document.body.appendChild(x);let Ke=u.hold>=u.strike,K="waiting",be=performance.now(),ce=0,me=0,We=0,Qe=1,Ue=1,Ze={gather:p,haze:C,progress:0,strength:0},Ve=null,Oe=[],it=new Set,Pt=()=>{Ve?.skipTransition(),Pe?.end(),Pe=null},bt=(W)=>{if(Pt(),W instanceof PointerEvent&&W.isPrimary&&W.button===0)$r(W)},en=()=>{Ve=null;for(let W of Oe)W.cancel();Oe=[];for(let W of Da)removeEventListener(W,bt,!0);if(A.removeAttribute("data-sweep"),Hr(it),e?.removeAttribute("data-sweep-kept"),K==="run")Pt()},At=()=>{We=performance.now(),Qe=Ze.strength,Ue=Ze.gather,K="run"},Nt=()=>{if(K="turn",Pe?.still(),Oa(it),A.setAttribute("data-sweep",""),Ne)e?.setAttribute("data-sweep-kept","");let W=Promise.resolve(),xe=!1,we=document.startViewTransition(async()=>{if(W=Promise.resolve().then(r),xe=!await Promise.race([W.then(()=>!0,()=>!0),na(Ir).then(()=>!1)]),!xe)Oa(it)});Ve=we,we.finished.catch(()=>{}).then(en),we.ready.then(()=>{if(xe){we.skipTransition(),W.catch(()=>{}).then(()=>{Pt(),requestAnimationFrame(At)});return}let Me=(Be,Ee=0,Rt=0)=>{try{let jt=A.animate({clipPath:[L(0,Ee,Rt),L(1,Ee,Rt)]},{duration:1000,fill:"both",easing:"linear",pseudoElement:Be});jt.pause(),Oe.push(jt)}catch{}},ft=(Be,Ee=0,Rt=0)=>{if(!ke)return!1;try{let jt=($t)=>{let Bt=(J.start+(J.end-J.start)*$t)*Ae-ke.crest,Gt=j?Ae-Bt-ke.length:Bt;return q?`${(Gt-Ee).toFixed(1)}px ${-Rt}px`:`${-Ee}px ${(Gt-Rt).toFixed(1)}px`},un=q?`${ke.length}px ${re}px`:`${Q}px ${ke.length}px`,hn=`url("${ke.url}")`,et=A.animate({maskImage:[hn,hn],maskSize:[un,un],maskRepeat:["no-repeat","no-repeat"],maskPosition:[jt(0),jt(1)]},{duration:1000,fill:"both",easing:"linear",pseudoElement:Be});return et.pause(),Oe.push(et),!0}catch{return!1}},ct=(Be,Ee=0,Rt=0)=>void(ft(Be,Ee,Rt)||Me(Be,Ee,Rt));ct("::view-transition-old(root)");let Xe=Pe?.canvas.getBoundingClientRect();if(Xe)ct("::view-transition-new(sweep-lean)",Xe.left,Xe.top);if(Ne)try{let Be=A.animate({opacity:[1,1,0,0],offset:[0,I[0],I[1],1]},{duration:1000,fill:"both",easing:"linear",pseudoElement:"::view-transition-old(sweep-keep)"});Be.pause(),Oe.push(Be)}catch{}for(let Be of Da)addEventListener(Be,bt,{capture:!0,passive:!0});At()},()=>W.catch(()=>{}).then(()=>{Pt(),At()}))},Xt=()=>{if(Pe?.end(),Pe=null,v.end(),Ve?.skipTransition(),x.remove(),Vn=!1,P){if(P.inert=!1,_?.isConnected&&document.activeElement===document.body)_.focus({preventScroll:!0})}};return Promise.all([d,na(u.gather)]).then(B).then(()=>{ce=performance.now(),me=Ze.gather,K="snap"},Xt),F.drive(()=>{if(!Vn)return!1;let W=performance.now(),{gather:xe,haze:we,progress:Me,strength:ft}=Ze,ct={along:0,ring:0};if(K==="waiting"||K==="snap"){let Xe=H((W-be)/(u.gather+u.beat));if(xe=p+Math.max(0,u.hold-p)*bn(Xe)*Xe,we=Ke?Math.max(C,Math.min(1,xe)):C,ft=(Ke?1:0.55)*bn(Xe),Me=u.peek*bn(Xe),K==="snap"){let Be=Math.max(u.strike,me),Ee=Be>0?u.snap*(1-me/Be):0,Rt=Ee>0?H((W-ce)/Ee):1;if(xe=me+(Be-me)*Ur(Rt),we=C+(1-C)*bn(Rt),ft=Math.max(ft,bn(Rt)),Rt>=1)Nt()}}else if(K==="run"){let Xe=W-We,Be=H(Xe/u.run),Ee=Math.max(0,1-Xe/u.release)**2;xe=Ue*Ee,we=Math.min(1,Ue)*Ee;let Rt=u.rippleRun>0?H(Xe/u.rippleRun):1;ct={along:rn.peek+(1-rn.peek)*(1-(1-Rt)**2.4),ring:u.ripple*(1-Rt)**1.2*bn(H(Xe/u.ramp))},Me=u.peek+(1-u.peek)*(1-(1-Be)**2.4),ft=(O?1-bn(H((Be-0.7)/0.3)):(1-Be)**1.2)*(Qe+(1-Qe)*bn(H(Xe/u.ramp)));for(let jt of Oe)jt.currentTime=H(Me)*1000;if(Ve&&Me>=nt)Pt();if(Be>=1)return Xt(),!1}if(Ze={gather:xe,haze:we,progress:Me,strength:ft},Pe?.lean(xe,we),v.to(xe),Pe?.ripple(ct.along,ct.ring),y.uniform1f(D.uTime,(W-V.born)/1000),y.uniform1f(D.uProgress,Me),y.uniform1f(D.uAlpha,H(ft*u.alpha,0,1.5)),y.uniform1f(D.uUnderA,K==="run"?Tt(Me):1),y.uniform1f(D.uDusk,H(u.dusk)*H(xe)),Ne)rt();return y.clear(y.COLOR_BUFFER_BIT),y.drawArrays(y.TRIANGLE_STRIP,0,4),!0}),!0}function Kr(t,e=_r.from){let n=t.getBoundingClientRect(),l=e==="center"&&t.matches('[role="slider"]'),a={x:l?n.right-n.height/2:n.left+n.width/2,y:n.top+n.height/2},o=0;for(let c of document.querySelectorAll("[data-sweep-above]"))o=Math.max(o,c.getBoundingClientRect().bottom);let d=o<a.y?o:0,r=e==="top"?{x:a.x,y:d}:e==="bottom"?{x:a.x,y:innerHeight}:e==="left"?{x:0,y:a.y}:e==="right"?{x:innerWidth,y:a.y}:a,f=e==="center"&&o<a.y?(a.y-o)/rn.reach:1/0,u=l&&t.querySelector('[data-glass-slide="disc"]')||t;return{at:r,keep:t.closest("[data-sweep-keep]")??t,under:u,span:Math.min(innerWidth,innerHeight,f),above:d,from:e}}import{jsx as Zt,jsxs as vo}from"react/jsx-runtime";var Qi={sm:{host:"h-8 pl-4 text-[13px]",drop:"size-8 [&_svg]:size-3.5",apart:52,merged:30,cap:32},md:{host:"h-10 pl-5 text-sm",drop:"size-10 [&_svg]:size-4",apart:65,merged:36,cap:40},lg:{host:"h-12 pl-6 text-[15px]",drop:"size-12 [&_svg]:size-[18px]",apart:78,merged:42,cap:48}},el=3,tl={clear:"border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900",tinted:""},jr={duration:0.25,gap:0.01},nl=0.25,al=0.54,ol=0.6,rl=`
@keyframes glass-letter{from{opacity:0;filter:blur(10px) brightness(0)}}
[data-glass-letter]{animation:glass-letter var(--glass-letter-time,.4s) var(--glass-letter-ease,ease-out) both;animation-delay:calc(var(--glass-c,0) * .01s)}
@keyframes glass-fade{from{opacity:0}}
@media (prefers-reduced-motion:reduce){[data-glass-letter]{animation:glass-fade .15s ease-out both}}
`,_a=(t)=>`linear-gradient(${t},transparent,#000 8px,#000 calc(100% - 8px),transparent)`,sl={maskImage:`${_a("to right")},${_a("to bottom")}`,maskComposite:"intersect",WebkitMaskImage:`${_a("to right")},${_a("to bottom")}`,WebkitMaskComposite:"source-in"},Jr={scale:"var(--glass-bend, 1)"},xo="duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none",wo={viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeLinecap:"round",strokeLinejoin:"round","aria-hidden":!0},il=()=>vo("svg",{...wo,strokeWidth:"2",children:[Zt("path",{d:"M4 12h14"}),Zt("path",{d:"m11 5 7 7-7 7"})]}),ll=()=>Zt("svg",{...wo,strokeWidth:"2.5","data-glass-spin":"",children:Zt("path",{d:"M21 12a9 9 0 1 1-6.22-8.56"})}),ul=()=>Zt("svg",{...wo,strokeWidth:"2.5",children:Zt("path",{"data-glass-draw":"",d:"M4.5 12.75l6 6 9-13.5"})});function Zr({children:t,onAction:e,onActionError:n,pendingLabel:l,successLabel:a,errorLabel:o,resetAfter:d=0,resetKey:r,icon:f,sweep:u=!1,material:c="clear",size:w="md",tint:T,disabled:F=!1,className:k="",type:V="button",...P}){let _=Qi[w],[x,y]=fa("idle"),[D,A]=fa(!1),[Q,re]=fa(!1),[ie,he]=fa(),[Pe,p]=fa(0),C=za(null),v=za(!0),B=x==="pending"?l??t:x==="success"?a??t:D?o??t:t;Na(()=>{let He=C.current;if(!He)return;let J=new ResizeObserver(()=>he(He.offsetWidth));return J.observe(He),()=>J.disconnect()},[]),Na(()=>(v.current=!0,()=>{v.current=!1}),[]),Na(()=>{if(x!=="success"||!d)return;let He=setTimeout(()=>y("idle"),d);return()=>clearTimeout(He)},[x,d]);let G=za(0),X=za(r);Na(()=>{if(Object.is(X.current,r))return;X.current=r,G.current++,y("idle"),A(!1)},[r]);let q=(He)=>{if(x!=="idle"||F)return;let J=++G.current,ge=()=>v.current&&J===G.current;re(!0),A(!1),y("pending");let Re=new Promise((Ne)=>Ne(e())),L=()=>{if(!ge())return;y("success"),p((Ne)=>Ne+1)},Ae=(Ne)=>{if(ge())y("idle"),A(!0);n?.(Ne)},Fe=u===!0?{}:u||null;if(!Fe)return void Re.then(L,Ae);let ke=()=>{let Ne;return Zi(()=>{L(),Ne=Fe.change?.()}),Ne},nt=Kr(He,Fe.from);if(c==="clear")nt.under=null;if(Yr({...nt,colors:Fe.colors,look:Fe.look,tune:Fe.tune,work:Re,change:ke}))Re.catch(Ae);else Re.then(ke,Ae)},j=Q?{"data-glass-in":""}:{},O=typeof B==="string",le=!Q?0:O?jr.duration+jr.gap*Math.max(0,Array.from(B).length-1):nl,Ie=Math.max(le,Q?al:0)+ol;return vo("button",{type:V,"data-glass-host":"","data-glass-tempo":"quick","data-state":x,"aria-busy":x==="pending","aria-disabled":x!=="idle"||void 0,disabled:F,onClick:(He)=>q(He.currentTarget),style:{paddingRight:_.merged},className:`inline-flex shrink-0 cursor-pointer items-center rounded-full font-semibold whitespace-nowrap outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:cursor-default ${_.host} ${tl[c]} ${k}`,...P,children:[Zt(Ta,{material:c,tint:T,droplet:x==="idle"?"apart":"merged",pulse:Pe,pulseHold:Ie}),Zt("style",{href:"liquid-glass-letters",precedence:"default",children:rl}),vo("span",{"aria-hidden":!0,className:`relative -m-4 box-content inline-flex overflow-hidden p-4 transition-[width] ${xo}`,style:{width:ie,...sl,...Jr},children:[Zt("span",{ref:C,className:"invisible absolute",children:B}),O?Zt("span",{children:Array.from(B,(He,J)=>Zt("span",{...Q?{"data-glass-letter":""}:{},style:{"--glass-c":J},children:He},J))},x):Zt("span",{...j,children:B},x)]}),Zt("span",{"aria-hidden":!0,className:`shrink-0 transition-[width] ${xo}`,style:{width:x==="idle"?_.apart-_.merged:0}}),x==="idle"&&Zt("span",{"aria-hidden":!0,"data-glass-fallback":"",className:"pointer-events-none absolute inset-y-2 w-px bg-current opacity-20",style:{right:_.cap}}),Zt("span",{"aria-hidden":!0,"data-glass-drop":"",className:`pointer-events-none absolute top-0 right-0 flex items-center justify-center transition-[translate] [&_svg]:shrink-0 ${xo} ${_.drop}`,style:{...Jr,translate:x==="idle"?void 0:`${-el}px`},children:Zt("span",{className:"flex",...j,children:x==="pending"?Zt(ll,{}):x==="success"?Zt(ul,{}):f??Zt(il,{})},x)}),Zt("span",{className:"sr-only",children:t}),Zt("span",{role:"status",className:"sr-only",children:x==="pending"?l??"":x==="success"?a??"":D?o??"":""})]})}import{Menu as Ll,MenuContent as Pl,MenuItem as Al,MenuSeparator as oc,MenuTrigger as bs}from"@ui-sdk/react/menu";import{Children as xs,cloneElement as Fl,createContext as Bl,isValidElement as Gl,useContext as Xa}from"react";import{Children as cl,createContext as dl,useEffect as is,useMemo as hl,useRef as Ha}from"react";zn();import{jsx as Tn,jsxs as To,Fragment as gs}from"react/jsx-runtime";var Qr=120,es=0.6,Qt={tint:0.6,darkTint:0.6,dark:[0,0,0],blur:10.25,frostMix:0.89,frostEdge:1.15,saturation:1.5,bendCurve:12,bendDepth:0.7},fl=0.92,Bn={alpha:0.08,darkAlpha:0.79,width:0.3},ec={tint:Qt.tint,blur:Qt.blur,optics:{borderColor:"#000000",borderAlpha:Bn.alpha,borderWidth:Bn.width,frostMix:Qt.frostMix,frostEdge:Qt.frostEdge,saturation:Qt.saturation,bendDepth:Qt.bendDepth,bendCurve:Qt.bendCurve,dark:{tintColor:"#000000",borderColor:"#ffffff",borderAlpha:Bn.darkAlpha}}},Ia=16,ml=1,yo=28,pl=56,Mt=_o,Mo=":is([role=option],[role=menuitem],[data-glass-item])",ts=":is([role=option],[role=menuitem],[data-glass-item],[data-glass-pick])",gl=":is([role=listbox],[role=menu],[data-glass-list])",ns=0.07,ls=["--glass-ride-x","--glass-ride-y","--glass-zoom","--glass-clip","--glass-soft"],bl={omega:28,zeta:1},xl={omega:16,zeta:1},vl=0.3,as=1.08,wl=1.04,yl=0.08,Ml=6,Sl=0.16,os=0.7,So={lift:0.55,bloom:7,alpha:0.65},Eo={duration:0.4,gap:0.01,blur:10},Wa=1.06,El=2,rs=(t,e)=>t*(window.devicePixelRatio||1)>=El?`blur(${t.toFixed(e)}px)`:"";function Tl(t,e,n,l,a){let o=Math.min(t.r,t.hx,t.hy),d=(u)=>{let c=Math.abs(e*u)+l*u,w=Math.abs(n*u)+a*u;if(c>t.hx+0.5||w>t.hy+0.5)return!1;let T=c-(t.hx-o),F=w-(t.hy-o);return T<=0||F<=0||T*T+F*F<=(o+0.5)*(o+0.5)};if(d(1))return 1;let r=0.2,f=1;for(let u=0;u<12;u++){let c=(r+f)/2;if(d(c))r=c;else f=c}return r}var Rl=`
${wa}
${[...ls,"--glass-list-lit"].map((t)=>`@property ${t}{syntax:'*';inherits:false}`).join(`
`)}
[data-glass-popup]{isolation:isolate;overflow:visible!important;background:transparent}
[data-glass-popup][data-glass-off]{background:rgb(255 255 255 / .86);border:1px solid rgb(0 0 0 / .1);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px)}
:is(.dark,[data-theme=dark]) [data-glass-popup][data-glass-off]{background:rgb(23 23 23 / .86);border-color:rgb(255 255 255 / .14)}
[data-glass-popup]:not([data-glass-off]) :is([role=listbox],[role=menu],[data-glass-list]){opacity:var(--glass-out,0)}
[data-glass-popup]:not([data-glass-off]) :is([role=option],[role=menuitem],[data-glass-item]){--glass-in:clamp(0,calc((var(--glass-items,0) - var(--glass-i,0) * var(--glass-gap)) / var(--glass-fade)),1);opacity:calc(var(--glass-base,1) * var(--glass-in));translate:0 calc((1 - var(--glass-in)) * 6px)}
[data-glass-popup] :is([role=option],[role=menuitem],[data-glass-item])[data-disabled]{--glass-base:.4}
[data-glass-popup][data-glass-arriving] :is([role=listbox],[role=menu],[data-glass-list]){overflow:hidden}
[data-glass-popup][data-glass-off] :is([role=listbox],[role=menu],[data-glass-list]){transition:opacity .16s ease}
[data-glass-popup][data-glass-off]:is([data-starting-style],[data-ending-style]) :is([role=listbox],[role=menu],[data-glass-list]){opacity:0}
[data-glass-anchor]>:not(canvas){translate:0 var(--glass-sway-y,0px);scale:var(--glass-sway-sx,1) var(--glass-sway-sy,1);filter:var(--glass-lit,none)}
[data-glass-popup]:not([data-glass-off]) :is([role=listbox],[role=menu],[data-glass-list]){translate:var(--glass-ride-x,0px) var(--glass-ride-y,0px);scale:var(--glass-zoom,1);clip-path:var(--glass-clip,none);filter:var(--glass-list-lit,) var(--glass-soft,)}
[data-glass-anchor][data-glass-morphing]>:not(canvas){filter:var(--glass-lit,) blur(var(--glass-label-blur,0px)) opacity(var(--glass-label,1))}
[data-glass-hold]{position:absolute;width:0;height:0;opacity:1;pointer-events:none}
[data-glass-card-shadow]{position:absolute;inset:0;z-index:-2;border-radius:inherit;pointer-events:none;opacity:0;box-shadow:0 20px 48px oklch(0 0 0 / .105),0 3px 10px oklch(0 0 0 / .045)}
[data-glass-popup][data-glass-tone=dark]>[data-glass-card-shadow]{box-shadow:0 22px 55px oklch(0 0 0 / .34)}
[data-glass-popup][data-glass-off]>[data-glass-card-shadow]{opacity:1!important}
[data-glass-anchor][data-glass-label=in] :is([data-glass-char],svg){animation:glass-char var(--glass-letter-time,${Eo.duration}s) var(--glass-letter-ease,ease-out) both;animation-delay:calc(var(--glass-at,0s) + var(--glass-c,0) * ${Eo.gap}s)}
[data-glass-anchor][data-glass-morphing] :is([data-glass-char],svg){opacity:0}
@keyframes glass-char{from{opacity:0;filter:blur(${Eo.blur}px) brightness(0)}to{opacity:1;filter:blur(0) brightness(1)}}
@keyframes glass-char-fade{from{opacity:0}}
@keyframes glass-hold{to{opacity:0}}
[data-glass-popup]:not([data-glass-off])[data-ending-style]>[data-glass-hold]{animation:glass-hold 60s linear forwards}
@media (prefers-reduced-motion:reduce){
[data-glass-anchor]:not([data-glass-label=in]) :is([data-glass-char],svg){opacity:1!important;animation:none!important}
[data-glass-anchor][data-glass-label=in] :is([data-glass-char],svg){animation:glass-char-fade .15s ease-out both!important}
[data-glass-popup]:not([data-glass-off])[data-ending-style]>[data-glass-hold]{animation:none}
}
`,ss=()=>({canvas:document.createElement("canvas"),ctx:null,key:"",at:0,stale:!0,fill:"",size:"",left:0,top:0,sx:0,sy:0,pinned:[],rigid:!1,scrolled:!1,timer:0});function kl(t,e,n){let l,a=()=>Qa(l)==="quick",o=e==="morph",d=e==="grow",r=n==="bottom"?-1:1,f=null,u=null,c=null,w=null,T=null,F=null,k={x:0,v:0},V={x:0,v:0},P={x:0,v:0},_={x:0,v:0},x={x:0,v:0},y=0,D={x:0,v:0},A=0,Q=!1,re={x:0,v:0},ie={x:0,v:0},he={x:0,v:0},Pe={x:1,v:0},p={x:0,v:0},C={x:0,v:0},v={x:0,y:0},B=0,G=!1,X=!1,q="",j=(S)=>{if(q===S)return;if(q=S,!u)return;if(S)u.dataset.glassLabel=S;else delete u.dataset.glassLabel},O=0,le=(S,N)=>1-ut(2,2.4,S/Math.max(N,1)),Ie=()=>{let S=o?va:Un,N=o?zo:sa;if(O<=0)return S;if(O>=1)return N;let z={...S};for(let Y of Object.keys(z))z[Y]=se(S[Y],N[Y],O);return z},He=0,J=!1,ge=!1,Re=!1,L=!1,Ae=0,Fe=!0,ke=!1,nt=!1,Ne=!1,rt=!1,yt=!1,I=[],Tt=0,at=null,Ct=!1,qe=!1,Le=1,Ke=[1,1,1],K=[1,1,1],be=es,ce=Qt.tint,me=[1,1,1],We=!0,Qe=24,Ue=()=>!!c&&c.hasAttribute("data-open")&&!c.hasAttribute("data-ending-style"),Ze=()=>w?.getAnimations().forEach((S)=>S.finish()),Ve=0,Oe=0,it=-1,Pt=-1,bt=(S,N,z,Y)=>{if(!c)return!1;if(d){let tt=z?S:ut(Ut.contentFrom,Math.max(Ut.contentTo,Ut.contentFrom+0.01),H(k.x));Oe=!z&&!S?Math.min(tt,Math.max(0,Oe-N/Math.max(Ut.closeFade,0.01))):tt,Ve=Oe>0?99:0}else if(o){let tt=z?S:ut(0,Math.max(De.contentFade,0.01),H(x.x));Oe=!z&&!S&&De.closeSoft>0.5?Math.min(tt,Math.max(0,Oe-N/Math.max(De.closeFade,0.01))):tt,Ve=Oe>0?99:0}else if(Y!==void 0)Ve=Y,Oe=Math.max(0,Oe-N/ns);else if(z)Ve=S?99:0,Oe=S;else if(S){if(Oe=1,k.x>Mt.itemsAt)Ve=Math.min(Ve+N,99)}else if(Oe=Math.max(0,Oe-N/ns),!Oe)Ve=0;let Z=c.style,fe=(tt,Ge)=>{if(Z.getPropertyValue(tt)!==Ge)Z.setProperty(tt,Ge)},ee=c.querySelectorAll(Mo),ue=ee.length;if(Ve===0)it=-1;else if(it<0||ue!==Pt){it=0,Pt=ue;for(let tt of ee)it=Math.max(it,parseFloat(tt.style.getPropertyValue("--glass-i")||getComputedStyle(tt).getPropertyValue("--glass-i"))||0)}let je=Math.max(Mt.itemsFade,0.01);fe("--glass-items",(it<0?Ve:Math.min(Ve,Math.max(it,ue)*Mt.itemsGap+je)).toFixed(3)),fe("--glass-out",Oe.toFixed(3)),fe("--glass-gap",String(Mt.itemsGap)),fe("--glass-fade",String(je));let $e=!o&&!d&&(!!S||Y!==void 0)&&Ve<ue*Mt.itemsGap+Mt.itemsFade;if($e!=="glassArriving"in c.dataset)if($e)c.dataset.glassArriving="";else delete c.dataset.glassArriving;return o||d?!1:S?$e:Oe>0},en=new WeakMap,At=(S,N,z)=>{let Y=en.get(S);if(!Y)en.set(S,Y={});if(Y[N]===z)return;Y[N]=z,S.style.setProperty(N,z)},Nt=null,Xt=()=>Nt?.isConnected&&c?.contains(Nt)?Nt:Nt=c?.querySelector(gl)??null,W=()=>{let S=c?.getBoundingClientRect();return S&&S.width>2&&S.height>2?S:null},xe=!1,we=()=>{if(!o||!u||De.closeSoft>0.5)return;let S=W(),N=u.getBoundingClientRect(),z=S?S.top+S.height/2-(N.top+N.height/2):0;P.x=0,P.v=(z<-4?1:-1)*De.kick*De.closeKick/Math.max(De.weight,0.1),xe=P.v!==0},Me=()=>{if(T)T.dirty=!0;if(F)F.dirty=!0;f?.wake()},ft=(S,N,z=1,Y=!1,Z=!Y&&!Ue())=>{if(!u||d&&Y)return;if(d)Z=!1;let fe=u.getBoundingClientRect();if(p.x<0.08)C.x=C.v=0;let ee=Y?1/0:0.5;v.x=S===void 0?0:H(S-(fe.left+fe.width/2),-fe.width*ee,fe.width*ee),v.y=N===void 0?0:H(N-(fe.top+fe.height/2),-fe.height*ee,fe.height*ee),O=le(u.offsetWidth,u.offsetHeight);let ue=Ie();He=Math.min(Math.max(p.x,0)+z*(Y?ue.select:1),ue.stack),G=Z,X=Y,B=ue.hold},ct=(S)=>{let N=G&&Ue(),z=Ie(),Y=N?k.x<z.coverUntil:ge||T?.held===!0||B>0;B=Math.max(0,B-S);let Z=ot(p,Y?He:0,{omega:Y?z.riseSpeed:N?z.coverFadeSpeed:z.fadeSpeed,zeta:1},S),fe=ot(C,Y||p.x>0.004?1:0,{omega:z.spreadSpeed,zeta:1},S);return B>0||Z||fe&&p.x>0.004},Xe=()=>1+2*Ml/Math.max(u?.offsetWidth??1,1),Be=(S,N)=>{if(!u)return!1;let z=!Ue()&&k.x<0.004;if(N){if(re.x=ie.x=he.x=re.v=ie.v=he.v=Pe.v=0,Pe.x=1,p.x=p.v=C.x=C.v=B=0,T)T.grow=1;return Ae=0,Fe=z,j(""),!1}if(z&&!Fe){if(!(o&&De.closeSoft>0.5))Ae=Sl;if(o&&De.closeSoft<=0.5&&p.x<os)ft(void 0,void 0,os-Math.max(p.x,0),!1,!1);if(o)j("in")}if(!z)j("");Fe=z;let Y=Ae>0;Ae=Math.max(0,Ae-S);let Z=(J||Y)&&z?1:0;if(T)T.pull=z;let fe=(ge||T?.held===!0)&&z,ee=fe?Math.min(as,Xe()):Z?Math.min(wl,Xe()):1,ue=ot(re,fe?1:0,Jt.press,S),je=ot(ie,Z,Jt.hoverX,S),$e=ot(he,Z,Jt.hoverY,S),tt=ot(Pe,ee,Jt.press,S);if(T)T.grow=Pe.x;let Ge=ct(S);return ue||je||$e||tt||Ge||Y},Ee=()=>({frost:ce,blur:Qt.blur,bendCurve:Qt.bendCurve,bendDepth:Qt.bendDepth,borderAlpha:We?Bn.alpha:Bn.darkAlpha,borderWidth:Bn.width,color:me,saturation:Qt.saturation,borderShade:We?0:1}),Rt=()=>{if(!u)return null;let S=u.getBoundingClientRect(),N=Math.max(0.5,Number(Pe.x.toFixed(4))),z={x:T?.pulled?.sx??1,y:T?.pulled?.sy??1},Y=N===1&&z.x===1&&z.y===1?S:new DOMRect(S.left+(S.width-u.offsetWidth)/2,S.top+(S.height-u.offsetHeight)/2,u.offsetWidth,u.offsetHeight);if(Y.width<2||Y.height<2)return null;O=le(Y.width,Y.height);let Z=se(1,Math.min(as,Xe()),H(re.x,-0.12,1.15)),fe=Y.height*yl,ee=W(),ue=H(V.x,0,1.1),je=Math.round(P.x*128)/128,$e=o?0:je;if(ee)Le=ee.top<Y.top?-1:1;let tt=ee?ue*ut(0,0.6,H(k.x)):0,Ge={cx:Y.left+Y.width/2,cy:Y.top+Y.height/2+Le*(Mt.triggerSag*tt-Mt.triggerJolt*$e)+(o?r*De.throw*je:0),hx:(Y.width/2*Z+fe*ie.x)*z.x-1.5*tt+3.2*$e,hy:(Y.height/2*Z+fe*he.x)*z.y+tt-2*$e},pt,Ft=0;if(nt=!1,ee&&!o&&!d){let pe=H(k.x,-0.04,1.08),Te=H(pe),ze=Le<0?Y.top:Y.bottom,ve=Le<0?ee.bottom:ee.top,lt=Le<0?ee.top:ee.bottom,de=Le*Mt.panelJolt*$e*ut(0,0.35,Te),ht=se(ze-Le*6,ve-Le*Mt.neckPull*ue,ut(0,vl,Te))+de,vt=se(ze-Le,lt,pe)+de*0.5,st=se(Y.width*0.3,ee.width/2,pe)*(1-0.012*$e),wt=Math.max(Math.abs(vt-ht)/2,0.5);Ft=ut(0,48,Le*(vt-ze));let Ce=1-ut(2,2.4,Y.width/Y.height),_t=Math.max(se(Mt.neckSoftness,Mt.smallNeckSoftness,Ce)*ue*ut(0,90,Le*(vt-ze)),0.05);nt=_t>2*Math.max(Le*(ht-(Ge.cy+Le*Ge.hy)),0),pt={x:se(Ge.cx,ee.left+ee.width/2,Te)-Ge.cx,y:(ht+vt)/2-Ge.cy,hx:st,hy:wt,r:Math.min(se(Qe,Qe*1.8,ue),st,wt),k:_t,neck:{x:0,w:Math.max(Y.width*se(0.2,0.6,H(ue)),Ce*Y.height*se(Mt.smallNeck,Mt.smallNeckWide,H(ue)))},fade:{amount:H(Mt.smallEdgeFade)*Ce,reach:Mt.smallEdgeReach},material:Ee()}}let Vt;if(ee&&o&&c){let pe=Math.abs(ee.height-Y.height)>=Math.abs(ee.width-Y.width),Te=k.x,ze=_.x,ve=H(1-De.pinch*(Te-ze),0.5,1.3),lt=Math.max(se(se(Math.min(Ge.hx,Ge.hy),Ge.hx,H(De.seed)),ee.width/2,pe?ze:Te)*(pe?ve:1),1),de=Math.max(se(Ge.hy,ee.height/2,pe?Te:ze)*(pe?1:ve),1),ht=se(Ge.cx,ee.left+ee.width/2,pe?ze:Te),vt=se(Ge.cy,ee.top+ee.height/2,pe?Te:ze)-r*De.drop*(H(Te)-Math.min(D.x,H(Te))),st=Math.min(se(Math.min(lt,de),Qe,ut(Math.min(De.cornersFrom,0.99),1,H(x.x))),lt,de),wt=Xt();Ft=ut(0,48,2*Math.max(lt-Ge.hx,de-Ge.hy)),pt={x:ht-Ge.cx,y:vt-Ge.cy,hx:lt,hy:de,r:st,k:De.gooey>0.5?Math.max(De.softness,0.05):0.05,material:Ee()};let Ce=lt/(ee.width/2),_t=de/(ee.height/2),St=Math.sqrt(Ce*_t);Vt={cx:ht,cy:vt,hx:lt,hy:de,r:st,zoomX:se(1,H(St*H(Ce/St,1/Wa,Wa),0.1,1.5),H(De.zoom)),zoomY:se(1,H(St*H(_t/St,1/Wa,Wa),0.1,1.5),H(De.zoom)),list:wt&&{L:ee.left+c.clientLeft+wt.offsetLeft,T:ee.top+c.clientTop+wt.offsetTop,W:wt.offsetWidth,H:wt.offsetHeight}}}let i;if(ee&&d&&c){let pe=k.x,Te=ee.top>=Y.bottom-0.5||ee.bottom<=Y.top+0.5,ze=ee.left>=Y.right-0.5||ee.right<=Y.left+0.5,ve=Math.abs(ee.left+ee.width/2-Ge.cx)/Math.max(ee.width,1),lt=Math.abs(ee.top+ee.height/2-Ge.cy)/Math.max(ee.height,1),de=Te===ze?lt>=ve:Te,ht=(Wt)=>pe>=1?pe:Wt?1-(1-Math.max(pe,0))**Ut.lead:Math.max(pe,0)**Ut.follow,vt=ht(!de),st=ht(de),wt=Math.max(se(Ge.hx,ee.width/2,vt),0.5),Ce=Math.max(se(Ge.hy,ee.height/2,st),0.5),_t=se(Ge.cx,ee.left+ee.width/2,vt),St=se(Ge.cy,ee.top+ee.height/2,st),_e=Math.min(wt,Ce),It=H(pe),Je=se(Math.min(Ge.hx,Ge.hy),Math.min(Qe,_e),It),kt=Math.min(_e,Math.max(Je,2*Ut.round*_e)),Dt=Math.min(_e,se(Je,kt,1-ut(Ut.roundFrom,Math.max(Ut.roundUntil,Ut.roundFrom+0.01),It))),mt=Xt();Ft=ut(0,48,2*Math.max(wt-Ge.hx,Ce-Ge.hy)),pt={x:_t-Ge.cx,y:St-Ge.cy,hx:wt,hy:Ce,r:Dt,k:0.05,material:Ee()},i={cx:_t,cy:St,hx:wt,hy:Ce,r:Dt,list:mt&&{L:ee.left+c.clientLeft+mt.offsetLeft,T:ee.top+c.clientTop+mt.offsetTop,W:mt.offsetWidth,H:mt.offsetHeight}}}let s=H(k.x),g=!ee?0:d?ut(Ut.frostFrom,Math.max(Ut.frostTo,Ut.frostFrom+0.01),s):o?ut(De.frostFrom,Math.max(De.frostTo,De.frostFrom+0.01),H(x.x)):(1-ut(0,0.35,H(ue)))*ut(0.35,0.8,s),b={y:Ge.cy-(Y.top+Y.height/2),sx:1+(3.2*$e-1.5*tt)/(Y.width/2),sy:1+(tt-2*$e)/(Y.height/2)},h=ee?0.75*Le*Mt.panelJolt*$e*ut(0,0.35,H(k.x)):0,M=Ie(),m=G&&pt&&M.cover>0?ut(0,1,s):0,E=H(C.x),R=o&&X&&De.closeSoft>0.5&&!Ue(),te=R?1-ut(0,1,s):0,U=Y.height*N*(X?M.selectReach+M.selectSpread*E:M.reach+M.spread*E),Se=p.x>0.004?{x:se(se(v.x,0,te),pt?.x??0,m),y:se(se(v.y-b.y,0,te),pt?.y??0,m),r:se(se(U,Math.min(U,Y.height*N*De.closeGlowReach),te),Math.max(U,2*M.cover*Math.hypot(pt?.hx??0,pt?.hy??0)),m),amount:Math.max(0,p.x)*M.amount*(X&&!R?ut(Math.min(M.selectLeave,0.99),1,s):1),blob:G||X?1:0,spill:M.halo}:void 0,ae={hostLeft:u.clientLeft,hostTop:u.clientTop,left:c?.clientLeft??0,top:c?.clientTop??0},ne=!!Vt&&Ct&&(s>=0.004||Ue()),Ye=window.devicePixelRatio||1,dt=(pe)=>Math.round(pe*Ye)/Ye,ye={left:dt(Y.left),top:dt(Y.top),right:dt(Y.right),bottom:dt(Y.bottom)},zt=!!i&&g>=0.999&&s>=Ut.labelTo;return{a:Y,c:ee,sc:N,stretch:z,seam:ye,body:Ge,blob:pt,t:s,card:g,out:Ft,sway:b,ride:h,lit:Se,edge:ae,morph:Vt,grow:i,onPanel:ne,parted:d?zt:o?!!pt&&g>=0.999:g>0&&!nt}},jt=null,un=!1,hn=()=>{if(!un)un=!0,jt=Rt(),queueMicrotask(()=>un=!1);return jt},et=(S)=>{let N=(s,g,b,h)=>{if(!s)return;if(b===h)s.style.removeProperty(g);else if(s.style.getPropertyValue(g)!==b)s.style.setProperty(g,b)},z=Xt();if(N(u,"--glass-sway-y",`${S.sway.y.toFixed(2)}px`,"0.00px"),N(u,"--glass-sway-sx",S.sway.sx.toFixed(4),"1.0000"),N(u,"--glass-sway-sy",S.sway.sy.toFixed(4),"1.0000"),d){let s=S.grow?ut(Ut.labelFrom,Math.max(Ut.labelTo,Ut.labelFrom+0.01),S.t):0;if(u&&s>0!=="glassMorphing"in u.dataset)if(s>0)u.dataset.glassMorphing="";else delete u.dataset.glassMorphing;N(u,"--glass-label",(1-s).toFixed(3),"1.000"),N(u,"--glass-label-blur",`${(Ut.labelBlur*s).toFixed(2)}px`,"0.00px");let g=S.grow,b=g?.list,h=g&&b?[g.cy-g.hy-b.T,b.L+b.W-(g.cx+g.hx),b.T+b.H-(g.cy+g.hy),g.cx-g.hx-b.L]:null,M=!!g&&!!h&&Oe>0&&h.some((E)=>E>0.5);N(z,"--glass-clip",M?`inset(${h.map((E)=>`${E.toFixed(1)}px`).join(" ")} round ${g.r.toFixed(1)}px)`:"","");let m=Oe>0&&Oe<1?Ut.contentBlur*(1-Oe):0;N(z,"--glass-soft",rs(m,1),"");return}if(!o)return N(z,"--glass-ride-y",`${S.ride.toFixed(2)}px`,"0.00px");let Y=ut(0,De.labelOut,S.t);if(u&&Y>0!=="glassMorphing"in u.dataset)if(Y>0)u.dataset.glassMorphing="";else delete u.dataset.glassMorphing;N(u,"--glass-label",(1-Y).toFixed(3),"1.000"),N(u,"--glass-label-blur",`${(De.labelBlur*Y).toFixed(2)}px`,"0.00px");let Z=S.morph,fe=Z?.list,ee=(s,g)=>{if(!S.lit)return"";let b=Math.hypot(s-S.lit.x,g-S.lit.y)/Math.max(S.lit.r,1),h=S.lit.amount*Math.exp(-b*b);if(h<0.02)return"";return`brightness(${(1+h*So.lift).toFixed(3)}) drop-shadow(0 0 ${(So.bloom*Math.min(h,1)).toFixed(1)}px rgb(255 255 255 / ${(So.alpha*Math.min(h/2,1)).toFixed(3)}))`};if(N(u,"--glass-lit",ee(0,0),""),N(z,"--glass-list-lit",Z&&S.lit?.blob?ee(Z.cx-S.body.cx,Z.cy-S.body.cy):"",""),!Z||!fe||!S.c||Math.abs(k.x-1)<0.001&&Math.abs(_.x-1)<0.001&&x.x>0.999&&D.x>0.9995){for(let s of ls)N(z,s,"","");return}let ue=Tl(Z,(fe.L+fe.W/2-(S.c.left+S.c.width/2))*Z.zoomX,(fe.T+fe.H/2-(S.c.top+S.c.height/2))*Z.zoomY,fe.W/2*Z.zoomX,fe.H/2*Z.zoomY),je=Z.zoomX*ue,$e=Z.zoomY*ue,tt=fe.L+fe.W/2,Ge=fe.T+fe.H/2,pt=Z.cx+(tt-(S.c.left+S.c.width/2))*je,Ft=Z.cy+(Ge-(S.c.top+S.c.height/2))*$e,Vt=[fe.H/2+(Z.cy-Z.hy-Ft)/$e,fe.W/2-(Z.cx+Z.hx-pt)/je,fe.H/2-(Z.cy+Z.hy-Ft)/$e,fe.W/2+(Z.cx-Z.hx-pt)/je],i=De.contentBlur*(1-ut(0,1,H(x.x)));N(z,"--glass-ride-x",`${(pt-tt).toFixed(2)}px`,""),N(z,"--glass-ride-y",`${(Ft-Ge).toFixed(2)}px`,""),N(z,"--glass-zoom",`${je.toFixed(4)} ${$e.toFixed(4)}`,""),N(z,"--glass-clip",`inset(${Vt.map((s)=>`${s.toFixed(1)}px`).join(" ")} round ${(Z.r/je).toFixed(1)}px / ${(Z.r/$e).toFixed(1)}px)`,""),N(z,"--glass-soft",rs(i,2),"")},$t=(S,N,z,Y,Z=0)=>{let fe=N.a.height*N.sc/Qr;return{width:S.W,height:S.H,unit:fe,cx:N.body.cx-S.L,cy:N.body.cy-S.T,hx:N.body.hx,hy:N.body.hy,radius:999,bodyX:0,blob:N.blob,bevel:Qr*0.42,shadow:0.12*se(0.55,1,N.t),shadowSoftness:34*se(0.6,1,N.t),shadowOffset:22*se(0.5,1,N.t),strength:1-Z,tune:{bendCurve:se(1.6,Qt.bendCurve,Z),bendDepth:se(1,Qt.bendDepth,Z),saturation:se(1,Qt.saturation,Z),frostEdge:Qt.frostEdge,fresnel:1-Z},color:Z>0?An(K,me,Z):K,border:Z>0?We?[0,0,0]:[1,1,1]:void 0,borderAlpha:Z>0?Z*(We?Bn.alpha:Bn.darkAlpha):void 0,borderWidth:Z>0?Bn.width:void 0,surface:Ke,edgeClear:0.2,cursorLight:Z<0.5,glow:N.lit&&(N.blob&&!N.parted&&N.lit.blob?{...N.lit,halo:{around:"blob",amount:N.out*N.lit.spill}}:N.lit),refraction:{paint:(ee)=>{let ue=ya(Ke),je=ue!==z.fill;z.fill=ue,ee.fillStyle=ue,ee.fillRect(0,0,S.W,S.H);let $e=ee.canvas,tt=`${$e.width}:${$e.height}:${S.L}:${S.T}:${Math.round(scrollX)}:${Math.round(scrollY)}`,Ge=performance.now();if(!z.ctx)z.ctx=z.canvas.getContext("2d");let pt={left:S.L,top:S.T,right:S.L+S.W,bottom:S.T+S.H},Ft=z.rigid&&z.size===`${$e.width}:${$e.height}`&&Math.abs(S.L-z.left+scrollX-z.sx)<0.05&&Math.abs(S.T-z.top+scrollY-z.sy)<0.05&&!z.pinned.some((g)=>{let b=g.getBoundingClientRect();return b.width>0&&b.height>0&&b.right>pt.left&&b.left<pt.right&&b.bottom>pt.top&&b.top<pt.bottom}),Vt=Ge-z.at>120,i=Ft&&z.scrolled;z.scrolled=!1;let s=!!z.ctx&&(z.stale||tt!==z.key&&!Ft||!ke&&Vt&&!i);if(clearTimeout(z.timer),z.timer=0,i&&Vt&&!s&&!ke)ao((g)=>z.timer=g,()=>{if(z.stale=!0,T)T.repaint=!0;if(F)F.repaint=!0;f?.wake()});if(z.ctx&&s){if(z.stale=!1,z.key=tt,z.at=Ge,z.size=`${$e.width}:${$e.height}`,z.left=S.L,z.top=S.T,z.sx=scrollX,z.sy=scrollY,z.canvas.width!==$e.width||z.canvas.height!==$e.height)z.canvas.width=$e.width,z.canvas.height=$e.height;z.ctx.setTransform(1,0,0,1,0,0),z.ctx.clearRect(0,0,$e.width,$e.height),z.ctx.setTransform(ee.getTransform());let g={pinned:[],touched:!1,loose:!1};Ln(z.ctx,document.body,{origin:{left:S.L,top:S.T},region:pt,skip:(b)=>b===u||b===c||b.hasAttribute("data-glass-skip"),onStale:()=>{z.stale=!0,Y()},found:g}),z.pinned=g.pinned,z.rigid=!g.loose&&!g.touched}return ee.save(),ee.setTransform(1,0,0,1,0,0),ee.drawImage(z.canvas,0,0),ee.restore(),s||je},refract:44,magnify:0,dispersion:se(0.12,0,Z),blurCenter:0.35,blurEdge:2.2,frost:se(be,ce,Z),blur:Qt.blur*Z,blurMix:Qt.frostMix},screenX:N.body.cx,screenY:N.body.cy}},Bt=(S,N)=>({height:N,paint:(z,Y)=>{jn(z,document.body,{left:S.L,top:S.T,width:S.W,height:S.H},Y,{skip:(Z)=>Z===u||Z===c||Z.hasAttribute("data-glass-skip"),onStale:Me})}}),Gt=(S,N)=>S.grow&&S.blob?{cx:S.grow.cx-N.L,cy:S.grow.cy-N.T,hx:S.grow.hx,hy:S.grow.hy,radius:S.grow.r,blob:void 0,glow:S.lit&&{...S.lit,x:S.lit.x-S.blob.x,y:S.lit.y-S.blob.y,halo:void 0},screenX:S.grow.cx,screenY:S.grow.cy}:null,qt=()=>{if(!u||!f)return;let S=f.resolveColor(En(u.parentElement));Ke=[S[0],S[1],S[2]];let N=0.2126*S[0]+0.7152*S[1]+0.0722*S[2]>0.5;if(K=N?[1,1,1]:[0,0,0],be=es,ce=N?Qt.tint:Qt.darkTint,me=N?[1,1,1]:Qt.dark,"glassFill"in u.dataset){let Y="glassReady"in u.dataset;if(Y)delete u.dataset.glassReady;let Z=f.resolveColor(getComputedStyle(u).backgroundColor);if(Y)u.dataset.glassReady="";if(Z[3]>0.02)K=[Z[0],Z[1],Z[2]],be=1,ce=fl,me=K,N=0.2126*K[0]+0.7152*K[1]+0.0722*K[2]>0.5}We=N;let z=N?"light":"dark";if(u.dataset.glassTone!==z)u.dataset.glassTone=z;if(c){if(c.dataset.glassTone!==z)c.dataset.glassTone=z;Qe=parseFloat(getComputedStyle(c).borderTopLeftRadius)||24;let Y=`${u.offsetWidth}px`;if(t&&c.style.width!==Y)c.style.width=Y}},an=(S)=>{let N=S?.parentElement,z=S?.getContext("2d");if(f=dn(),!S||!N||!z||!f)return()=>{};let Y=f;if(u=N,N.dataset.glassAnchor="",l)N.dataset.glassTempo=l;let Z=ss(),fe=[Z],ee=(m,E)=>{let R=Ue()?1:0,te=!!W();if(E){if(k.x=_.x=x.x=D.x=R,k.v=_.v=x.v=D.v=V.x=V.v=P.x=P.v=0,xe=!1,bt(R,m,!0),I=[],at=null,!R)Ze();return ke=!1}if(R&&k.x===0&&!rt){if(!ge&&!B&&p.x<0.08)ft(void 0,void 0,1,!1,!0);for(let pe of[...fe,nn])if(pe)pe.stale=!0;I=[],Tt=0}if(d){if(rt=!!R,R&&!te)return ke=!0;let pe=R?{omega:2*Math.PI/Math.max(a()?ia.menu.open:Ut.open,0.05),zeta:1-H(Ut.openBounce,0,0.95)}:{omega:2*Math.PI/Math.max(a()?ia.menu.close:Ut.close,0.05),zeta:1-H(Ut.closeBounce,0,0.95)};if(ke=ot(k,R,pe,m),bt(R,m,!1),!R&&k.x<=0.012&&Math.abs(k.v)<=0.15){if(k.x=k.v=0,!Q)Q=!0,bt(0,m,!0),Ze(),Me();ke=!1}else Q=!1;return ke}if(a()){let pe=o?ia.morph:ia.stretch;m*=R?pe.open:pe.close}if(R)A=0,xe=!1;else if(o&&at===null&&k.x>0.004&&A<De.closeDelay)return A+=m,ke=!0;let U=o&&De.closeSoft>0.5;if(!R&&at===null&&I.length>1&&k.x>0.004&&!U){let pe=(c?.querySelectorAll(Mo).length??0)*Mt.itemsGap+Mt.itemsFade,Te=I.length-1,ze=(ve)=>o?Math.abs(ve.open-1)<0.012&&Math.abs(ve.cross-1)<0.012&&ve.calm>0.95&&Math.abs(ve.rc)<0.01&&ve.drop>0.995:ve.open>=0.995&&ve.bridge<=0.02&&ve.reveal>=pe;while(Te>0&&ze(I[Te]))Te--;at=I[Math.min(Te+1,I.length-1)].t}if(R&&at!==null){let pe=at;I=I.filter((Te)=>Te.t<=pe),Tt=pe,at=null,k.v=_.v=x.v=V.v=P.v=0,rt=k.x>0.02}if(at!==null){if(at-=m*(o?De.closePace:Mt.closeSpeed/Math.max(Mt.openSpeed,0.1)),at<=0)return at=null,I=[],k.x=k.v=_.x=_.v=x.x=x.v=D.x=D.v=V.x=V.v=P.x=P.v=0,rt=yt=Ne=!1,bt(0,m,!0),we(),Ze(),Me(),ke=xe;let pe=I.length-2;while(pe>0&&I[pe].t>at)pe--;let Te=I[pe],ze=I[pe+1],ve=H((at-Te.t)/Math.max(ze.t-Te.t,0.0001));return k.x=se(Te.open,ze.open,ve),V.x=se(Te.bridge,ze.bridge,ve),P.x=se(Te.rc,ze.rc,ve),_.x=se(Te.cross,ze.cross,ve),x.x=se(Te.calm,ze.calm,ve),D.x=se(Te.drop,ze.drop,ve),D.v=0,k.v=_.v=x.v=V.v=P.v=0,yt=Te.snapped,Ne=nt,bt(0,m,!1,se(Te.reveal,ze.reveal,ve)),ke=!0}if(o){let pe={omega:U?De.closeSpeed:De.openSpeed*1.5,zeta:1},Te=Math.max(De.weight,0.1);if(R&&!rt)if(rt=!0,k.x>0.02)y=Math.max(De.openDelay,De.dropDelay);else y=0,P.v+=De.kick/Te;if(!R)rt=!1;let ze=R===1&&y<De.openDelay;if(R)y+=m;let ve=ze||ot(k,R,R?{omega:De.openSpeed,zeta:De.openDamping}:pe,m),lt=ze||ot(_,R,R?{omega:De.crossSpeed,zeta:De.crossDamping}:pe,m),de=ze||ot(x,R,R?{omega:De.calmSpeed,zeta:1}:pe,m),ht=R===1&&y>=De.dropDelay,vt=R===1&&!ht||ot(D,ht?1:R,R?{omega:De.dropSpeed,zeta:Math.min(De.dropDamping,1)}:pe,m),st=ot(P,0,R||xe?{omega:De.swingSpeed/Math.sqrt(Te),zeta:Math.min(De.swingDamping,0.999)}:pe,m);if(st&&Math.abs(P.x)<0.006&&Math.abs(P.v)<0.02)P.x=P.v=0,st=!1;if(bt(R,m,!1),!R&&Math.max(k.x,_.x,x.x)<0.004){if(k.x||_.x||x.x)we(),st=xe;if(k.x=k.v=_.x=_.v=x.x=x.v=D.x=D.v=0,!st)P.x=P.v=0,xe=!1;if(xe||!Q)Ze(),Me();return Q=!xe,ke=xe}if(Q=!1,ke=ve||lt||de||st||vt,R&&ke&&I.length<1500)Tt+=m,I.push({t:Tt,open:k.x,bridge:0,rc:P.x,reveal:Ve,snapped:!1,cross:_.x,calm:x.x,drop:D.x});return ke}let Se=Math.max(Mt.weight,0.1),ae=Mt.kick/Se,ne=ot(k,R,R?{omega:Mt.openSpeed,zeta:Mt.openDamping}:{omega:Mt.closeSpeed,zeta:0.7},m),Ye=te&&(R?k.x<Mt.detachAt:!0),dt=ot(V,Ye?1:0,Ye||!R?bl:yt?xl:{omega:Mt.snapSpeed,zeta:1},m);if(R&&!rt&&k.x>0.02)rt=!0,P.v+=ae*0.5;if(!R)rt=yt=!1;if(Ne&&!nt&&R&&!yt)yt=!0,P.v+=ae;if(!Ne&&nt&&!R)P.v+=ae*0.5;Ne=nt;let ye=ot(P,0,{omega:Mt.recoilSpeed/Math.sqrt(Se),zeta:Math.min(Mt.recoilDamping,0.999)},m);if(ye&&Math.abs(P.x)<0.006&&Math.abs(P.v)<0.02)P.x=P.v=0,ye=!1;let zt=bt(R,m,!1);if(!R&&k.x<0.004)Ze();if(ke=ne||dt||ye||zt,R&&ke&&I.length<1500)Tt+=m,I.push({t:Tt,open:k.x,bridge:V.x,rc:P.x,reveal:Ve,snapped:yt,cross:0,calm:0,drop:0});return ke},ue={canvas:S,ctx:z,dirty:!0,visible:!1,choices:d,pull:!0,grow:1,step:(m,E)=>{let R=Ue(),te=E||R!==L&&Re;L=R;let U=ee(m,te);return Be(m,te)||U},lens:(m)=>{if(m)qt();let E=hn();if(!E)return null;if(et(E),E.onPanel||E.grow&&E.parted&&Ct)return null;let{a:R}=E,te=o?Math.ceil(Math.abs(De.throw)*De.kick/(Math.sqrt(Math.max(De.weight,0.1))*Math.max(De.swingSpeed,1))):0,U=Math.ceil(Math.max(0,E.stretch.x-1)*R.width*0.5),Se=Math.ceil(Math.max(0,E.stretch.y-1)*R.height*0.5),ae={L:Math.floor(R.left-Ia-U),T:Math.floor(R.top-Ia-te-Se),W:Math.ceil(R.width+2*(Ia+U))+1,H:Math.ceil(R.height*1.8+2*(Ia+Se)+te)+1},ne=E.sc*E.stretch.x,Ye=E.sc*E.stretch.y;At(S,"transform-origin",`${R.left+R.width/2-ae.L}px ${R.top+R.height/2-ae.T}px`),At(S,"scale",ne===1&&Ye===1?"":ne===Ye?(1/ne).toFixed(6):`${(1/ne).toFixed(6)} ${(1/Ye).toFixed(6)}`);let dt=ml;return At(S,"clip-path",E.c&&Ct&&!E.parted?`inset(${E.seam.top-ae.T-dt}px ${ae.L+ae.W-E.seam.right-dt}px ${ae.T+ae.H-E.seam.bottom-dt}px ${E.seam.left-ae.L-dt}px)`:""),{...$t(ae,E,Z,Me,E.grow?E.card:0),reflection:Bt(ae,R.height),blob:E.parted?void 0:E.blob,...Gt(E,ae),left:ae.L-R.left-E.edge.hostLeft,top:ae.T-R.top-E.edge.hostTop}},drawn:()=>{if(qe)return;qe=!0,N.dataset.glassReady=""},lost:()=>{if(qe=!1,delete N.dataset.glassReady,ue.grow=1,delete N.dataset.glassMorphing,c)c.dataset.glassOff="";Ze()}};T=ue;let je=()=>N.matches(":disabled, [aria-disabled='true']"),$e=(m)=>{if(je()||m.button>0||Pn.has(m))return;ge=!0,ft(m.clientX,m.clientY),Me()},tt=()=>{ge=!1,Me()},Ge=null,pt=(m)=>{if(Pn.has(m)||m.button!==0||m.pointerType==="touch"||!(m.target instanceof Element))return;let E=m.target.closest("[aria-haspopup]");if(!E||!N.contains(E)||E.matches(":disabled, [data-disabled], [aria-disabled='true']"))return;if(E.getAttribute("aria-expanded")==="true"||Ue())return;m.stopPropagation(),Ge={id:m.pointerId,control:E},$e(m)},Ft=(m)=>{let E=Ge;if(!E||m.pointerId!==E.id)return;if(Ge=null,ge=!1,Me(),m.type!=="pointerup"||!(m.target instanceof Node)||!E.control.contains(m.target))return;let R=new PointerEvent("pointerdown",{bubbles:!0,cancelable:!0,composed:!0,view:window,pointerId:m.pointerId,pointerType:m.pointerType,isPrimary:m.isPrimary,button:0,buttons:1,pressure:0.5,width:m.width,height:m.height,clientX:m.clientX,clientY:m.clientY,screenX:m.screenX,screenY:m.screenY,ctrlKey:m.ctrlKey,shiftKey:m.shiftKey,altKey:m.altKey,metaKey:m.metaKey});Pn.add(R),E.control.dispatchEvent(R),Me()},Vt=(m)=>{if(m.pointerType!=="mouse"||je())return;J=!0,Me()},i=()=>{ge=J=!1,Me()},s=()=>{Re=!0},g=()=>{Re=!1};addEventListener("keydown",s,{capture:!0}),addEventListener("pointerdown",g,{capture:!0}),N.addEventListener("pointerdown",pt,{capture:!0}),addEventListener("pointerup",Ft,{capture:!0}),addEventListener("pointercancel",Ft,{capture:!0}),N.addEventListener("pointerdown",$e),N.addEventListener("pointerup",tt),N.addEventListener("pointercancel",tt),N.addEventListener("pointerenter",Vt),N.addEventListener("pointerleave",i);let b=new IntersectionObserver(([m])=>{ue.visible=m.isIntersecting,Me()});b.observe(N);let h=new ResizeObserver(Me);h.observe(N);let M=(m)=>{if(!(m.target instanceof Element)){for(let E of[...fe,nn])if(E)E.scrolled=!0}if(T)T.repaint=!0;if(F)F.repaint=!0;Y.wake()};return addEventListener("scroll",M,{passive:!0,capture:!0}),Y.add(ue),()=>{removeEventListener("keydown",s,{capture:!0}),removeEventListener("pointerdown",g,{capture:!0}),N.removeEventListener("pointerdown",pt,{capture:!0}),removeEventListener("pointerup",Ft,{capture:!0}),removeEventListener("pointercancel",Ft,{capture:!0}),N.removeEventListener("pointerdown",$e),N.removeEventListener("pointerup",tt),N.removeEventListener("pointercancel",tt),N.removeEventListener("pointerenter",Vt),N.removeEventListener("pointerleave",i);for(let m of["--glass-sway-y","--glass-sway-sx","--glass-sway-sy","--glass-label","--glass-label-blur","--glass-lit"])N.style.removeProperty(m);delete N.dataset.glassAnchor,delete N.dataset.glassMorphing,j(""),ge=J=!1,Y.remove(ue),z.clearRect(0,0,S.width,S.height),b.disconnect(),h.disconnect(),removeEventListener("scroll",M,{capture:!0});for(let m of fe)clearTimeout(m.timer);delete N.dataset.glassReady,delete N.dataset.glassTone,T=null,u=null}},nn=null;return{setTrigger:an,setPanel:(S,N,z)=>{let Y=S?.parentElement,Z=S?.getContext("2d");if(!S||!Y||!Z)return()=>{};let fe=dn();if(!fe)return Y.dataset.glassOff="",()=>{};f=fe,c=Y,w=N;let ee=nn=ss(),ue={canvas:S,ctx:Z,dirty:!0,visible:Y.hasAttribute("data-open"),choices:d,step:()=>ke,lens:(i)=>{if(i)qt();let s=hn();if(!s?.c||s.t<0.004&&!Ue())return Ct=!1,null;let{a:g,c:b}=s,h=Math.floor(Math.min(g.left,b.left)-yo),M=o?r*De.drop:0,m=Math.floor(Math.min(g.top,b.top)-yo-Math.max(M,0)),E={L:h,T:m,W:Math.ceil(Math.max(g.right,b.right)+yo-h),H:Math.ceil(Math.max(g.bottom,b.bottom)+pl+Math.max(-M,0)-m)},R=s.seam.left-h,te=s.seam.top-m;if(At(S,"clip-path",s.parted||s.morph?"":`path(evenodd,"M0 0H${E.W}V${E.H}H0Z M${R} ${te}H${s.seam.right-h}V${s.seam.bottom-m}H${R}Z")`),z&&s.blob){let ae=s.body.cx+s.blob.x,ne=s.body.cy+s.blob.y;At(z,"inset",`${(ne-s.blob.hy-b.top-s.edge.top).toFixed(1)}px ${(b.right-ae-s.blob.hx-s.edge.left).toFixed(1)}px ${(b.bottom-ne-s.blob.hy-s.edge.top).toFixed(1)}px ${(ae-s.blob.hx-b.left-s.edge.left).toFixed(1)}px`),At(z,"border-radius",`${s.blob.r.toFixed(1)}px`),At(z,"opacity",s.out.toFixed(3))}let U=s.parted&&s.blob&&!s.grow?{cx:s.body.cx+s.blob.x-E.L,cy:s.body.cy+s.blob.y-E.T,hx:s.blob.hx,hy:s.blob.hy,radius:s.blob.r,blob:void 0,glow:s.lit&&s.lit.blob?{...s.lit,x:s.lit.x-s.blob.x,y:s.lit.y-s.blob.y,halo:{around:"body",amount:s.out*s.lit.spill}}:void 0,screenX:s.body.cx+s.blob.x,screenY:s.body.cy+s.blob.y}:{},Se=!s.parted&&!s.morph&&T?T:void 0;if(s.grow)return{...$t(E,s,ee,Me,s.card),...Gt(s,E),reflection:s.parted?void 0:Bt(E,g.height),lightOf:Se,left:h-b.left-s.edge.left,top:m-b.top-s.edge.top};return{...$t(E,s,ee,Me,s.parted?1:s.morph?s.card:0),...U,lightOf:Se,left:h-b.left-s.edge.left,top:m-b.top-s.edge.top}},drawn:()=>{if(Ct)return;if(Ct=!0,T)T.dirty=!0},lost:()=>{Y.dataset.glassOff=""}};F=ue;let je=(i)=>!!i&&!i.matches("[data-disabled], [aria-disabled='true']"),$e=(i)=>{if(i.button>0||!(i.target instanceof Element)||!je(i.target.closest(ts)))return;ft(i.clientX,i.clientY,1,!0),Me()},tt=(i)=>{if(i.key!=="Enter"&&i.key!==" ")return;let s=document.activeElement?.closest(ts)??Y.querySelector(`${Mo}[data-highlighted]`);if(!je(s)||!Y.contains(s))return;let g=s.getBoundingClientRect();ft(g.left+g.width/2,g.top+g.height/2,1,!0),Me()};Y.addEventListener("pointerdown",$e),Y.addEventListener("keydown",tt);let Ge=/--glass-(?:items|out|gap|fade|ride-x|ride-y|zoom|clip|soft)\s*:[^;]*;?\s*/g,pt=new MutationObserver((i)=>{let s=(Y.getAttribute("style")??"").replace(Ge,"");if(i.every((g)=>g.attributeName==="style")){if(i.some((g)=>(g.oldValue??"").replace(Ge,"")!==s)){if(T)T.repaint=!0;ue.repaint=!0,fe.wake()}return}if(Ue())ue.visible=!0;Me()});pt.observe(Y,{attributes:!0,attributeOldValue:!0,attributeFilter:["data-open","data-closed","data-ending-style","data-side","style"]});let Ft=new ResizeObserver(Me);Ft.observe(Y);let Vt=new IntersectionObserver(([i])=>{ue.visible=i.isIntersecting,Me()});return Vt.observe(Y),fe.add(ue),Me(),()=>{fe.remove(ue),Y.removeEventListener("pointerdown",$e),Y.removeEventListener("keydown",tt),Z.clearRect(0,0,S.width,S.height),pt.disconnect(),Ft.disconnect(),Vt.disconnect(),delete Y.dataset.glassTone,F=null,clearTimeout(ee.timer),nn=null,Ct=!1,c=null,w=null,Me()}},setTempo:(S)=>{if(l=S,!u)return;if(S)u.dataset.glassTempo=S;else delete u.dataset.glassTempo}}}var us="[position-try-fallbacks:none]! data-[side=bottom]:-translate-y-1/2 data-[side=top]:translate-y-1/2 data-[side=bottom]:[transform:translateY(calc(var(--anchor-height)*-0.5))] data-[side=top]:[transform:translateY(calc(var(--anchor-height)*0.5))]",cs="data-[side=bottom]:[transform:translateY(calc(var(--anchor-height)*-1))] data-[side=top]:[transform:translateY(var(--anchor-height))]",Ua=dl(null),ds={position:"absolute",zIndex:-1,maxWidth:"none",pointerEvents:"none",width:0,height:0};function hs({popup:t}){let e=Ha(null),n=Ha(null),l=Ha(null);return is(()=>t.setPanel(e.current,n.current,l.current),[t]),To(gs,{children:[Tn("canvas",{ref:e,"aria-hidden":!0,style:ds}),Tn("span",{ref:n,"aria-hidden":!0,"data-glass-hold":""}),Tn("span",{ref:l,"aria-hidden":!0,"data-glass-card-shadow":""})]})}function fs({popup:t}){let e=Ha(null);return is(()=>t.setTrigger(e.current),[t]),To(gs,{children:[Tn(ua,{}),Tn("style",{href:"liquid-glass-popup",precedence:"default",children:Rl}),Tn("canvas",{ref:e,"aria-hidden":!0,style:ds})]})}function Cl({children:t,delay:e=0,className:n}){return To("span",{className:n,children:[Tn("span",{className:"sr-only",children:t}),Tn("span",{"aria-hidden":!0,style:{"--glass-at":`${e}s`},children:Array.from(t,(l,a)=>Tn("span",{"data-glass-char":"",style:{"--glass-c":a},children:l},a))})]})}var ms=(t)=>cl.map(t,(e)=>typeof e==="string"&&e.trim()?Tn(Cl,{children:e}):e);function ps({matchWidth:t=!1,opening:e="stretch",from:n="top",tempo:l}={}){let a=hl(()=>kl(t,e,n),[t,e,n]);return a.setTempo(l),a}import{jsx as Gn,jsxs as Ss}from"react/jsx-runtime";var Ro=Bl(void 0);function vs({children:t,over:e,from:n="top",tempo:l,...a}){let o=ps({opening:e?"morph":"stretch",from:n,tempo:l});return Gn(Ll,{...a,children:Gn(Ro.Provider,{value:e,children:Gn(Ua.Provider,{value:o,children:t})})})}function ws({children:t,asChild:e=!1,className:n="",...l}){let a=Xa(Ua),o=Xa(Ro);if(e||!a)return Gn(bs,{render:xs.only(t),...l});return Ss(bs,{"data-glass-host":"",className:`inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-black/10 bg-white/60 px-5 text-sm font-semibold whitespace-nowrap text-neutral-900 outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900 [&_svg]:size-4 [&_svg]:shrink-0 ${n}`,...l,children:[Gn(fs,{popup:a}),Gn("span",{className:"inline-flex items-center gap-[inherit]",children:o?ms(t):t})]})}function ys({children:t,className:e="",sideOffset:n,align:l="center",...a}){let o=Xa(Ua),d=Xa(Ro),r=d==="center";return Ss(Pl,{"data-glass-popup":"","data-glass-skip":"",sideOffset:n??(d?0:12),align:l,className:`group/glass min-w-44 rounded-3xl p-1.5 text-[15px] text-neutral-900 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900 ${d&&n===void 0?r?us:cs:""} ${e}`,...a,...r?{side:"bottom"}:null,children:[o&&Gn(hs,{popup:o}),Gn("div",{"data-glass-list":"",className:"flex flex-col",children:xs.toArray(t).map((f,u)=>Gl(f)?Fl(f,{style:{"--glass-i":u,...f.props.style}}):f)})]})}function Ms({className:t="",...e}){return Gn(Al,{className:`relative flex h-10 cursor-pointer items-center gap-2.5 rounded-2xl px-3.5 font-medium whitespace-nowrap outline-none select-none data-[disabled]:cursor-not-allowed data-[highlighted]:bg-current/10 data-[destructive]:text-red-600 group-data-[glass-tone=dark]/glass:data-[destructive]:text-red-400 [&_svg]:size-4 [&_svg]:shrink-0 ${t}`,...e})}zn();function qa(t,e,n){let l=Es(t),a=null,o=e;function d(){let[r,f]=Dl(e);return Ol(()=>{if(a=f,o!==r)f(o);return()=>{a=null}},[]),n(r)}return l.render(xn(d)),{set:(r)=>{o=r,a&&a(r)},unmount:()=>l.unmount()}}function zl(t,e){return qa(t,e.value,(n)=>xn(nr,{"aria-label":e.label,value:n,size:e.size||"md",className:e.className||"",highlightClassName:e.highlightClassName,options:e.options.map((l)=>({value:l.value,label:e.allLabels||l.value===n?l.label:"","aria-label":l.label,icon:!l.iconHtml?void 0:xn("span",{className:"gtIcon"+(l.value===n?" on":""),"data-icon":l.value,"aria-hidden":!0,dangerouslySetInnerHTML:{__html:l.iconHtml}})})),onValueChange:(l)=>{e.onChange(l)}}))}function _l(t,e){return qa(t,e.checked,(l)=>xn(Sr,{checked:l,label:e.label||"",size:e.size,theme:e.theme,disabled:e.disabled,onChange:(a)=>e.onChange(a)}))}function Il(t,e){return qa(t,e.init,(n)=>xn(vs,{over:e.over||"center"},xn(ws,{"aria-label":e.ariaLabel},n.label),xn(ys,null,n.items.map((l)=>xn(Ms,{key:l.value,onSelect:()=>e.onSelect(l.value)},xn("span",{style:{display:"flex",alignItems:"baseline",gap:8,fontWeight:l.value===n.value?700:500}},l.label,l.sub?xn("small",{style:{opacity:0.55,fontWeight:400}},l.sub):null))))))}function Wl(t,e){return qa(t,{label:e.label,disabled:!1},(n)=>xn(Zr,{onAction:e.onAction,pendingLabel:e.pending,successLabel:e.success,errorLabel:e.error,material:e.material||"tinted",sweep:e.sweep,size:e.size,className:e.className,disabled:n.disabled,resetAfter:e.resetAfter??1800},n.label))}var $a=new WeakMap;function Hl(t,e={}){if($a.has(t))return $a.get(t);if(t.setAttribute("data-glass-host",""),getComputedStyle(t).position==="static")t.style.position="relative";let n=document.createElement("div"),l=Es(n);l.render(Nl(xn(Ta,{material:e.material??"clear",...e}),t));let a=()=>{l.unmount(),t.removeAttribute("data-glass-host"),$a.delete(t)};return $a.set(t,a),a}window.LG2={mountTabs:zl,mountSwitch:_l,mountDropdown:Il,mountAction:Wl,attachGlass:Hl,engine:()=>dn()};export{Hl as attachGlass,Wl as mountAction,Il as mountDropdown,_l as mountSwitch,zl as mountTabs};
