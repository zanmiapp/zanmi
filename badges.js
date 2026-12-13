import {getApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth,onAuthStateChanged} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {getFirestore,doc,getDoc,runTransaction,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const $=id=>document.getElementById(id);
const auth=getAuth(getApp()),db=getFirestore(getApp());
const cache=new Map();
const LIMIT=1000;

function load(uid){
  if(!cache.has(uid)){
    cache.set(uid,Promise.all([
      getDoc(doc(db,"joins",uid)).catch(()=>null),
      getDoc(doc(db,"badges",uid)).catch(()=>null)
    ]).then(r=>({
      first:!!(r[0]&&r[0].exists()&&r[0].data().num<=LIMIT),
      cert:!!(r[1]&&r[1].exists()&&r[1].data().type==="certifie")
    })));
  }
  return cache.get(uid);
}

function check(color,title){
  const c=document.createElement("span");
  c.title=title;
  c.textContent="✓";
  c.style.cssText="display:inline-grid;place-items:center;width:1.1rem;height:1.1rem;border-radius:50%;background:"+color+";color:#fff;font-size:.75rem;font-weight:800;margin-left:.3rem;vertical-align:middle";
  return c;
}

function badges(i){
  const s=document.createElement("span");
  s.className="bd";
  s.style.whiteSpace="nowrap";
  if(i.first)s.append(check("#FF2E93","Un des 1 000 premiers membres de ZANMI"));
  if(i.cert)s.append(check("#1F6BFF","Compte certifié par ZANMI"));
  return s;
}

function decorate(){
  document.querySelectorAll("button.nm[data-uid]:not([data-bd])").forEach(async b=>{
    b.dataset.bd="1";
    const i=await load(b.dataset.uid);
    if((i.first||i.cert)&&b.isConnected)b.append(badges(i));
  });
  const uid=$("pf-av").dataset.uid,pn=$("pf-name");
  if(uid&&!pn.querySelector(".bd")){
    load(uid).then(i=>{
      if((i.first||i.cert)&&$("pf-av").dataset.uid===uid&&!pn.querySelector(".bd"))pn.append(badges(i));
    });
  }
}

new MutationObserver(decorate).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["data-uid"]});

async function register(u){
  try{
    const jr=doc(db,"joins",u.uid);
    if((await getDoc(jr)).exists())return;
    await runTransaction(db,async t=>{
      const cr=doc(db,"counters","members");
      const c=await t.get(cr);
      if(!c.exists())throw new Error("compteur manquant");
      const n=(c.data().n||0)+1;
      t.update(cr,{n:n});
      t.set(jr,{num:n,at:serverTimestamp()});
    });
    cache.delete(u.uid);
    decorate();
  }catch(e){}
}

onAuthStateChanged(auth,u=>{if(u)register(u)});
decorate();
