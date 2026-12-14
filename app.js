import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth,createUserWithEmailAndPassword,signInWithEmailAndPassword,signOut,onAuthStateChanged,updateProfile} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {getFirestore,collection,addDoc,query,orderBy,limit,where,onSnapshot,doc,getDoc,setDoc,updateDoc,deleteDoc,arrayUnion,arrayRemove,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyB54h7El-oRFdkeeKJYxf_OfyEFww2Qr4I",
  authDomain: "zanmi-05.firebaseapp.com",
  projectId: "zanmi-05",
  storageBucket: "zanmi-05.firebasestorage.app",
  messagingSenderId: "352273596386",
  appId: "1:352273596386:web:858d2751b1cd6e762143bb"
};

const $ = id => document.getElementById(id);
const views = ["home","signup","login","feed","profile","inbox","chat"];
function go(n){views.forEach(v=>{$("v-"+v).hidden=(v!==n)});$("bottom-nav").hidden=(n==="home"||n==="signup"||n==="login");window.scrollTo(0,0)}
function err(id,t){const e=$(id);e.textContent=t;e.style.display=t?"block":"none"}
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>{err("e-signup","");err("e-login","");go(b.dataset.go)}));

function toast(text){
  let el=document.querySelector(".share-toast");
  if(!el){el=document.createElement("p");el.className="share-toast";el.setAttribute("role","status");document.body.append(el)}
  el.textContent=text;
  clearTimeout(toast.timer);
  toast.timer=setTimeout(()=>el.remove(),2600);
}

async function copyText(text){
  try{await navigator.clipboard.writeText(text);toast("Lien copié.");}
  catch(e){
    const i=document.createElement("textarea");i.value=text;i.style.position="fixed";i.style.opacity="0";document.body.append(i);i.select();
    const copied=document.execCommand("copy");i.remove();toast(copied?"Lien copié.":"Impossible de copier le lien.");
  }
}

async function sharePage(title,text,url,mode="native"){
  const data={title:title,text:text,url:url};
  if(mode==="whatsapp"){window.open("https://wa.me/?text="+encodeURIComponent(title+" — "+text+" "+url),"_blank","noopener");return}
  if(mode==="copy"){await copyText(url);return}
  if(navigator.share){try{await navigator.share(data);return}catch(e){if(e.name==="AbortError")return}}
  await copyText(url);
}

$("home-share").addEventListener("click",()=>sharePage("ZANMI","Un monde, des millions d’amis !",location.origin+location.pathname));

const app=initializeApp(firebaseConfig), auth=getAuth(app), db=getFirestore(app);
let unsub=null, unsubB=null, unsubI=null, unsubC=null, lastSnap=null, inboxSnap=null, blocked=new Set(), curProfile=null, chat=null, feedSearch="";
const cmap=new Map(), open=new Set();
const msg=c=>({
  "auth/email-already-in-use":"Cet e-mail a déjà un compte. Appuie sur « J’ai déjà un compte ».",
  "auth/invalid-email":"Cet e-mail n’est pas valide. Exemple : nom@gmail.com.",
  "auth/weak-password":"Le mot de passe doit avoir au moins 6 caractères.",
  "auth/invalid-credential":"E-mail ou mot de passe incorrect. Vérifie et réessaie.",
  "auth/network-request-failed":"Pas de connexion. Vérifie tes données mobiles et réessaie.",
  "auth/too-many-requests":"Trop d’essais. Attends quelques minutes et réessaie."
}[c]||"Une erreur est arrivée. Réessaie dans un instant.");

function nameBtn(uid,name){
const b=document.createElement("button");b.className="nm";b.dataset.uid=uid;b.textContent=name;
  b.addEventListener("click",()=>openProfile(uid,name));return b;
}

function reportBtn(kind,postId,cid,target,text){
  const b=document.createElement("button");b.className="link";b.textContent="Signaler";let sure=false;
  b.addEventListener("click",async()=>{
    if(!sure){sure=true;b.textContent="Appuie encore pour signaler";return}
    try{
      await addDoc(collection(db,"reports"),{reporter:auth.currentUser.uid,kind:kind,postId:postId,commentId:cid||"",target:target,excerpt:String(text).slice(0,100),createdAt:serverTimestamp()});
      b.textContent="Signalé";b.disabled=true;
    }catch(e){b.textContent="Erreur, réessaie";sure=false}
  });
  return b;
}

function showBlockBtn(){
  $("pf-block").textContent=curProfile&&blocked.has(curProfile)?"Débloquer":"Bloquer";
}

async function openProfile(uid,name){
  err("e-pf","");err("ok-pf","");curProfile=uid;
  err("e-pf","");err("ok-pf","");curProfile=uid;$("pf-av").dataset.uid=uid;
  $("pf-name").textContent=name;$("pf-av").textContent=(name||"?").charAt(0).toUpperCase();
  history.replaceState(null,"","#profile="+encodeURIComponent(uid));
  $("pf-bio").textContent="";go("profile");
  let bio="";
  try{const s=await getDoc(doc(db,"users",uid));if(s.exists()){bio=s.data().bio||"";if(s.data().name){$("pf-name").textContent=s.data().name;$("pf-av").textContent=s.data().name.charAt(0).toUpperCase()}}}
  catch(e){err("e-pf","Impossible de charger ce profil. Vérifie ta connexion.")}
  const mine=auth.currentUser&&auth.currentUser.uid===uid;
  $("pf-bio").textContent=bio||(mine?"":"Pas encore de description.");
  $("pf-edit").hidden=!mine;
  $("pf-other").hidden=mine;
  if(mine){$("pf-in").value=bio}else{showBlockBtn()}
}

$("pf-block").addEventListener("click",async()=>{
  const u=auth.currentUser;if(!u||!curProfile)return;
  const list=new Set(blocked);
  if(list.has(curProfile)){list.delete(curProfile)}else{list.add(curProfile)}
  try{
    await setDoc(doc(db,"blocks",u.uid),{list:Array.from(list)});
    err("e-pf","");err("ok-pf",list.has(curProfile)?"Utilisateur bloqué. Tu ne vois plus ses publications.":"Utilisateur débloqué.");
  }catch(e){err("ok-pf","");err("e-pf","Impossible de bloquer pour l’instant. Réessaie.")}
});

$("do-me").addEventListener("click",()=>{const u=auth.currentUser;openProfile(u.uid,u.displayName||"Ami")});
$("pf-save").addEventListener("click",async()=>{
  const u=auth.currentUser,bio=$("pf-in").value.trim();
  try{
    await setDoc(doc(db,"users",u.uid),{name:u.displayName||"Ami",bio:bio},{merge:true});
    $("pf-bio").textContent=bio||"";err("e-pf","");err("ok-pf","Profil enregistré.");
  }catch(e){err("ok-pf","");err("e-pf","Impossible d’enregistrer pour l’instant. Réessaie.")}
});

function convId(a,b){return [a,b].sort().join("_")}
function closeChat(){if(unsubC){unsubC();unsubC=null}chat=null}

function openChat(uid,name){
  const u=auth.currentUser;if(!u)return;
  closeChat();err("e-ch","");
  chat={uid:uid,name:name};
  $("ch-name").textContent=name;$("msgs").textContent="";$("ch-in").value="";
  go("chat");
  const id=convId(u.uid,uid);
  unsubC=onSnapshot(query(collection(db,"conversations",id,"messages"),orderBy("createdAt","asc"),limit(100)),s=>{
    const box=$("msgs");box.textContent="";
    s.forEach(m=>{
      const v=m.data();
      if(blocked.has(v.uid)) return;
      const d=document.createElement("div");d.className="msg"+(v.uid===u.uid?" me":"");d.textContent=v.text;box.append(d);
    });
    if(!box.childNodes.length){const e=document.createElement("p");e.className="empty";e.textContent="Écris ton premier message.";box.append(e)}
    window.scrollTo(0,document.body.scrollHeight);
  },()=>{$("msgs").textContent=""});
}

$("ch-back").addEventListener("click",()=>{closeChat();go("inbox")});
$("pf-msg").addEventListener("click",()=>{if(curProfile)openChat(curProfile,$("pf-name").textContent)});
$("pf-share").querySelectorAll("[data-share]").forEach(b=>b.addEventListener("click",()=>{
  if(!curProfile)return;
  const name=$("pf-name").textContent||"Ami";
  const url=location.origin+location.pathname+"#profile="+encodeURIComponent(curProfile);
  sharePage("Profil ZANMI : "+name,"Découvre "+name+" sur ZANMI.",url,b.dataset.share);
}));
$("feed-search").addEventListener("input",e=>{
  feedSearch=e.target.value.trim().toLowerCase();
  if(lastSnap&&auth.currentUser)render(lastSnap,auth.currentUser.uid);
});
$("feed-search-focus").addEventListener("click",()=>{$("feed-search").focus();$("feed-search").scrollIntoView({block:"center"})});
$("feed-inbox").addEventListener("click",$("do-inbox").onclick||(()=>{$("do-inbox").click()}));
$("feed-avatar").addEventListener("click",$("do-me").onclick||(()=>{$("do-me").click()}));
$("nav-create").addEventListener("click",()=>{$("p-text").focus();$("p-text").scrollIntoView({block:"center"})});
$("bottom-nav").querySelectorAll("[data-nav]").forEach(b=>b.addEventListener("click",()=>{
  document.querySelectorAll(".bottom-nav [data-nav]").forEach(x=>x.classList.remove("active"));
  b.classList.add("active");
  if(b.dataset.nav==="feed")go("feed");
  if(b.dataset.nav==="profile")$("do-me").click();
  if(b.dataset.nav==="inbox"){$("do-inbox").click();b.classList.remove("active")}
  if(b.dataset.nav==="explore"){$("feed-search").focus();b.classList.remove("active")}
}));
$("ch-send").addEventListener("click",async()=>{
  const u=auth.currentUser,t=$("ch-in").value.trim();
  if(!u||!chat||!t) return;
  const id=convId(u.uid,chat.uid),names={};
  names[u.uid]=u.displayName||"Ami";names[chat.uid]=chat.name;
  try{
    await setDoc(doc(db,"conversations",id),{members:[u.uid,chat.uid].sort(),names:names,last:t.slice(0,80),updatedAt:serverTimestamp()},{merge:true});
    await addDoc(collection(db,"conversations",id,"messages"),{uid:u.uid,text:t,createdAt:serverTimestamp()});
    $("ch-in").value="";err("e-ch","");
  }catch(e){err("e-ch","Impossible d’envoyer pour l’instant. Réessaie.")}
});

function renderInbox(){
  const u=auth.currentUser,box=$("inbox");box.textContent="";
  if(!u||!inboxSnap) return;
  const arr=[];
  inboxSnap.forEach(d=>{
    const v=d.data(),other=(v.members||[]).find(m=>m!==u.uid);
    if(!other||blocked.has(other)) return;
    arr.push({other:other,name:(v.names&&v.names[other])||"Ami",last:v.last||"",t:v.updatedAt?v.updatedAt.toMillis():Date.now()});
  });
  arr.sort((x,y)=>y.t-x.t);
  if(!arr.length){const e=document.createElement("p");e.className="empty";e.textContent="Aucune discussion pour l’instant. Appuie sur le nom de quelqu’un, puis sur « Envoyer un message ».";box.append(e);return}
  arr.forEach(c=>{
    const b=document.createElement("button");b.className="conv";
    const n=document.createElement("b");n.textContent=c.name;
    const l=document.createElement("span");l.textContent=c.last;
    b.append(n,l);b.addEventListener("click",()=>openChat(c.other,c.name));box.append(b);
  });
}
$("do-inbox").addEventListener("click",()=>{renderInbox();go("inbox")});

$("do-signup").addEventListener("click",async()=>{
  const name=$("s-name").value.trim(),mail=$("s-mail").value.trim(),pass=$("s-pass").value;
  if(!name) return err("e-signup","Écris ton nom.");
  try{
    const c=await createUserWithEmailAndPassword(auth,mail,pass);
    await updateProfile(c.user,{displayName:name});
    try{await setDoc(doc(db,"users",c.user.uid),{name:name,bio:""})}catch(e){}
    $("me").textContent=name; err("e-signup","");
  }catch(e){err("e-signup",msg(e.code))}
});
$("do-login").addEventListener("click",async()=>{
  try{await signInWithEmailAndPassword(auth,$("l-mail").value.trim(),$("l-pass").value);err("e-login","")}
  catch(e){err("e-login",msg(e.code))}
});
$("do-logout").addEventListener("click",()=>signOut(auth));

$("do-post").addEventListener("click",async()=>{
  const t=$("p-text").value.trim(), u=auth.currentUser;
  if(!t) return err("e-post","Écris quelque chose avant de publier.");
  try{
    await addDoc(collection(db,"posts"),{uid:u.uid,name:u.displayName||"Ami",text:t,likes:[],createdAt:serverTimestamp()});
    $("p-text").value="";err("e-post","");
  }catch(e){err("e-post","Impossible de publier pour l’instant. Réessaie.")}
});

function buildComments(id,box){
  box.textContent="";
  const cl=document.createElement("div");
  const inp=document.createElement("input");inp.maxLength=300;inp.placeholder="Écris un commentaire";inp.setAttribute("aria-label","Écris un commentaire");
  const send=document.createElement("button");send.className="primary";send.textContent="Envoyer";
  send.addEventListener("click",async()=>{
    const t=inp.value.trim(),u=auth.currentUser;if(!t||!u)return;
    try{await addDoc(collection(db,"posts",id,"comments"),{uid:u.uid,name:u.displayName||"Ami",text:t,createdAt:serverTimestamp()});inp.value=""}catch(e){}
  });
  box.append(cl,inp,send);
  const un=onSnapshot(query(collection(db,"posts",id,"comments"),orderBy("createdAt","asc"),limit(50)),s=>{
    cl.textContent="";
    s.forEach(c=>{
      const v=c.data();
      if(blocked.has(v.uid)) return;
      const p=document.createElement("p");p.className="cm";
      const b=nameBtn(v.uid,v.name);b.style.fontWeight="700";
      p.append(b," ",document.createTextNode(v.text));
      if(auth.currentUser&&v.uid===auth.currentUser.uid){
        const x=document.createElement("button");x.className="link";x.textContent="Supprimer";
        x.addEventListener("click",()=>deleteDoc(doc(db,"posts",id,"comments",c.id)));
        p.append(" ",x);
      } else {
        p.append(" ",reportBtn("comment",id,c.id,v.uid,v.text));
      }
      cl.append(p);
    });
  },()=>{});
  cmap.set(id,un);
}

function render(snap,uid){
  lastSnap=snap;
  cmap.forEach(f=>f());cmap.clear();
  const list=$("list");list.textContent="";
  let shown=0;
  snap.forEach(d=>{
    const p=d.data();
    if(blocked.has(p.uid)) return;
    if(feedSearch){
      const hay=((p.name||"")+" "+(p.text||"")).toLowerCase();
      if(!hay.includes(feedSearch)) return;
    }
    shown++;
    const liked=(p.likes||[]).includes(uid);
    const card=document.createElement("div");card.className="post";
    card.dataset.postId=d.id;
    const head=document.createElement("div");head.className="post-head";
    const avatar=document.createElement("div");avatar.className="post-avatar";avatar.textContent=(p.name||"?").charAt(0).toUpperCase();
    const meta=document.createElement("div");meta.className="post-meta";
    const w=document.createElement("p");w.className="who";w.append(nameBtn(p.uid,p.name));
    const t=document.createElement("p");t.className="when";t.textContent=p.createdAt?p.createdAt.toDate().toLocaleString("fr-FR"):"à l’instant";
    meta.append(w,t);head.append(avatar,meta);
    const menu=document.createElement("button");menu.className="post-menu";menu.textContent="•••";
    head.append(menu);
    const x=document.createElement("p");x.className="txt";x.textContent=p.text;
    const r=document.createElement("div");r.className="row";
    const lb=document.createElement("button");lb.textContent=(liked?"♥ ":"♡ ")+(p.likes||[]).length;
    lb.className=liked?"pink":"";
    lb.addEventListener("click",()=>updateDoc(doc(db,"posts",d.id),{likes:liked?arrayRemove(uid):arrayUnion(uid)}));
    r.append(lb);
    const share=document.createElement("button");share.className="pink";share.textContent="Partager";
    share.addEventListener("click",()=>{
      const url=location.origin+location.pathname+"#post="+encodeURIComponent(d.id);
      sharePage("Publication ZANMI",""+p.text+" — "+(p.name||"Ami"),url);
    });
    r.append(share);
    const box=document.createElement("div");box.className="cbox";
    const cb=document.createElement("button");cb.textContent="Commentaires";
    cb.addEventListener("click",()=>{
      if(open.has(d.id)){open.delete(d.id);const f=cmap.get(d.id);if(f){f();cmap.delete(d.id)}box.textContent=""}
      else{open.add(d.id);buildComments(d.id,box)}
    });
    r.append(cb);
    if(p.uid===uid){
      const del=document.createElement("button");del.textContent="Supprimer";let sure=false;
      del.addEventListener("click",()=>{if(!sure){sure=true;del.textContent="Appuie encore pour supprimer";return}deleteDoc(doc(db,"posts",d.id))});
      r.append(del);
    } else {
      r.append(reportBtn("post",d.id,"",p.uid,p.text));
    }
    card.append(head,x,r,box);list.append(card);
    if(open.has(d.id)) buildComments(d.id,box);
  });
  if(!shown){const e=document.createElement("p");e.className="empty";e.textContent="Aucune publication pour l’instant. Sois le premier à publier !";list.append(e)}
  const postId=new URLSearchParams(location.hash.slice(1)).get("post");
  if(postId){
    const card=list.querySelector('[data-post-id="'+CSS.escape(postId)+'"]');
    if(card){card.scrollIntoView({behavior:"smooth",block:"center"})}
  }
}

onAuthStateChanged(auth,u=>{
  if(unsub){unsub();unsub=null}
  if(unsubB){unsubB();unsubB=null}
  if(unsubI){unsubI();unsubI=null}
  closeChat();
  cmap.forEach(f=>f());cmap.clear();open.clear();lastSnap=null;inboxSnap=null;blocked=new Set();
  if(!u){go("home");return}
  const displayName=u.displayName||u.email||"Ami";
  $("me").textContent=displayName;
  $("feed-avatar").textContent=displayName.charAt(0).toUpperCase();
  $("composer-avatar").textContent=displayName.charAt(0).toUpperCase();
  go("feed");
  const profileId=new URLSearchParams(location.hash.slice(1)).get("profile");
  if(profileId){
    getDoc(doc(db,"users",profileId)).then(s=>{
      openProfile(profileId,s.exists()?(s.data().name||"Ami"):"Ami");
    }).catch(()=>openProfile(profileId,"Ami"));
  }
  unsubB=onSnapshot(doc(db,"blocks",u.uid),s=>{
    blocked=new Set(s.exists()?(s.data().list||[]):[]);
    showBlockBtn();
    if(lastSnap) render(lastSnap,u.uid);
    renderInbox();
  },()=>{});
  unsubI=onSnapshot(query(collection(db,"conversations"),where("members","array-contains",u.uid)),s=>{inboxSnap=s;renderInbox()},()=>{});
  unsub=onSnapshot(query(collection(db,"posts"),orderBy("createdAt","desc"),limit(50)),s=>render(s,u.uid),()=>err("e-post","Impossible de charger les publications. Vérifie ta connexion."));
});
