// Les parties de KAPLAY réécrites pour les vieux téléphones (utilisé par dev/kaplay-es2017.cjs). Même image, au triangle près : seul le calcul change.
// L'original crée des dizaines de petits objets par dessin et par lettre, recalcule chaque texte et retrie chaque liste à chaque image : un Huawei Y6 y passait
// l'essentiel de son temps. Ici, un dessin = six nombres et huit cases d'un tableau déjà prêt.
// Noms courts = ceux de KAPLAY 3001.0.19 : a (état interne), E (vec2), fe (matrice), q (quad), j (couleur), ce (asset), ni (shader), _e (ancre), Vt (texture), it (quad)…

/** Fonctions et méthodes remplacées en entier : nom -> nouveau texte. */
exports.functions = {
  // Position / échelle : sans liste d'arguments ni copie inutile.
  X: `function X(t,e){if(t===void 0)return;t instanceof E||(t=e===void 0?v(t):v(t,e));if(t.x===0&&t.y===0)return;a.gfx.transform.translate(t)}`,
  rt: `function rt(t,e){if(t===void 0)return;t instanceof E||(t=e===void 0?v(t):v(t,e));if(t.x===1&&t.y===1)return;a.gfx.transform.scale(t)}`,
  // Pile des positions : les matrices sont réutilisées (tout est en 2D : six nombres suffisent).
  ge: `function ge(){let t=a.gfx.transform,e=Z_P.pop()||new fe,n=t.m,r=e.m;r[0]=n[0],r[1]=n[1],r[4]=n[4],r[5]=n[5],r[12]=n[12],r[13]=n[13],a.gfx.transformStack.push(t),a.gfx.transform=e}`,
  me: `function me(){let t=a.gfx.transformStack;t.length>0&&(Z_P.push(a.gfx.transform),a.gfx.transform=t.pop())}`,

  // Dessin général (polygones, traits, coins arrondis) : écrit directement dans le tableau d'envoi.
  Le: `function Le(t,e,n=!1,r,o,s=Z_U){
    let i=r||a.gfx.defTex,m=o?ni(o):a.gfx.defShader;if(!m||m instanceof ce)return;
    let u=a.gfx.renderer,c=ie(),p=ue();Z_c(a.gfx.fixed||n);
    u.room(a.gfx.ggl.gl.TRIANGLES,t.length*8,e.length,m,i,s);
    let b=u.vdata,l=u.vn,h=l/8,d=u.white,C=u.idata,g=u.in;
    for(let y=0;y<t.length;y++){let O=t[y],A=O.pos,R=O.color;
      b[l++]=(A.x*Z_M[0]+A.y*Z_M[2]+Z_M[4])/c*2-1,b[l++]=-(A.x*Z_M[1]+A.y*Z_M[3]+Z_M[5])/p*2+1;
      d?(b[l++]=d[0],b[l++]=d[1]):(b[l++]=O.uv.x,b[l++]=O.uv.y);
      b[l++]=R.r/255,b[l++]=R.g/255,b[l++]=R.b/255,b[l++]=O.opacity}
    for(let y=0;y<e.length;y++)C[g++]=e[y]+h;
    u.vn=l,u.in=g}`,

  // Un rectangle d'image : déplacer, tourner, agrandir, ancrer.
  it: `function it(t){
    if(t.width===void 0||t.height===void 0)throw new Error('drawUVQuad() requires property "width" and "height".');
    let e=t.quad,n=_e(t.anchor||mt);
    Z_q(t.tex,e?e.x:0,e?e.y:0,e?e.w:1,e?e.h:1,t.width,t.height,t.pos,t.angle,t.scale,n.x*(t.width*-.5),n.y*(t.height*-.5),t.flipX,t.flipY,t.color,t.opacity,t.fixed,t.shader,t.uniform)}`,

  // Un texte déjà mis en page : une lettre = un rectangle.
  He: `function He(t){
    let e=t.opt,n=_e(e.anchor||"topleft"),r=t.chars;ge(),X(e.pos),Ye(e.angle),X(new E((n.x+1)*t.width*-.5,(n.y+1)*t.height*-.5));
    for(let o=0;o<r.length;o++){let s=r[o],i=s.quad;Z_q(s.tex,i.x,i.y,i.w,i.h,s.width,s.height,s.pos,s.angle,s.scale,0,0,!1,!1,s.color,s.opacity,e.fixed,e.shader,e.uniform)}
    me()}`,

  // Mémoire du navigateur vers la puce : tableaux préparés une fois, et un tampon différent à chaque envoi (réécrire un tampon en cours de lecture fige les vieilles puces).
  Yn: `Yn=class{
    ctx;vdata;idata;vn=0;in=0;white=null;plain=null;stride;maxVertices;maxIndices;vertexFormat;numDraws=0;curPrimitive=null;curTex=null;curShader=null;curUniform=Z_U;ring=[];turn=0;
    constructor(e,n,r,o){this.vertexFormat=n,this.ctx=e,this.stride=n.reduce((s,i)=>s+i.size,0),this.maxVertices=r,this.maxIndices=o,this.vdata=new Float32Array(r),this.idata=new Uint16Array(o);
      for(let s=0;s<32;s++){let i=e.gl.createBuffer(),m=e.gl.createBuffer();if(!i||!m)throw new Error("Failed to create vertex buffer");this.ring.push([i,m])}}
    room(e,n,r,o,s,i){
      let m=e===this.curPrimitive&&o===this.curShader&&(i===this.curUniform||Ln(this.curUniform,i)),u=this.curTex,c=null;
      if(m&&s!==u){
        if(s===this.plain&&u&&u.white)s=u,c=u.white;
        else if(u===this.plain&&s&&s.white){for(let p=2;p<this.vn;p+=8)this.vdata[p]=s.white[0],this.vdata[p+1]=s.white[1];this.curTex=s}}
      (!m||s!==this.curTex||this.vn+n>this.maxVertices||this.in+r>this.maxIndices)&&(this.flush(),this.curPrimitive=e,this.curShader=o,this.curTex=s,this.curUniform=i);
      this.white=c}
    push(e,n,r,o,s=null,i=Z_U){this.room(e,n.length,r.length,o,s,i);let m=this.vn/this.stride;this.vdata.set(n,this.vn),this.vn+=n.length;for(let u=0;u<r.length;u++)this.idata[this.in++]=r[u]+m}
    flush(){
      if(!this.curPrimitive||!this.curShader||this.vn===0||this.in===0)return;
      let e=this.ctx.gl,n=this.ring[this.turn=(this.turn+1)%this.ring.length];
      this.ctx.pushArrayBuffer(n[0]),e.bufferData(e.ARRAY_BUFFER,this.vdata.subarray(0,this.vn),e.DYNAMIC_DRAW),this.ctx.pushElementArrayBuffer(n[1]),e.bufferData(e.ELEMENT_ARRAY_BUFFER,this.idata.subarray(0,this.in),e.DYNAMIC_DRAW);
      this.ctx.setVertexFormat(this.vertexFormat),this.curShader.bind(),this.curShader.send(this.curUniform),this.curTex&&this.curTex.bind(),e.drawElements(this.curPrimitive,this.in,e.UNSIGNED_SHORT,0),this.curTex&&this.curTex.unbind(),this.curShader.unbind(),this.ctx.popArrayBuffer(),this.ctx.popElementArrayBuffer(),
      this.vn=0,this.in=0,this.numDraws++}
    free(){let e=this.ctx.gl;for(let n of this.ring)e.deleteBuffer(n[0]),e.deleteBuffer(n[1])}}`
};

/** Fonctions ajoutées (à côté de Le). */
exports.added = `
var Z_U={},Z_P=[],Z_M=new Float64Array(6);
/* caméra × position courante -> Z_M */
function Z_c(t){let e=a.gfx.transform.m;if(t)Z_M[0]=e[0],Z_M[1]=e[1],Z_M[2]=e[4],Z_M[3]=e[5],Z_M[4]=e[12],Z_M[5]=e[13];
  else{let n=a.game.cam.transform.m;Z_M[0]=n[0]*e[0]+n[4]*e[1],Z_M[1]=n[1]*e[0]+n[5]*e[1],Z_M[2]=n[0]*e[4]+n[4]*e[5],Z_M[3]=n[1]*e[4]+n[5]*e[5],Z_M[4]=n[0]*e[12]+n[4]*e[13]+n[12],Z_M[5]=n[1]*e[12]+n[5]*e[13]+n[13]}}
/* Rien n'est envoyé pour un objet tout à fait transparent (opacité 0) : la puce graphique repeignait l'écran entier trois fois par image pour des voiles invisibles.
   un rectangle : image t, part (e,n,r,o) de l'image, taille s × i, puis place, angle, échelle, décalage d'ancre, miroirs, couleur, opacité */
function Z_q(t,e,n,r,o,s,i,m,u,c,p,b,l,h,d,C,g,y,O){
  if(s<=0||i<=0||C===0)return;
  let A=y?ni(y):a.gfx.defShader;if(!A||A instanceof ce)return;
  let R=a.gfx.transform.m,V=R[0],x=R[1],w=R[4],S=R[5],G=R[12],M=R[13];
  if(m!==void 0){m instanceof E||(m=v(m));G+=V*m.x+w*m.y,M+=x*m.x+S*m.y}
  if(u){let D=ae(-u),L=Math.cos(D),U=Math.sin(D),H=V,Y=x,_=w,K=S;V=H*L+Y*U,x=-H*U+Y*L,w=_*L+K*U,S=-_*U+K*L}
  if(c!==void 0){c instanceof E||(c=v(c));V*=c.x,w*=c.y,x*=c.x,S*=c.y}
  if(p!==0||b!==0)G+=V*p+w*b,M+=x*p+S*b;
  if(!a.gfx.fixed&&!g){let D=a.game.cam.transform.m,L=V,U=w,H=G;V=D[0]*L+D[4]*x,x=D[1]*L+D[5]*x,w=D[0]*U+D[4]*S,S=D[1]*U+D[5]*S,G=D[0]*H+D[4]*M+D[12],M=D[1]*H+D[5]*M+D[13]}
  let k=ie(),$=ue(),Z=s/2,Q=i/2,x0=(-Z*V+Q*w+G)/k*2-1,y0=-(-Z*x+Q*S+M)/$*2+1,x1=(-Z*V+-Q*w+G)/k*2-1,y1=-(-Z*x+-Q*S+M)/$*2+1,x2=(Z*V+-Q*w+G)/k*2-1,y2=-(Z*x+-Q*S+M)/$*2+1,x3=(Z*V+Q*w+G)/k*2-1,y3=-(Z*x+Q*S+M)/$*2+1;
  if(x0<=-1&&x1<=-1&&x2<=-1&&x3<=-1||x0>=1&&x1>=1&&x2>=1&&x3>=1||y0<=-1&&y1<=-1&&y2<=-1&&y3<=-1||y0>=1&&y1>=1&&y2>=1&&y3>=1)return;
  let T=t||a.gfx.defTex,N=a.gfx.renderer;N.room(a.gfx.ggl.gl.TRIANGLES,32,6,A,T,O||Z_U);
  let F=N.vdata,B=N.vn,W0=N.idata,I0=N.in,m0=B/8,u0,u1,v0,v1;
  if(N.white)u0=u1=N.white[0],v0=v1=N.white[1];
  else{let D=t?.1/t.width:0,L=t?.1/t.height:0;u0=e+D,v0=n+L,u1=u0+(r-D*2),v1=v0+(o-L*2);if(l){let U=u0;u0=u1,u1=U}if(h){let U=v0;v0=v1,v1=U}}
  let c0=d?d.r/255:1,c1=d?d.g/255:1,c2=d?d.b/255:1,c3=C===void 0||C===null?1:C;
  F[B]=x0,F[B+1]=y0,F[B+2]=u0,F[B+3]=v1,F[B+4]=c0,F[B+5]=c1,F[B+6]=c2,F[B+7]=c3,
  F[B+8]=x1,F[B+9]=y1,F[B+10]=u0,F[B+11]=v0,F[B+12]=c0,F[B+13]=c1,F[B+14]=c2,F[B+15]=c3,
  F[B+16]=x2,F[B+17]=y2,F[B+18]=u1,F[B+19]=v0,F[B+20]=c0,F[B+21]=c1,F[B+22]=c2,F[B+23]=c3,
  F[B+24]=x3,F[B+25]=y3,F[B+26]=u1,F[B+27]=v1,F[B+28]=c0,F[B+29]=c1,F[B+30]=c2,F[B+31]=c3,
  W0[I0]=m0,W0[I0+1]=m0+1,W0[I0+2]=m0+3,W0[I0+3]=m0+1,W0[I0+4]=m0+2,W0[I0+5]=m0+3,N.vn=B+32,N.in=I0+6}
/* rectangle uni sans arrondi ni contour (la moitié des dessins du jeu) */
function Z_r2(t,e,n,r,o,s,i,m,V){
  if(e<=0||n<=0||s===0)return;
  let u=i?ni(i):a.gfx.defShader;if(!u||u instanceof ce)return;
  let c=_e(r||mt),p=(c.x+1)*(e*-.5),b=(c.y+1)*(n*-.5),l=a.gfx.transform.m,h=l[12],d=l[13];
  if(V!==void 0){V instanceof E||(V=v(V));l[12]+=l[0]*V.x+l[4]*V.y,l[13]+=l[1]*V.x+l[5]*V.y}
  (p!==0||b!==0)&&(l[12]+=l[0]*p+l[4]*b,l[13]+=l[1]*p+l[5]*b),Z_c(a.gfx.fixed||t),l[12]=h,l[13]=d;
  let C=ie(),g=ue(),x0=Z_M[4]/C*2-1,y0=-Z_M[5]/g*2+1,x1=(e*Z_M[0]+Z_M[4])/C*2-1,y1=-(e*Z_M[1]+Z_M[5])/g*2+1,x2=(e*Z_M[0]+n*Z_M[2]+Z_M[4])/C*2-1,y2=-(e*Z_M[1]+n*Z_M[3]+Z_M[5])/g*2+1,x3=(n*Z_M[2]+Z_M[4])/C*2-1,y3=-(n*Z_M[3]+Z_M[5])/g*2+1;
  if(x0<=-1&&x1<=-1&&x2<=-1&&x3<=-1||x0>=1&&x1>=1&&x2>=1&&x3>=1||y0<=-1&&y1<=-1&&y2<=-1&&y3<=-1||y0>=1&&y1>=1&&y2>=1&&y3>=1)return;
  let N=a.gfx.renderer;N.room(a.gfx.ggl.gl.TRIANGLES,32,6,u,a.gfx.defTex,m||Z_U);
  let F=N.vdata,B=N.vn,W0=N.idata,I0=N.in,m0=B/8,u0=N.white?N.white[0]:0,v0=N.white?N.white[1]:0,c0=o?o.r/255:1,c1=o?o.g/255:1,c2=o?o.b/255:1,c3=s===void 0||s===null?1:s;
  F[B]=x0,F[B+1]=y0,F[B+2]=u0,F[B+3]=v0,F[B+4]=c0,F[B+5]=c1,F[B+6]=c2,F[B+7]=c3,
  F[B+8]=x1,F[B+9]=y1,F[B+10]=u0,F[B+11]=v0,F[B+12]=c0,F[B+13]=c1,F[B+14]=c2,F[B+15]=c3,
  F[B+16]=x2,F[B+17]=y2,F[B+18]=u0,F[B+19]=v0,F[B+20]=c0,F[B+21]=c1,F[B+22]=c2,F[B+23]=c3,
  F[B+24]=x3,F[B+25]=y3,F[B+26]=u0,F[B+27]=v0,F[B+28]=c0,F[B+29]=c1,F[B+30]=c2,F[B+31]=c3,
  W0[I0]=m0,W0[I0+1]=m0+1,W0[I0+2]=m0+2,W0[I0+3]=m0,W0[I0+4]=m0+2,W0[I0+5]=m0+3,N.vn=B+32,N.in=I0+6}
/* une image entière ou découpée, à la taille demandée */
function Z_t2(t,e,n,r,o,s,i,m,u,c,p,b,l,h,d,C,g,y){
  let O=t.width*r,A=t.height*o,R=1,V=1;
  s&&i?(R=s/O,V=i/A):s?(R=s/O,V=R):i&&(V=i/A,R=V);
  if(p){p instanceof E||(p=v(p));R*=p.x,V*=p.y}
  let x=_e(b||mt);Z_S.x=R,Z_S.y=V;
  Z_q(t,e,n,r,o,O,A,u,c,Z_S,x.x*(O*-.5),x.y*(A*-.5),m&1,m&2,l,h,d,C||g,y)}
var Z_S=new E(1,1);
/* enfants déjà dans l'ordre d'affichage ? (presque toujours : inutile de retrier) */
function Z_o(t){let e=a.game.defaultLayerIndex,n=-Infinity,r=-Infinity;
  for(let o=0;o<t.length;o++){let s=t[o],i=s.layerIndex,m=s.z;i===void 0||i===null?i=e:0,m===void 0||m===null?m=0:0;if(i<n||i===n&&m<r)return!1;n=i,r=m}return!0}
`;

/** Petits remplacements exacts dans le texte d'origine : [avant, après]. */
exports.edits = [
  // Rectangle simple : chemin court.
  [`function xe(t){if(t.width===void 0||t.height===void 0)throw new Error('drawRect() requires property "width" and "height".');`,
    `function xe(t){if(t.width===void 0||t.height===void 0)throw new Error('drawRect() requires property "width" and "height".');if(!t.radius&&!t.outline&&!t.gradient&&!t.angle&&!t.scale&&t.fill!==!1){Z_r2(t.fixed,t.width,t.height,t.anchor,t.color,t.opacity,t.shader,t.uniform,t.pos);return}`],
  [`draw(){xe(Object.assign(je(this),{width:this.width,height:this.height,radius:this.radius,fill:n.fill}))}`,
    `draw(){let t=this.radius,e=this.outline;if(!t&&!e&&n.fill!==!1&&this.width!==void 0&&this.height!==void 0){Z_r2(void 0,this.width,this.height,this.anchor,this.color,this.opacity,this.shader,this.uniform);return}xe(Object.assign(je(this),{width:this.width,height:this.height,radius:t,fill:n.fill}))}`],
  // Dessin d'une image.
  [`}else t.width&&t.height?(o.x=t.width/n,o.y=t.height/r):t.width?(o.x=t.width/n,o.y=o.x):t.height&&(o.y=t.height/r,o.x=o.y),it(Object.assign({},t,{scale:o.scale(t.scale||new E(1)),tex:t.tex,quad:e,width:n,height:r}))}`,
    `}else Z_t2(t.tex,e.x,e.y,e.w,e.h,t.width,t.height,(t.flipX?1:0)|(t.flipY?2:0),t.pos,t.angle,t.scale,t.anchor,t.color,t.opacity,t.fixed,t.shader,void 0,t.uniform)}`],
  [`}}else Vt(Object.assign(je(this),{tex:n.tex,quad:c.scale(this.quad??new q(0,0,1,1)),flipX:this.flipX`,
    `}}else if(!e.tiled){let p=this.quad||Z_Q;Z_t2(n.tex,c.x+c.w*p.x,c.y+c.h*p.y,c.w*p.w,c.h*p.h,this.width,this.height,(this.flipX?1:0)|(this.flipY?2:0),void 0,void 0,void 0,this.anchor,this.color,this.opacity,void 0,this.shader,void 0,this.uniform)}else Vt(Object.assign(je(this),{tex:n.tex,quad:c.scale(this.quad??new q(0,0,1,1)),flipX:this.flipX`],
  // Objets : pas d'annonce sans auditeur, pas de tri d'une liste déjà triée.
  [`update(){this.paused||(this.children.forEach(l=>l.update()),this.trigger("update"))}`,
    `update(){if(this.paused)return;let l=this.children;for(let h=0,d=l.length;h<d&&h<l.length;h++)l[h].update();Z_g(o,"update",this)}`],
  [`let h=this.children.sort((d,C)=>{`, `let h=Z_o(this.children)?this.children:this.children.sort((d,C)=>{`],
  [`}else this.trigger("draw"),h.forEach(d=>d.draw());me()`, `}else{Z_g(o,"draw",this);for(let d=0,C=h.length;d<C&&d<h.length;d++)h[d].draw()}me()`],
  [`trigger(l,...h){o.trigger(l,...h),a.game.objEvents.trigger(l,this,...h)}`, `trigger(l,...h){o.handlers[l]&&o.trigger(l,...h),a.game.objEvents.handlers[l]&&a.game.objEvents.trigger(l,this,...h)}`],
  // Pas fixe (50 fois par seconde, donc plusieurs fois par image sur un téléphone lent) : inutile de parcourir tout le jeu si personne n'écoute.
  [`ze=class{handlers={};registers={};on(e,n){return`, `ze=class{handlers={};registers={};on(e,n){return e==="fixedUpdate"&&(Z_F=!0),`],
  [`function gt(){y.root.fixedUpdate()}`, `function gt(){Z_F&&y.root.fixedUpdate()}`],
  // Texte : remis en page seulement quand quelque chose a changé.
  [`function n(o){let s=Ue(Object.assign(je(o),{`, `let i=null,m=null;function n(o){let s=i;if(!s||!Z_k(m,o,e,s)){m=Z_n2(o,e),s=Ue(Object.assign(je(o),{`],
  [`styles:o.textStyles,indentAll:e.indentAll}));return e.width`, `styles:o.textStyles,indentAll:e.indentAll})),i=m&&s.chars.length?s:null}return e.width`],
  // Les tampons tournent : leur description est redonnée à chaque envoi (KAPLAY la retenait du premier, et le reste du décor disparaissait).
  [`if(Ln(V,s))return;s=V;`, ``],
  // La police est là une fois pour toutes : ne pas le redemander au navigateur à chaque texte.
  ["if(document.fonts.check(`${64}px ${t}`))return t;", "if(Z_O[t]||(Z_O[t]=document.fonts.check(`${64}px ${t}`)))return t;"],
  // Le blanc : un petit carré blanc dans l'image des lettres, pour dessiner lettres et rectangles d'un seul envoi.
  [`new E(0),maxHeight:0,outline:R.outline};`, `new E(0),maxHeight:0,outline:R.outline};if(!Qr[A]){let x=V.font.tex,w=x.width-8,S=x.height-8;x.update(new ImageData(new Uint8ClampedArray(256).fill(255),8,8),w,S),x.white=[(w+4)/x.width,(S+4)/x.height]}`],
  [`let p=new Yn(e,en,us,cs),`, `let p=new Yn(e,en,us,cs);p.plain=i;let `],
  // Sans effet d'écran, inutile de dessiner dans un tampon puis de le recopier : autant de pixels en moins.
  [`d.frameBuffer.bind(),l.clear(l.COLOR_BUFFER_BIT),d.bgColor||`, `d.direct=!d.postShader,d.direct?(l.viewport(0,0,l.drawingBufferWidth,l.drawingBufferHeight)):(d.frameBuffer.bind(),l.clear(l.COLOR_BUFFER_BIT)),d.bgColor||`],
  [`d.lastDrawCalls=d.renderer.numDraws,d.frameBuffer.unbind(),`, `d.lastDrawCalls=d.renderer.numDraws;if(d.direct)return;d.frameBuffer.unbind(),`]
];

/** Ajouts qui servent aux remplacements ci-dessus. */
exports.added += `
var Z_O={},Z_F=!1,Z_Q=new q(0,0,1,1);
/* prévient les auditeurs d'un objet, seulement s'il y en a */
function Z_g(t,e,n){let r=t.handlers[e];r&&r.trigger(),r=a.game.objEvents.handlers[e],r&&r.trigger(n)}
/* tout ce dont dépend la mise en page d'un texte ; null = texte animé, à refaire à chaque image */
function Z_n2(t,e){if(typeof t.textTransform=="function")return null;let n=t.textStyles;if(n)for(let o in n)if(typeof n[o]=="function")return null;
  let r=t.color;return{t:t.text+"",s:t.textSize,f:t.font,w:e.width&&t.width,l:t.align,e:t.letterSpacing,n:t.lineSpacing,x:t.textTransform,y:n,c:r,r:r?r.r:0,g:r?r.g:0,b:r?r.b:0,o:t.opacity,a:t.anchor,h:t.shader,u:t.uniform}}
function Z_k(t,e,n,r){
  if(!t||t.t!==e.text+""||t.s!==e.textSize||t.f!==e.font||t.w!==(n.width&&e.width)||t.l!==e.align||t.e!==e.letterSpacing||t.n!==e.lineSpacing||t.x!==e.textTransform||t.y!==e.textStyles||t.a!==e.anchor||t.h!==e.shader||t.u!==e.uniform)return!1;
  let o=e.color,s=e.opacity;if(t.o===s&&t.c===o&&(!o||t.r===o.r&&t.g===o.g&&t.b===o.b))return!0;
  if(t.x||t.y)return!1;
  /* seules la couleur ou l'opacité ont bougé (texte qui clignote) : la mise en page reste */
  for(let i of r.chars)i.color=o||j.WHITE,i.opacity=s===void 0||s===null?1:s;
  return t.o=s,t.c=o,t.r=o?o.r:0,t.g=o?o.g:0,t.b=o?o.b:0,!0}
`;

/* ---------- Un seul modèle pour tous les objets du jeu ----------
 * L'original fabrique, pour CHAQUE objet, ses propres fonctions de lecture (pos, scale, color…) : le navigateur ne peut rien réutiliser d'un objet à l'autre,
 * et chaque lecture devient une recherche lente (une dizaine par objet et par image). Ici tous les objets héritent du même modèle Z_B ; `_z` dit, propriété
 * par propriété, quel composant détient la valeur (`$pos` = le composant « pos », ou la fiche elle-même si aucun composant ne l'a apportée). */
const HOT = ["hidden", "pos", "scale", "angle", "fixed", "canvas", "mask", "layerIndex", "z", "color", "opacity", "anchor", "outline", "shader", "uniform", "width", "height", "radius",
  "quad", "flipX", "flipY", "frame", "text", "textSize", "font", "align", "lineSpacing", "letterSpacing", "textTransform", "textStyles"];
const INPUTS = ["onKeyPress", "onKeyPressRepeat", "onKeyDown", "onKeyRelease", "onMousePress", "onMouseDown", "onMouseRelease", "onMouseMove", "onCharInput", "onTouchStart", "onTouchMove",
  "onTouchEnd", "onScroll", "onGamepadButtonPress", "onGamepadButtonDown", "onGamepadButtonRelease", "onGamepadStick", "onButtonPress", "onButtonDown", "onButtonRelease"];
exports.added += `
class Z_R{constructor(){this.m={};this.p=this.k=this.o=null;this.c=!1;this.sp=this.gp=this.tg=this.ev=null;${HOT.map((n) => `this.$${n}=this;this.${n}=${n === "hidden" ? "!1" : "void 0"};`).join("")}}}
var Z_H={${HOT.map((n) => `${n}:"$${n}"`).join()}};
var Z_B={get paused(){return this._z.gp()},set paused(t){this._z.sp(t)},get tags(){return this._z.tg()},
${HOT.map((n) => `get ${n}(){return this._z.$${n}.${n}},set ${n}(t){this._z.$${n}.${n}=t}`).join()},
${INPUTS.map((n) => `${n}(...t){return this._z.ev("${n}",t)}`).join()}};
/* la propriété C de l'objet t est tenue par le composant l */
function Z_d(t,e,C,l){
  if(Object.prototype.hasOwnProperty.call(t,C))delete t[C];
  let n=Z_H[C];if(n!==void 0){e[n]=l;return}
  C in Z_B||Object.defineProperty(Z_B,C,{get(){let r=this._z.m[C];return r===void 0?void 0:r[C]},set(r){let o=this._z.m[C];o===void 0?this._z.m[C]={[C]:r}:o[C]=r},configurable:!0,enumerable:!0});
  e.m[C]=l}
function Z_x(t,C){let e=Z_H[C];e!==void 0?(t[e]=t,t[C]=void 0):t.m[C]=void 0}
/* appelle les auditeurs d'un événement sans rien fabriquer ; la liste peut changer en route (un auditeur qui s'en va, un autre qui arrive) */
function Z_t(t,e){
  let n=t.handlers,r=n.arr;r===null&&(r=n.arr=Array.from(n.values(),s=>s.o));
  for(let o=0;o<r.length;o++){let s=r[o];
    if(!s.paused&&(e===void 0?s.f():s.f(e))===Dn){let i=t.cancellers.get(s.n);i&&i()}
    if(n.arr!==r){let i=new Set;for(let m=0;m<=o;m++)i.add(r[m].n);
      n.forEach(m=>{if(!i.has(m)&&(e===void 0?m():m(e))===Dn){let u=t.cancellers.get(m);u&&u()}});return}}}
/* ordre d'affichage, comme l'original */
function Z_s(d,C){let g=d.layerIndex??a.game.defaultLayerIndex,y=C.layerIndex??a.game.defaultLayerIndex;return g-y||(d.z??0)-(C.z??0)}
`;
exports.added += `
/* parcours de l'arbre des objets, de fiche en fiche (l'original appelle une fonction différente pour chaque objet) */
function Z_u(t){
  if(t.c)return;let e=t.k;for(let r=0,o=e.length;r<o&&r<e.length;r++)Z_u(e[r]._z);
  let n=t.o.handlers.update;n!==void 0&&Z_t(n),n=a.game.objEvents.handlers.update,n!==void 0&&Z_t(n,t.p)}
function Z_w(t){
  let l=a.gfx.fixed,h=a.gfx.transform.m,d=h[0],C=h[1],g=h[4],y=h[5],O=h[12],A=h[13];t.$fixed.fixed&&(a.gfx.fixed=!0);
  let P=t.$pos.pos,S=t.$scale.scale,W=t.$angle.angle;P!==void 0&&X(P),S!==void 0&&rt(S),W&&Ye(W);
  let e=t.k;e.length>1&&!Z_o(e)&&e.sort(Z_s);
  let n=t.o.handlers.draw;n!==void 0&&Z_t(n),n=a.game.objEvents.handlers.draw,n!==void 0&&Z_t(n,t.p);
  for(let V=0,x=e.length;V<x&&V<e.length;V++){let i=e[V]._z;if(!i.$hidden.hidden)i.$canvas.canvas||i.$mask.mask?i.p.draw():Z_w(i)}
  h[0]=d,h[1]=C,h[4]=g,h[5]=y,h[12]=O,h[13]=A,a.gfx.fixed=l}
`;
const swap = (from, to) => { const e = exports.edits.find((x) => x[1].includes(from)); if (!e) throw new Error("introuvable : " + from); e[1] = e[1].replace(from, () => to); };
const swapAdded = (from, to) => { if (!exports.added.includes(from)) throw new Error("introuvable : " + from); exports.added = exports.added.replace(from, () => to); };
// Auditeurs : liste prête à lire, refaite seulement si elle change.
exports.edits.push(
  [`var rn=class extends Map{lastID=0;push(e){let n=this.lastID;return this.set(n,e),this.lastID++,n}pushd(e){let n=this.push(e);return()=>this.delete(n)}}`,
    `var rn=class extends Map{lastID=0;arr=null;push(e){let n=this.lastID;return this.arr=null,this.set(n,e),this.lastID++,n}pushd(e){let n=this.push(e);return()=>(this.arr=null,this.delete(n))}clear(){this.arr=null,super.clear()}}`],
  [`let r=this.handlers.pushd(n),o=new ke(r);return this.cancellers.set(n,r),o}`, `let r=this.handlers.pushd(n),o=new ke(r);return o.f=e,o.n=n,n.o=o,this.cancellers.set(n,r),o}`],
  [`ke=class t{paused=!1;cancel;`, `ke=class t{paused=!1;f=null;n=null;cancel;`]
);
swapAdded("let r=t.handlers[e];r&&r.trigger(),r=a.game.objEvents.handlers[e],r&&r.trigger(n)}", "let r=t.handlers[e];r&&Z_t(r),r=a.game.objEvents.handlers[e],r&&Z_t(r,n)}");
// Objets : fiche `_z`, modèle commun.
exports.edits.push(
  [`p={id:As(),hidden:!1,transform:new fe,children:[],parent:null,set paused(l){if(l!==c){c=l;for(let h of s)h.paused=l}},get paused(){return c},get tags(){return Array.from(i)},`,
    `Z=new Z_R,p={__proto__:Z_B,_z:Z,id:As(),transform:new fe,children:[],parent:null,`],
  [`"onButtonRelease"];for(let l of b)p[l]=(...h)=>{let d=a.app[l]?.(...h);return s.push(d),p.onDestroy(()=>d.cancel()),p.on("sceneEnter",()=>{s.splice(s.indexOf(d),1);let C=a.app[l]?.(...h);ke.replace(d,C),s.push(d)}),d};`,
    `"onButtonRelease"];Z.p=p,Z.k=p.children,Z.o=o,Z.sp=l=>{if(l!==c){Z.c=c=l;for(let h of s)h.paused=l}},Z.gp=()=>c,Z.tg=()=>Array.from(i),Z.ev=(l,h)=>{let d=a.app[l]?.(...h);return s.push(d),p.onDestroy(()=>d.cancel()),p.on("sceneEnter",()=>{s.splice(s.indexOf(d),1);let C=a.app[l]?.(...h);ke.replace(d,C),s.push(d)}),d};`],
  [`else if(this[C]===void 0)Object.defineProperty(this,C,{get:()=>l[C],set:y=>l[C]=y,configurable:!0,enumerable:!0}),h.push(()=>delete this[C]);`,
    `else if(this[C]===void 0)Z_d(this,Z,C,l),h.push(()=>Z_x(Z,C));`],
  [`:l[C];h.push(this.on(C,y).cancel)}`, `:l[C],O=o.on(C,y);u&&u(()=>O.cancel()),h.push(O.cancel)}`],
  // Dessin d'un objet : position gardée en six nombres, pas de pile.
  [`draw(){if(this.hidden)return;this.canvas&&(Ce(),this.canvas.bind());`,
    `draw(){if(Z.$hidden.hidden)return;if(!Z.$canvas.canvas&&!Z.$mask.mask){Z_w(Z);return}this.canvas&&(Ce(),this.canvas.bind());`]
);
swapAdded("let s=t[o],i=s.layerIndex,m=s.z;", "let s=t[o]._z,i=s.$layerIndex.layerIndex,m=s.$z.z;");
swap(`update(){if(this.paused)return;let l=this.children;for(let h=0,d=l.length;h<d&&h<l.length;h++)l[h].update();Z_g(o,"update",this)}`, `update(){Z_u(Z)}`);
// Rectangles et images : lus directement dans la fiche.
swap(`draw(){let t=this.radius,e=this.outline;if(!t&&!e&&n.fill!==!1&&this.width!==void 0&&this.height!==void 0){Z_r2(void 0,this.width,this.height,this.anchor,this.color,this.opacity,this.shader,this.uniform);return}`,
  `draw(){let z=this._z,t=z.$radius.radius,e=z.$outline.outline;if(!t&&!e&&n.fill!==!1&&z.$width.width!==void 0&&z.$height.height!==void 0){Z_r2(void 0,z.$width.width,z.$height.height,z.$anchor.anchor,z.$color.color,z.$opacity.opacity,z.$shader.shader,z.$uniform.uniform);return}`);
swap(`let p=this.quad||Z_Q;Z_t2(n.tex,c.x+c.w*p.x,c.y+c.h*p.y,c.w*p.w,c.h*p.h,this.width,this.height,(this.flipX?1:0)|(this.flipY?2:0),void 0,void 0,void 0,this.anchor,this.color,this.opacity,void 0,this.shader,void 0,this.uniform)`,
  `let z=this._z,p=z.$quad.quad||Z_Q;Z_t2(n.tex,c.x+c.w*p.x,c.y+c.h*p.y,c.w*p.w,c.h*p.h,z.$width.width,z.$height.height,(z.$flipX.flipX?1:0)|(z.$flipY.flipY?2:0),void 0,void 0,void 0,z.$anchor.anchor,z.$color.color,z.$opacity.opacity,void 0,z.$shader.shader,void 0,z.$uniform.uniform)`);
exports.edits.push([`draw(){if(!n)return;let c=n.frames[this.frame??0];if(!c)`, `draw(){if(!n)return;let c=n.frames[this._z.$frame.frame??0];if(!c)`]);
// Textes : la fiche aussi (la toute première mise en page reçoit le composant seul, qui n'a pas encore de fiche).
swap(`function n(o){let s=i;if(!s||!Z_k(m,o,e,s)){`, `function n(o){let s=i,z=o._z;if(s&&z&&Z_k(m,z,e,s)){let u=z.$scale.scale;return e.width||(z.$width.width=s.width/(u?.x||1)),z.$height.height=s.height/(u?.y||1),s}{`);
swapAdded("t.t!==e.text+\"\"||t.s!==e.textSize||t.f!==e.font||t.w!==(n.width&&e.width)||t.l!==e.align||t.e!==e.letterSpacing||t.n!==e.lineSpacing||t.x!==e.textTransform||t.y!==e.textStyles||t.a!==e.anchor||t.h!==e.shader||t.u!==e.uniform)return!1;\n  let o=e.color,s=e.opacity;",
  "t.t!==e.$text.text+\"\"||t.s!==e.$textSize.textSize||t.f!==e.$font.font||t.w!==(n.width&&e.$width.width)||t.l!==e.$align.align||t.e!==e.$letterSpacing.letterSpacing||t.n!==e.$lineSpacing.lineSpacing||t.x!==e.$textTransform.textTransform||t.y!==e.$textStyles.textStyles||t.a!==e.$anchor.anchor||t.h!==e.$shader.shader||t.u!==e.$uniform.uniform)return!1;\n  let o=e.$color.color,s=e.$opacity.opacity;");

// KAPLAY ouvrait sa propre sortie audio (et décodait un bruitage de démonstration) dès le démarrage. Le jeu a la sienne (music.js) et n'utilise jamais k.play :
// une deuxième sortie ouverte pour rien coûte du temps au démarrage, puis du calcul en continu sur un vieux téléphone.
exports.edits.push([
  `{let e=new(window.AudioContext||window.webkitAudioContext),n=e.createGain();n.connect(e.destination);let r=new ot(Bs(e));return e.decodeAudioData(sa.buffer.slice(0)).then(o=>{r.buf=o}).catch(o=>{console.error("Failed to load burp: ",o)}),{ctx:e,masterNode:n,burpSnd:r}}`,
  `{return{ctx:{currentTime:0,suspend(){},resume(){}},masterNode:{gain:{value:1}},burpSnd:null}}`
]);
